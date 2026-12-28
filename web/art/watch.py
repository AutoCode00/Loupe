"""Models and renders the sample watch: python watch.py tex_dir out_dir shot[,shot] [size] [samples]
Shots: then, now, or the name of a mark for its close-up. Lengths are centimetres. pins.json gets each mark's place in percent."""
import sys, os, math, json, random
import bpy, bmesh
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
tex, out, shots = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), sys.argv[3]
size = int(sys.argv[4]) if len(sys.argv) > 4 else 700
samples = int(sys.argv[5]) if len(sys.argv) > 5 else 32
pol = lambda a, r, z=0.: Vector((math.sin(math.radians(a)) * r, math.cos(math.radians(a)) * r, z))
spline = lambda p0, p1, p2, p3, t: .5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
gauss = lambda d, s: math.exp(-(d / s) ** 2)

# where the seven marks are, and where the camera goes for each close-up
MARKS = {
    'crack':   dict(at=pol(22, 1.2, .46), cam=(.5, -1.9, 2.3), w=1.5),
    'dent':    dict(at=pol(62, 1.76, .38), cam=(1.9, .3, 1.5), w=1.2),
    'stain':   dict(at=pol(134, 1.03, .1), cam=(.9, -1.5, 2.2), w=1.25),
    'wear':    dict(at=Vector((1.2, -2.02, .12)), cam=(1.7, -1.6, 1.9), w=1.25),
    'missing': dict(at=pol(240, 1.17, .1), cam=(-1.2, -1.4, 2.0), w=1.1),
    'scratch': dict(at=pol(276, 1.0, .46), cam=(-1.6, -.9, 2.1), w=1.4),
    'other':   dict(at=Vector((-.8, 2.72, .1)), cam=(-1.3, -1.0, 1.9), w=1.3),
}

def material(name, color=(.5, .5, .5), metal=0., rough=.4, bump=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    if bump:
        scale, strength, stretch = bump
        co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = .02
        nt.links.new(co.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
        nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def obj(name, verts, faces, mat, smooth=True, sharp=35, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.harden_normals = True
    return o

def lathe(name, prof, mat, seg=512, bend=None, close=False):
    v, f, n = [], [], len(prof)
    for i in range(seg):
        a = 360 * i / seg
        for r, z in prof:
            p = pol(a, r, z); v.append(bend(a, r, z, p) if bend else p)
    for i in range(seg):
        for j in range(n if close else n - 1):
            k = (j + 1) % n; q = (i + 1) % seg
            f.append((i * n + j, q * n + j, q * n + k, i * n + k))
    return obj(name, v, f, mat)

def box(name, cx, cy, cz, sx, sy, sz, mat, rot=0, bevel=.012, taper=1.):
    v = [(sx * x * (taper if y > 0 else 1), sy * y, sz * z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]
    o = obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, bevel=bevel)
    o.location = (cx, cy, cz); o.rotation_euler = (0, 0, -math.radians(rot)); return o

def line(name, pts, r, mat, taper=True):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 2
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        s.points[i].co = (*p, 1); t = i / (len(pts) - 1); s.points[i].radius = max(.15, math.sin(math.pi * min(1, t * 1.02 + .02)) ** .5) if taper else 1
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(mat); return o

def build(worn):  # 'then' already has the scratch and the worn lug; the other five marks came later
    bpy.ops.wm.read_factory_settings(use_empty=True)
    steel = material('steel', (.66, .65, .63), 1, .13, bump=(9, .05, (1, 1, 1)))
    brushed = material('brushed', (.6, .59, .57), 1, .3, bump=(14, .22, (30, 1, 1)))
    bright = material('bright', (.85, .84, .8), 1, .1)
    leather = material('leather', (.021, .019, .018), 0, .5, bump=(34, .75, (1, 1, 1)), Specular_IOR_Level=.45)
    thread = material('thread', (.62, .58, .5), 0, .85)
    red = material('red', (1., .045, .045), 0, .35)
    # --- case and bezel; the dent pushes the bezel in and down
    def dent(a, r, z, p):
        if not worn: return p
        d = gauss(math.dist(p.xy, pol(62, 1.83).xy), .13)
        if r < 1.6: d = 0
        return p + Vector((-p.x, -p.y, 0)).normalized() * d * .085 + Vector((0, 0, -d * .11))
    lathe('case', [(1.5, -.35), (1.84, -.33), (1.93, -.2), (1.95, 0), (1.93, .15), (1.86, .2), (1.6, .2)], brushed)
    lathe('bezel', [(1.88, .18), (1.885, .24), (1.87, .29), (1.83, .335), (1.76, .375), (1.68, .4), (1.62, .405), (1.6, .39), (1.59, .34), (1.56, .1)], steel, bend=dent)
    lathe('rehaut', [(1.57, .32), (1.51, .1)], brushed)
    # --- lugs, with plating worn through on the lower right one
    lug = [(-.0, .16), (.22, .165), (.42, .12), (.6, .02), (.7, -.12), (.72, -.27), (.62, -.32), (.4, -.24), (.0, -.2)]
    n = len(lug); steps = 28
    for sx in (-1, 1):
        for sy in (-1, 1):
            dense = []
            for i in range(n):
                a, b, c0, d0 = (Vector(lug[q % n]) for q in (i, i + 1, i - 1, i + 2)); dense += [spline(c0, a, b, d0, t / 14) if i not in (n - 1, 0) else a.lerp(b, t / 14) for t in range(14)]
            k = len(dense); v = [(x / steps * .34 - .17, y, z) for x in range(steps + 1) for y, z in dense]
            f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(steps) for j in range(k)]
            f += [tuple(range(k)), tuple(range(steps * k, steps * k + k))]
            o = obj('lug', [(sx * x, sy * y, z) for x, y, z in v], f, brushed, bevel=.03, sharp=40)
            o.location = (sx * 1.2, sy * 1.5, 0); o.rotation_euler = (0, 0, sx * sy * -.07)
            if sx == 1 and sy == -1:
                m = brushed.copy(); m.name = 'worn'; o.data.materials[0] = m; nt = m.node_tree; b = nt.nodes['Principled BSDF']
                geo = nt.nodes.new('ShaderNodeNewGeometry'); dist = nt.nodes.new('ShaderNodeVectorMath'); dist.operation = 'DISTANCE'; dist.inputs[1].default_value = (1.29, -2.05, .1)
                nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 8
                add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .55
                ramp = nt.nodes.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].position = .42; e[1].position = .5
                e[0].color = (.62, .36, .15, 1); e[1].color = (.6, .59, .57, 1)
                nt.links.new(geo.outputs['Position'], dist.inputs[0]); nt.links.new(geo.outputs['Position'], nz.inputs['Vector'])
                nt.links.new(nz.outputs[0], add.inputs[0]); nt.links.new(dist.outputs['Value'], add.inputs[2]); nt.links.new(add.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs['Base Color'])
    # --- crown
    v, f, K = [], [], 240
    prof = [(1.92, .1), (2.0, .1), (2.0, .21), (2.03, .235), (2.24, .235), (2.27, .2), (2.285, .1), (2.285, 0)]
    for i in range(K):
        a = 2 * math.pi * i / K
        for x, r in prof:
            rr = r - (.018 * (.5 + .5 * math.cos(a * 40)) if r > .2 else 0); v.append((x, math.cos(a) * rr, math.sin(a) * rr))
    n = len(prof); f = [(i * n + j, ((i + 1) % K) * n + j, ((i + 1) % K) * n + j + 1, i * n + j + 1) for i in range(K) for j in range(n - 1)]
    obj('crown', v, f, steel)
    # --- dial
    dm = material('dial', rough=.38, Specular_IOR_Level=.35); nt = dm.node_tree; im = nt.nodes.new('ShaderNodeTexImage')
    im.image = bpy.data.images.load(f"{tex}/dial-{'now' if worn else 'then'}.png"); co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / 3.2, 1 / 3.2, 1); mp.inputs['Location'].default_value = (.5, .5, 0)
    nt.links.new(co.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], im.inputs[0]); nt.links.new(im.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    obj('dial', [pol(i * 3, 1.54, .1) for i in range(120)], [tuple(range(120))], dm, smooth=False)
    for h in range(12):
        if worn and h == 8: continue
        if h == 0:
            for dx in (-.055, .055): box('i', dx, 1.175, .125, .07, .35, .05, bright, bevel=.014)
        else:
            p = pol(h * 30, 1.175); box('i', p.x, p.y, .125, .07, .35, .05, bright, rot=h * 30, bevel=.014)
    def hand(a, tail, tip, w, z, mat, taper=.45, bevel=.012):
        p = pol(a, (tip - tail) / 2); box('h', p.x, p.y, z, w, tip + tail, .02, mat, rot=a, bevel=bevel, taper=taper)
    hand(304, .22, .86, .125, .185, bright); hand(54, .24, 1.32, .095, .225, bright); hand(192, .38, 1.42, .022, .262, red, taper=.6, bevel=.004)
    lathe('hub', [(.085, .16), (.085, .275), (.07, .285), (0, .285)], red, seg=64)
    # --- crystal: clear with a fresnel reflection
    gm = bpy.data.materials.new('crystal'); gm.use_nodes = True; nt = gm.node_tree; nt.nodes.clear()
    o, mix, tr, gl, fr = (nt.nodes.new('ShaderNode' + s) for s in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'BsdfGlossy', 'Fresnel'))
    gl.inputs['Roughness'].default_value = .02; fr.inputs[0].default_value = 1.36
    nt.links.new(fr.outputs[0], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(gl.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], o.inputs[0])
    dome = lambda r: .40 + .075 * (1 - (r / 1.58) ** 2)
    lathe('crystal', [(1.58, .36), (1.575, .395)] + [(r, dome(r)) for r in [1.54 * (1 - i / 24) for i in range(25)]], gm, seg=256)
    # --- strap
    W, L, nx, ny = 1.0, 6.0, 60, 260
    for s in (-1, 1):
        v = []
        for j in range(ny + 1):
            y = 1.98 + L * j / ny; drop = .1 - .1 * min(1, (y - 1.98) / 2.0)
            for i in range(nx + 1):
                x = -W + 2 * W * i / nx; e = abs(x) / W
                pad = .15 * (1 - e ** 3.2) * (1 - .45 * min(1, (y - 1.98) / 3)); edge = -.09 * max(0, (e - .93) / .07) ** 2
                groove = -.022 * gauss(e - .8, .03)
                crease = 0
                if worn:
                    for cy, amp in ((3.25, .03), (3.36, .018), (3.12, .012)):
                        crease -= amp * gauss(y - cy - .03 * math.sin(x * 3 + cy * 9), .018) * (1 - .4 * e)
                v.append((x * s, y * s, drop + pad + edge + groove + (crease if s < 0 else 0) + .004 * noise.noise(Vector((x * 4, y * 4, s)))))
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        ob = obj('strap', v, f, leather); so = ob.modifiers.new('s', 'SOLIDIFY'); so.thickness = .16; so.offset = -1 if s > 0 else -1
        z = lambda y: .1 - .1 * min(1, (y - 1.98) / 2.0) + .15 * (1 - .8 ** 3.2) * (1 - .45 * min(1, (y - 1.98) / 3)) - .012
        k = 0; y = 2.2
        while y < 7.6:
            for sx in (-1, 1):
                loose = worn and s == 1 and sx == -1 and 2.6 < y < 2.95
                if not loose:
                    line('st', [(sx * .8, s * (y + .11 * t), z(y) + .02 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]], .017, thread, taper=False)
            y += .17; k += 1
    if worn:  # the loose thread: two popped stitches and an end standing up
        a = [Vector((-.8, 2.56, .13)), Vector((-.86, 2.62, .24)), Vector((-.99, 2.7, .3)), Vector((-1.06, 2.82, .24)), Vector((-1.0, 2.93, .2)), Vector((-.9, 2.92, .22))]
        pts = []
        for i in range(len(a) - 1):
            p0, p1, p2, p3 = a[max(0, i - 1)], a[i], a[i + 1], a[min(len(a) - 1, i + 2)]
            for t in [q / 10 for q in range(10)]:
                pts.append(spline(p0, p1, p2, p3, t))
        line('loose', pts, .014, thread, taper=False)
        hole = material('hole', (.004, .004, .004), 0, 1)
        for y in (2.6, 2.77, 2.94): lathe('hole', [(.022, .118), (0, .12)], hole, seg=24).location = (-.8, y, .028)
    chip = material('chip', (.95, .95, .93), 0, .6, Emission_Color=(1, 1, 1, 1), Emission_Strength=.28)
    faint = material('faint', (.8, .8, .8), 0, .6, Alpha=.4, Emission_Color=(1, 1, 1, 1), Emission_Strength=.1)
    def run(a0, r0, a1, r1, n, j):
        return [pol(a0 + (a1 - a0) * t + random.gauss(0, j), (r := r0 + (r1 - r0) * t), dome(min(r, 1.57)) + .004) for t in [i / n for i in range(n + 1)]]
    random.seed(3); line('scratch', run(262, 1.36, 293, .72, 24, .12), .005, chip); line('scratch', run(265, 1.3, 291, .78, 24, .1), .0022, chip)
    for _ in range(9):
        a, r = random.uniform(0, 360), random.uniform(.2, 1.3); line('hair', run(a, r, a + random.uniform(-14, 14), max(.05, min(1.5, r + random.uniform(-.35, .35))), 8, .1), .0014, faint)
    if worn:  # a crack from the rim with two branches
        random.seed(11); wob = lambda s: Vector((random.gauss(0, s), random.gauss(0, s), 0))
        main = run(17, 1.57, 31, .84, 15, 1.1); line('crack', main, .0048, chip)
        q = main[5]; line('crack', [q.lerp(pol(8, 1.08, dome(1.08) + .004), t / 6) + wob(.012) * (t > 0) for t in range(7)], .0032, chip)
        q = main[9]; line('crack', [q.lerp(pol(40, .98, dome(.98) + .004), t / 5) + wob(.01) * (t > 0) for t in range(6)], .0028, chip)

def build_loupe():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    steel = material('steel', (.72, .71, .69), 1, .14); black = material('enamel', (.012, .012, .014), 0, .28, Coat_Weight=.6)
    knurl = lambda a, r, z, p: pol(a, r - .022 * (.5 + .5 * math.cos(math.radians(a) * 150)) * (r > 1.21), z)
    lathe('ring', [(1.0, -.12), (1.0, .1), (1.03, .15), (1.1, .17), (1.17, .15), (1.2, .1), (1.215, .06), (1.215, -.06), (1.2, -.12)], steel, seg=1500, bend=knurl, close=True)
    lathe('lip', [(1.0, -.02), (.955, -.02), (.955, .05), (1.0, .07)], black, close=True)
    a = 135; pivot = pol(a, 1.42); far = pol(a, 2.72); d = pol(a, 1); side = Vector((-d.y, d.x, 0))
    def plate(name, z0, z1, r0, r1, c0, c1, mat, bevel):
        # outline of two circles joined by their outer tangents
        t = math.acos((r0 - r1) / (c1 - c0).length); base = math.atan2(d.y, d.x); pts = []
        for i in range(97): q = base + t + (2 * math.pi - 2 * t) * i / 96; pts.append(c0 + Vector((math.cos(q), math.sin(q), 0)) * r0)
        for i in range(97): q = base - t + 2 * t * i / 96; pts.append(c1 + Vector((math.cos(q), math.sin(q), 0)) * r1)
        n = len(pts); v = [p + Vector((0, 0, z)) for z in (z0, z1) for p in pts]
        obj(name, v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, bevel=bevel, sharp=60)
    plate('ear', -.05, .05, .24, .2, pivot, pol(a, 1.18), steel, .01)
    plate('cover', .06, .17, .25, .7, pivot, far, black, .035); plate('under', -.17, -.06, .25, .7, pivot, far, black, .035)
    s = lathe('screw', [(.13, .16), (.13, .2), (.11, .22), (0, .22)], steel, seg=96); s.location = pivot
    q = box('slot', pivot.x, pivot.y, .222, .2, .022, .012, black, rot=20, bevel=.002)
    lathe('eye', [(.12, .165), (.12, .176), (.1, .18), (0, .18)], material('red', (1., .02, .02), 0, .3, Emission_Color=(1, .02, .02, 1), Emission_Strength=.35), seg=96).location = pol(a, 3.05)
    return Vector((.69, -.69, 0))

def light(name, loc, target, sx, sy, power):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def stage():
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    # a grey room that is darker towards one side, so polished steel has something to reflect
    nt = w.node_tree; bg = nt.nodes['Background']; co = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = 0.; r.color_ramp.elements[0].color = (.03, .03, .035, 1); r.color_ramp.elements[1].position = .8; r.color_ramp.elements[1].color = (.75, .75, .73, 1)
    m = nt.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = .5; m.inputs[2].default_value = .42
    nt.links.new(co.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[1], m.inputs[0]); nt.links.new(m.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0])
    light('key', (-5, 5, 7), (0, 0, 0), 4, 4, 520); light('strip', (6, 1, 4.5), (0, 0, 0), .8, 6, 190); light('low', (-1, -7, 2.6), (0, -1, 0), 6, .6, 90)
    p = obj('table', [(-30, -30, -.36), (30, -30, -.36), (30, 30, -.36), (-30, 30, -.36)], [(0, 1, 2, 3)], material('paper', (.9, .9, .885), 0, .9), smooth=False)
    p.is_shadow_catcher = True; return p

def camera(loc, target, lens=85, fstop=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc = bpy.context.scene; sc.collection.objects.link(o); sc.camera = o
    o.location = loc; d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    if fstop: c.dof.use_dof = True; c.dof.focus_distance = d.length; c.dof.aperture_fstop = fstop
    return o, c

def render(path, w, h, transparent):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = samples; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces = 8; cy.transparent_max_bounces = 16; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015; cy.film_transparent_glass = False
    sc.render.film_transparent = transparent; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .15
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

pins = {}
for shot in shots.split(','):
    if shot == 'loupe':
        mid = build_loupe(); stage().hide_render = True
        cam, c = camera(mid + Vector((0, 0, 30)), mid); c.type = 'ORTHO'; c.ortho_scale = 4.0; cam.rotation_euler = (0, 0, 0)
        render(f'{out}/loupe.png', size, size, True); continue
    build(shot != 'then'); table = stage()
    if shot in ('then', 'now'):
        cam, c = camera((0, 0, 30), (0, 0, 0)); c.type = 'ORTHO'; c.ortho_scale = 7.0; cam.rotation_euler = (0, 0, 0)
        r = bpy.context.scene.render; r.resolution_x = r.resolution_y = size; bpy.context.view_layer.update()
        for k, m in MARKS.items():
            p = world_to_camera_view(bpy.context.scene, cam, m['at']); pins[k] = [round(p.x * 100, 2), round((1 - p.y) * 100, 2)]
        json.dump(pins, open(f'{out}/pins.json', 'w'))
        render(f'{out}/{shot}.png', size, size, True)
    else:
        m = MARKS[shot]; table.is_shadow_catcher = False
        d = Vector(m['cam']).normalized() * 6; cam, c = camera(m['at'] + d, m['at'], fstop=5.6); c.sensor_width = 36; c.lens = 36 * 6 / m['w']; c.dof.aperture_fstop = c.lens / 85 * 1.6
        render(f'{out}/{shot}.png', size, int(size * .75), False)

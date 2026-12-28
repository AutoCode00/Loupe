// Builds public/loupe.riv, the loupe character in the app: node art/rive.mjs
// One state machine ("Loupe") with one number input, "mood": see MOODS.
import { writeFileSync } from 'node:fs';
export const MOODS = ['idle', 'looking', 'found', 'unsure', 'done', 'sorry'];

// property -> [key, field kind], from rive-runtime's generated headers
const P = {
  name: [4, 's'], parentId: [5, 'u'], width: [7, 'f'], height: [8, 'f'], x: [13, 'f'], y: [14, 'f'], rotation: [15, 'f'], scaleX: [16, 'f'], scaleY: [17, 'f'], opacity: [18, 'f'],
  w: [20, 'f'], h: [21, 'f'], radius: [31, 'f'], color: [37, 'c'], thickness: [47, 'f'], cap: [48, 'u'], start: [114, 'f'], end: [115, 'f'], offset: [116, 'f'], trimMode: [117, 'u'],
  animName: [55, 's'], fps: [56, 'u'], duration: [57, 'u'], loop: [59, 'u'], objectId: [51, 'u'], propertyKey: [53, 'u'], frame: [67, 'u'], interp: [68, 'u'], interpId: [69, 'u'], value: [70, 'f'],
  x1: [63, 'f'], y1: [64, 'f'], x2: [65, 'f'], y2: [66, 'f'], smName: [138, 's'], num: [140, 'f'], animationId: [149, 'u'], stateTo: [151, 'u'], mix: [158, 'u'], inputId: [155, 'u'], op: [156, 'u'], cond: [157, 'f'],
};
const T = { artboard: 1, node: 2, shape: 3, ellipse: 4, rect: 7, solid: 18, fill: 20, backboard: 23, stroke: 24, keyedObject: 25, keyedProperty: 26, ease: 28, key: 30, anim: 31, trim: 47, sm: 53, num: 56, layer: 57, animState: 61, any: 62, entry: 63, exit: 64, transition: 65, numCond: 70 };

const bytes = [];
const u = (n) => { do { const b = n & 127; n >>>= 7; bytes.push(n ? b | 128 : b); } while (n); };
const f = (n) => bytes.push(...new Uint8Array(new Float32Array([n]).buffer));
const s = (t) => { const b = Buffer.from(t); u(b.length); bytes.push(...b); };
const c = (n) => bytes.push(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255);
const emit = (type, props = {}) => {
  u(T[type]);
  for (const [k, v] of Object.entries(props)) { u(P[k][0]); ({ u, f, s, c })[P[k][1]](v); }
  u(0);
};

bytes.push(...Buffer.from('RIVE')); u(7); u(0); u(0); u(0);
emit('backboard');
let id = 0;
const base = {}; // id -> resting values of everything a state may move
const add = (type, props, parentId) => { emit(type, { ...(parentId !== undefined && { parentId }), ...props }); return id++; };
const INK = 0xff121214, RED = 0xffff3e3e, PAPER = 0xffffffff, STEEL = 0xffb9b9b4;
add('artboard', { name: 'Loupe', width: 440, height: 440 });
const node = (parent, p = {}) => { const n = add('node', p, parent); base[n] = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, ...p }; return n; };
const shape = (parent, kind, size, paint, p = {}) => {
  const n = add('shape', p, parent); base[n] = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, ...p };
  add(kind, size, n);
  let trim;
  for (const [t, col, extra] of paint) { const q = add(t, extra ?? {}, n); add('solid', { color: col }, q); if (extra?.cap) trim = add('trim', { start: 0, end: 1, offset: 0, trimMode: 1 }, q), base[trim] = { start: 0, end: 1, offset: 0 }; }
  return Object.assign(Object(n), { trim });
};
// Listed front to back: Rive draws the first one on top.
const stage = add('node', { x: 26, y: 22 }, 0);
const root = node(stage, { x: 178, y: 176 });
const pins = [[-118, -112], [6, -164], [128, -104]].map(([x, y]) => shape(root, 'ellipse', { w: 26, h: 26 }, [['fill', RED]], { x, y, scaleX: 0, scaleY: 0 }));
const eye = node(root);
shape(eye, 'ellipse', { w: 16, h: 16 }, [['fill', PAPER]], { x: 14, y: -14 });
shape(eye, 'ellipse', { w: 72, h: 72 }, [['fill', RED]]);
const pulse = shape(root, 'ellipse', { w: 150, h: 150 }, [['stroke', RED, { thickness: 4 }]], { opacity: 0 });
const arc = shape(root, 'ellipse', { w: 160, h: 160 }, [['stroke', RED, { thickness: 5, cap: 1 }]], { opacity: 0 });
shape(root, 'ellipse', { w: 186, h: 186 }, [['fill', PAPER]]);
shape(root, 'ellipse', { w: 222, h: 222 }, [['fill', INK]]);
const lid = node(root, { x: 82, y: 82, rotation: Math.PI / 4 });
shape(lid, 'ellipse', { w: 18, h: 18 }, [['fill', STEEL]], { x: 14 });
shape(lid, 'ellipse', { w: 16, h: 16 }, [['fill', RED]], { x: 102 });
shape(lid, 'rect', { w: 156, h: 78, radius: 39 }, [['fill', INK]], { x: 58 });
const EASE = Object.fromEntries(Object.entries({ io: [.5, 0, .5, 1], out: [.16, 1, .3, 1], back: [.34, 1.7, .5, 1], in: [.6, 0, .9, .4] }).map(([k, [x1, y1, x2, y2]]) => [k, add('ease', { x1, y1, x2, y2 }, 0)]));

const n = (o) => Number(o);
// [frame, value, ease into the next key]
const both = (o, keys) => [[o, 'scaleX', keys], [o, 'scaleY', keys]];
const blink = (at) => [[0, 1], [at, 1, 'in'], [at + 4, .08, 'out'], [at + 13, 1]];
const anims = {
  idle: [240, 1, [
    [root, 'y', [[0, 176, 'io'], [120, 170, 'io'], [240, 176]]], [root, 'rotation', [[0, -.02, 'io'], [120, .03, 'io'], [240, -.02]]],
    [lid, 'rotation', [[0, .785, 'io'], [130, .85, 'io'], [240, .785]]],
    [eye, 'x', [[0, 0], [60, 0, 'out'], [76, -26], [118, -26, 'out'], [134, 22], [176, 22, 'out'], [192, 0], [240, 0]]], [eye, 'y', [[0, 0], [60, 0, 'out'], [76, 8], [118, 8, 'out'], [134, -10], [176, -10, 'out'], [192, 0], [240, 0]]],
    [eye, 'scaleY', blink(208)]]],
  looking: [150, 1, [
    [root, 'x', [[0, 160, 'io'], [38, 196, 'io'], [75, 200, 'io'], [112, 158, 'io'], [150, 160]]], [root, 'y', [[0, 160, 'io'], [38, 162, 'io'], [75, 192, 'io'], [112, 190, 'io'], [150, 160]]],
    [root, 'rotation', [[0, -.1, 'io'], [75, .1, 'io'], [150, -.1]]],
    [eye, 'x', [[0, -30, 'io'], [38, 30, 'io'], [75, 30, 'io'], [112, -30, 'io'], [150, -30]]], [eye, 'y', [[0, -16, 'io'], [38, -16, 'io'], [75, 18, 'io'], [112, 18, 'io'], [150, -16]]],
    ...both(eye, [[0, .8]]), [arc, 'opacity', [[0, 1]]], [arc.trim, 'end', [[0, .22, 'io'], [75, .5, 'io'], [150, .22]]], [arc.trim, 'offset', [[0, 0], [150, 2]]]]],
  found: [50, 0, [
    ...both(root, [[0, 1, 'in'], [6, .9, 'back'], [24, 1]]), [root, 'rotation', [[0, 0, 'out'], [8, -.09, 'back'], [30, 0]]],
    ...both(eye, [[0, .7, 'back'], [18, 1.25, 'io'], [40, 1]]), ...both(pulse, [[0, .4, 'out'], [40, 1.22]]), [pulse, 'opacity', [[0, 1], [12, 1, 'io'], [40, 0]]]]],
  unsure: [180, 1, [
    [root, 'rotation', [[0, -.2, 'io'], [90, -.26, 'io'], [180, -.2]]], [eye, 'x', [[0, 18, 'io'], [70, 18, 'out'], [84, -18], [150, -18, 'out'], [164, 18], [180, 18]]], [eye, 'y', [[0, -20]]],
    ...both(eye, [[0, .62]]), [arc, 'opacity', [[0, .5]]], [arc.trim, 'end', [[0, .12]]], [arc.trim, 'offset', [[0, .1, 'io'], [90, .22, 'io'], [180, .1]]]]],
  done: [150, 1, [
    [root, 'y', [[0, 176, 'out'], [16, 138, 'in'], [32, 180, 'out'], [42, 170, 'io'], [56, 176], [150, 176]]], [root, 'scaleY', [[0, .92, 'out'], [16, 1.06, 'in'], [32, .88, 'back'], [52, 1], [150, 1]]], [root, 'scaleX', [[0, 1.08, 'out'], [16, .96, 'in'], [32, 1.1, 'back'], [52, 1], [150, 1]]],
    [lid, 'rotation', [[0, .785, 'out'], [18, .3, 'back'], [54, .785], [150, .785]]], [eye, 'y', [[0, -8]]], [eye, 'scaleY', [[0, 1], [40, 1, 'in'], [46, .3], [104, .3, 'out'], [114, 1], [150, 1]]], [eye, 'scaleX', [[0, 1], [40, 1, 'in'], [46, 1.18], [104, 1.18, 'out'], [114, 1], [150, 1]]],
    ...pins.flatMap((p, i) => both(p, [[0, 0], [12 + i * 6, 0, 'back'], [28 + i * 6, 1], [112 + i * 4, 1, 'in'], [124 + i * 4, 0], [150, 0]]))]],
  sorry: [200, 1, [
    [root, 'rotation', [[0, .12, 'io'], [100, .16, 'io'], [200, .12]]], [root, 'y', [[0, 186, 'io'], [100, 190, 'io'], [200, 186]]], [lid, 'rotation', [[0, 1.15]]], [eye, 'y', [[0, 30]]], [eye, 'scaleX', [[0, .8]]], [eye, 'scaleY', [[0, .8], [120, .8, 'in'], [125, .06, 'out'], [136, .8], [200, .8]]]]],
};
const moved = new Map(); // every state keys everything any state moves, so nothing is left behind on a change
for (const [, , tracks] of Object.values(anims)) for (const [o, p] of tracks) moved.set(`${n(o)}:${p}`, [n(o), p]);
for (const m of MOODS) {
  const [duration, loop, tracks] = anims[m];
  emit('anim', { animName: m, fps: 60, duration, loop });
  const byObject = {};
  for (const [o, p] of moved.values()) (byObject[o] ??= {})[p] = [[0, base[o][p]]];
  for (const [o, p, keys] of tracks) byObject[n(o)][p] = keys;
  for (const [o, props] of Object.entries(byObject)) {
    emit('keyedObject', { objectId: +o });
    for (const [p, keys] of Object.entries(props)) {
      emit('keyedProperty', { propertyKey: P[p][0] });
      for (const [frame, value, e] of keys) emit('key', { frame, interp: e ? 2 : 1, ...(e && { interpId: EASE[e] }), value });
    }
  }
}
emit('sm', { animName: 'Loupe' });
emit('num', { smName: 'mood', num: 0 });
emit('layer', { smName: 'body' });
emit('entry'); emit('transition', { stateTo: 3 });
emit('any');
MOODS.forEach((_, i) => { emit('transition', { stateTo: 3 + i, mix: 180 }); emit('numCond', { inputId: 0, op: 0, cond: i }); });
emit('exit');
MOODS.forEach((_, i) => emit('animState', { animationId: i }));
writeFileSync(new URL('../public/loupe.riv', import.meta.url), Buffer.from(bytes));
console.log('loupe.riv', bytes.length, 'bytes');

"""Paints the sample watch's dial: python dial.py out_dir font.ttf"""
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
out, font = sys.argv[1:3]
N = 3200; C = N / 2; R = C / 1.6  # dial texture spans 3.2 units; R = pixels per unit
P = lambda a, r: (C + math.sin(math.radians(a)) * r * R, C - math.cos(math.radians(a)) * r * R)
CREAM = (232, 226, 208)

def dial(worn):
    im = Image.new('RGB', (N, N), (13, 13, 15)); d = ImageDraw.Draw(im)
    for m in range(60):
        big = m % 5 == 0
        d.line([P(m * 6, 1.41 if big else 1.44), P(m * 6, 1.5)], fill=CREAM, width=9 if big else 4)
    for r in (1.5, 1.41):
        d.ellipse([C - r * R, C - r * R, C + r * R, C + r * R], outline=CREAM, width=3)
    def text(s, y, size, track):
        f = ImageFont.truetype(font, size); w = sum(f.getlength(c) + track for c in s) - track; x = C - w / 2
        for c in s: d.text((x, C - y * R), c, font=f, fill=CREAM, anchor='ls'); x += f.getlength(c) + track
    text('LOUPE', .62, 100, 14); text('SAMPLE', -.62, 40, 14); text('ONE OF ONE', -.7, 30, 8)
    if not worn: return im
    # stain: a brown bloom with an uneven tide line, beside the 4 and 5 markers
    rng = np.random.default_rng(5)
    def fbm(first, octaves):
        t = np.zeros((N, N), np.float32); amp = 1.
        for o in range(octaves):
            k = first * 2 ** o; g = Image.fromarray(rng.random((k, k), np.float32)).resize((N, N), Image.BICUBIC)
            t += (np.asarray(g) - .5) * amp; amp *= .55
        return t
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); x, y = P(134, 1.03)
    dist = np.hypot((xx - x) / 1.25, yy - y) / R + fbm(14, 5) * .2
    body = np.clip((.19 - dist) / .1, 0, 1) ** .7; tide = np.exp(-((dist - .175) / .012) ** 2) * (.5 + fbm(20, 3))
    specks = np.clip((fbm(120, 3) - .42) * 9, 0, 1) * np.exp(-(dist / .33) ** 2)
    px = np.asarray(im).astype(np.float32); tone = fbm(60, 4)[..., None]
    brown = np.array([112, 70, 36], np.float32) * (1 + tone * .9)
    for alpha, colour in ((body * .78, brown), (np.clip(tide, 0, 1) * .8, np.array([176, 124, 70], np.float32)), (specks * .8, np.array([150, 100, 56], np.float32))):
        px = px * (1 - alpha[..., None]) + colour * alpha[..., None]
    im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))
    # missing marker at 8: a pale ghost of the baton and its two feet holes
    g = Image.new('L', (N, N), 0); dg = ImageDraw.Draw(g)
    ax, ay = P(240, 1.0); bx, by = P(240, 1.35); dg.line([(ax, ay), (bx, by)], fill=255, width=int(.085 * R))
    im = Image.composite(Image.new('RGB', (N, N), (64, 58, 50)), im, g.filter(ImageFilter.GaussianBlur(3)))
    d = ImageDraw.Draw(im)
    for r in (1.08, 1.27):
        x, y = P(240, r); s = .024 * R
        d.ellipse([x - s * 1.5, y - s * 1.5, x + s * 1.5, y + s * 1.5], fill=(168, 150, 110)); d.ellipse([x - s, y - s, x + s, y + s], fill=(3, 3, 3))
    return im
dial(True).save(f'{out}/dial-now.png'); dial(False).save(f'{out}/dial-then.png')

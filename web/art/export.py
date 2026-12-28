"""Turns renders into site images: python export.py render_dir public/img"""
import sys, os
from PIL import Image
src, out = sys.argv[1:3]
def put(name, to, size=None, q=82):
    p = f'{src}/{name}.png'
    if not os.path.exists(p): return print('skip', name)
    im = Image.open(p)
    if size and im.width > size: im = im.resize((size, round(size * im.height / im.width)), Image.LANCZOS)
    im.save(f'{out}/{to}.webp', quality=q, method=6); print(to, im.size, os.path.getsize(f'{out}/{to}.webp') >> 10, 'KB')
put('now', 'watch-now'); put('then', 'watch-then'); put('loupe', 'loupe', 900, 86)
for m in 'scratch dent wear stain crack missing other'.split(): put(m, f'mark-{m}', 1200, 78)

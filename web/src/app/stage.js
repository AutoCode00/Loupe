// A photo with its pins, and a loupe that follows the cursor (or a held finger).
import gsap from 'gsap';
import { $, $$, html, make, clamp } from '../lib/dom.js';
import { Lens } from '../lib/lens.js';
import { TYPES, SIZES } from '../lib/words.js';

export const describe = (m, n) => `Pin ${n}, ${TYPES[m.type].name.toLowerCase()}, ${SIZES[m.size].toLowerCase()}${m.where ? `, ${m.where}` : ''}. ${m.state === 'ask' ? 'Not confirmed yet.' : m.state === 'no' ? 'Marked as not a mark.' : 'Confirmed.'}`;

const copyOf = (src) => { const i = new Image(); i.src = src; i.alt = ''; return i; };

export function stage(photo, { marks = [], number = (m, i) => i + 1, onPin, onAdd, loupe = true } = {}) {
  const el = make(html`<div class="stage"><div class="stage-photo" style="--ratio:${photo.w / photo.h}"><img src="${photo.url}" alt="${photo.angle}" draggable="false"><div class="stage-pins"></div></div></div>`);
  const box = $('.stage-photo', el), layer = $('.stage-pins', el);

  el.pins = (list) => layer.replaceChildren(...list.map((m, i) => {
    const n = number(m, i), look = m.state === 'ask' ? (m.maybe ? 'todo maybe' : 'todo') : m.state === 'no' ? 'no' : '';
    return make(html`<button class="pin ${look}" style="--x:${m.x};--y:${m.y}" data-id="${m.id}" aria-label="${describe(m, n)}">${n}</button>`);
  }));
  el.focusPin = (id) => $$('.pin', layer).forEach((p) => p.classList.toggle('on', p.dataset.id === id));
  el.pins(marks);
  layer.addEventListener('click', (e) => { const p = e.target.closest('.pin'); if (p) { e.stopPropagation(); onPin?.(p.dataset.id); } });

  let lens, press, pressed = false;
  const at = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
  requestAnimationFrame(() => {
    if (!loupe || !el.isConnected) return;
    lens = new Lens(box, copyOf(photo.url), { r: clamp(box.clientWidth * 0.13, 58, 96), zoom: 2.6 });
    lens.el.style.opacity = 0;
  });
  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && lens) { const [x, y] = at(e); lens.at(x, y); lens.show(); } });
  box.addEventListener('pointerleave', () => { lens?.hide(); clearTimeout(press); });
  box.addEventListener('pointermove', (e) => {
    if (!lens) return;
    const [x, y] = at(e);
    if (e.pointerType === 'mouse') {
      // Over a pin the loupe steps aside so the pin can be clicked.
      if (e.target.closest('.pin')) lens.hide(); else lens.show();
      lens.to(x, y, 0.28);
    } else if (pressed) lens.to(x, y - 74, 0.12);
    else clearTimeout(press);
  });
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !lens) return;
    const [x, y] = at(e);
    press = setTimeout(() => { pressed = true; lens.at(x, y - 74); lens.show(); }, 280);
  });
  const up = () => { clearTimeout(press); if (pressed) { lens.hide(); setTimeout(() => { pressed = false; }, 50); } };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener('touchmove', (e) => { if (pressed) e.preventDefault(); }, { passive: false });
  box.addEventListener('contextmenu', (e) => { if (matchMedia('(hover: none)').matches) e.preventDefault(); });
  if (onAdd) {
    box.classList.add('adds');
    box.addEventListener('click', (e) => {
      if (pressed || e.target.closest('.pin')) return;
      const [x, y, r] = at(e);
      onAdd((x / r.width) * 100, (y / r.height) * 100);
    });
  }

  /** The loupe walks the photo in calm rows until the returned function is called. */
  el.scan = () => {
    const W = box.clientWidth, H = box.clientHeight, rows = 3;
    const s = new Lens(box, copyOf(photo.url), { r: clamp(W * 0.12, 46, 92), zoom: 1.9 });
    const grid = make(html`<div class="scan-grid" aria-hidden="true"></div>`);
    box.append(grid);
    gsap.from(grid, { opacity: 0, duration: 0.5 });
    s.at(W * 0.15, H * 0.18);
    const tl = gsap.timeline({ repeat: -1, onUpdate: () => s.draw() });
    for (let i = 0; i < rows; i++) {
      const y = H * (0.18 + (0.64 * i) / (rows - 1)), [a, b] = i % 2 ? [0.85, 0.15] : [0.15, 0.85];
      tl.to(s, { x: W * a, y, duration: 0.6, ease: 'power2.inOut' }).to(s, { x: W * b, duration: 1.7, ease: 'sine.inOut' });
    }
    tl.to(s, { x: W * 0.15, y: H * 0.18, duration: 1, ease: 'power2.inOut' });
    return () => { tl.kill(); gsap.to([s.el, grid], { opacity: 0, duration: 0.3, onComplete: () => { s.kill(); grid.remove(); } }); };
  };
  el.land = () => gsap.from($$('.pin', layer), { y: -46, scale: 0.3, opacity: 0, duration: 0.5, stagger: 0.16, ease: 'bounce.out' });
  el.kill = () => lens?.kill();
  return el;
}

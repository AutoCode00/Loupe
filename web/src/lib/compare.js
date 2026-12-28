import { html, make, $, $$ } from './dom.js';

/** Two photos of the same angle under one handle. Marks: {x, y, n, fresh}. Old pins are outlined, new ones filled. */
export function compareSlider({ a, b, ratio = 1, start = 50 }) {
  const el = make(html`<div class="cmp" style="aspect-ratio:${ratio}">
    <div class="cmp-in"><img src="${b.src}" alt="${b.alt ?? ''}" crossorigin="anonymous">
      ${b.marks.map((m) => html`<span class="pin ${m.fresh ? '' : 'old'}" style="--x:${m.x};--y:${m.y}" data-x="${m.x}">${m.n}</span>`)}</div>
    <div class="cmp-side"><div class="cmp-in"><img src="${a.src}" alt="${a.alt ?? ''}" crossorigin="anonymous">
      ${a.marks.map((m) => html`<span class="pin old" style="--x:${m.x};--y:${m.y}">${m.n}</span>`)}</div></div>
    <div class="cmp-bar"></div>
    <span class="chip cmp-tag a">${a.label}</span><span class="chip cmp-tag b"><i></i>${b.label}</span>
    <input type="range" min="0" max="100" step="0.1" value="${start}" aria-label="Move between the earlier and the later photo"></div>`);
  const side = $('.cmp-side', el), inner = $('.cmp-in', side), bar = $('.cmp-bar', el), input = $('input', el), pins = $$(':scope > .cmp-in .pin', el);
  const set = (v) => {
    side.style.transform = `translateX(${v - 100}%)`;
    inner.style.transform = `translateX(${100 - v}%)`;
    bar.style.transform = `translateX(${(v / 100) * el.clientWidth}px)`;
    pins.forEach((p) => p.classList.toggle('off', +p.dataset.x < v));
    input.setAttribute('aria-valuetext', `${Math.round(v)}% earlier photo`);
  };
  input.addEventListener('input', () => set(+input.value));
  new ResizeObserver(() => set(+input.value)).observe(el);
  el.move = (v) => { input.value = v; set(v); };
  return el;
}

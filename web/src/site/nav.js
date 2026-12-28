import { $, $$, html, make, raw } from '../lib/dom.js';
import { href } from '../lib/route.js';
import { disc, logoMark } from '../lib/marks.js';

const ITEMS = [['how', 'How it works'], ['reports', 'Reports'], ['faq', 'FAQ']];
export const logo = () => html`<a class="logo" data-go="/" href="${href('/')}" aria-label="Loupe, home">${logoMark}Loupe</a>`;
export const nav = () => html`<a class="skip" href="#main">Skip to content</a><header class="nav"><div class="wrap">${logo()}<nav aria-label="Main">${ITEMS.map(([id, t]) => html`<a href="#${id}" data-scroll="${id}">${t}</a>`)}</nav><a class="btn small" data-go="/app" href="${href('/app')}">Start a report ${disc}</a></div></header>`;

/** Left ruler and right dot rail. The dot slides along the rail with the page and names the section. */
export function rail(root) {
  const secs = $$('[data-rail]', root);
  const ticks = Array.from({ length: 200 }, (_, i) => `<path d="M0 ${i * 8 + .5}h${i % 8 ? (i % 4 ? 5 : 9) : 14}"/>${i % 8 || !i ? '' : `<text x="18" y="${i * 8 + 3}">${i * 8}</text>`}`).join('');
  const el = make(html`<div class="rail"><svg class="rule" width="44" height="1600" aria-hidden="true">${raw(ticks)}</svg>
    <nav class="dots" aria-label="Sections">${secs.map((s) => html`<a href="#${s.id}" data-scroll="${s.id}"><span class="sr">${s.dataset.rail}</span></a>`)}<span class="dot-now" aria-hidden="true"><span class="chip"></span><i></i></span></nav></div>`);
  root.append(el);
  const now = $('.dot-now', el), chip = $('.chip', now), dots = $('.dots', el), links = $$('.dots a', el);
  let queued = false, last = -1, hush;
  const draw = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight, y = scrollY + innerHeight * 0.4;
    let i = 0; secs.forEach((s, k) => { if (s.getBoundingClientRect().top + scrollY <= y) i = k; });
    now.style.transform = `translateY(${(max > 0 ? scrollY / max : 0) * dots.clientHeight}px)`;
    if (i !== last) { last = i; dots.classList.add('talk'); clearTimeout(hush); hush = setTimeout(() => dots.classList.remove('talk'), 1500); chip.textContent = secs[i].dataset.rail; links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }
    document.body.classList.toggle('scrolled', scrollY > 40);
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  draw();
  return () => { removeEventListener('scroll', ask); removeEventListener('resize', ask); };
}

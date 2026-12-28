import gsap from 'gsap';
import { $, $$, copy, html, raw, still, touch, clamp } from '../lib/dom.js';
import { asset, href } from '../lib/route.js';
import { Lens } from '../lib/lens.js';
import { short } from '../lib/words.js';
import { CHAIN, CONTRACT, LINKS } from '../config.js';

const out = (url, text, cls = '') => html`<a class="${cls}" href="${url}" target="_blank" rel="noopener">${text}</a>`;
const rule = raw(`<svg class="foot-rule" height="30" width="2560" aria-hidden="true">${Array.from({ length: 320 }, (_, i) => `<path d="M${i * 8 + .5} 0v${i % 10 ? (i % 5 ? 6 : 11) : 18}"/>${i % 10 || !i ? '' : `<text x="${i * 8 + 4}" y="22">${i / 10}</text>`}`).join('')}</svg>`);

const inner = () => html`${rule}<div class="wrap">
  <h2>One last thing <em>to find.</em></h2>
  <div class="finds">
    <div class="find" data-find="0"><span class="pin">1</span>${out(LINKS.bot, html`<img src="${asset('img/botchain.svg')}" alt="BOT Chain" width="206" height="41">`, 'find-logo')}<p class="mono">found: chain ID ${CHAIN.id}</p></div>
    <div class="find" data-find="1"><span class="pin">2</span><p class="find-name">ConditionReport${CONTRACT ? html` · <button data-copy="${CONTRACT}" title="Copy the address">${short(CONTRACT)}</button>` : html` · <span>not live yet</span>`}</p>${out(CONTRACT ? `${CHAIN.explorer}/address/${CONTRACT}` : CHAIN.explorer, 'View on explorer ↗', 'find-pill')}</div>
    <div class="find" data-find="2"><span class="pin">3</span><p class="find-nums"><b data-n="items">–</b> items · <b data-n="reports">–</b> reports · <b data-n="countersigned">–</b> countersigned</p><p class="mono" data-when>${CONTRACT ? 'reading the contract…' : 'counting starts when the contract is live'}</p></div>
  </div>
  <p class="hand foot-done">nice, you found them all</p>
  <nav class="foot-links mono" aria-label="Footer"><a href="${href('/#how')}" data-scroll="how">How it works</a><a href="${href('/#reports')}" data-scroll="reports">Reports</a><a href="${href('/#faq')}" data-scroll="faq">FAQ</a>${out(LINKS.docs, 'BOT Chain docs')}${out(LINKS.faucet, 'Faucet')}${out(LINKS.telegram, 'Telegram')}<a data-go="/privacy" href="${href('/privacy')}">Privacy</a></nav>
  <p class="foot-end mono">© 2026 Loupe · marks and all</p></div>`;

const view = () => html`<footer class="foot"><div class="foot-in">${inner()}</div></footer>`;

function start(root) {
  const foot = $('.foot', root), body = $('.foot-in', foot), plain = still() || touch() || innerWidth < 760;
  const opened = new Set();
  const open = (i) => {
    opened.add(+i);
    $$(`[data-find="${i}"]`, foot).forEach((f) => f.classList.add('open'));
    if (opened.size === 3) foot.classList.add('all');
  };
  foot.addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, 'Address copied'); });
  $$('.find', body).forEach((f) => { f.addEventListener('focusin', () => open(f.dataset.find)); f.addEventListener('click', () => open(f.dataset.find)); });
  let lens;
  if (plain) foot.classList.add('lit');
  else {
    const twin = body.cloneNode(true);
    twin.classList.add('lit'); twin.inert = true;
    lens = new Lens(foot, twin, { r: clamp(innerWidth * 0.085, 96, 136), zoom: 1.32 });
    const finds = $$('.find', body);
    lens.el.style.opacity = 0;
    foot.addEventListener('pointerenter', (e) => { const r = foot.getBoundingClientRect(); lens.at(e.clientX - r.left, e.clientY - r.top); lens.show(); });
    foot.addEventListener('pointerleave', () => lens.hide());
    foot.addEventListener('pointermove', (e) => {
      const r = foot.getBoundingClientRect();
      lens.to(e.clientX - r.left, e.clientY - r.top, 0.3);
      for (const f of finds) { const q = f.getBoundingClientRect(); if (e.clientX > q.left - 10 && e.clientX < q.right + 10 && e.clientY > q.top - 10 && e.clientY < q.bottom + 10) open(f.dataset.find); }
    });
  }
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    if (plain) [0, 1, 2].forEach((i) => setTimeout(() => open(i), still() ? 0 : 500 + i * 350));
    if (!CONTRACT) return;
    try {
      const { totals } = await import('../chain/index.js');
      const t = await totals();
      $('[data-when]', foot).textContent = 'read from the contract just now';
      for (const [k, v] of Object.entries(t)) $$(`[data-n="${k}"]`, foot).forEach((b) => { if (still()) b.textContent = v; else { const o = { v: 0 }; gsap.to(o, { v, duration: 1.1, ease: 'power2.out', onUpdate: () => { b.textContent = Math.round(o.v); } }); } });
    } catch (err) { console.warn('totals', err.message); $('[data-when]', foot).textContent = 'BOT Chain didn’t answer. Reload to count again.'; }
  }, { rootMargin: '200px' });
  io.observe(foot);
  return () => { io.disconnect(); lens?.kill(); };
}
export const footer = { view, start };

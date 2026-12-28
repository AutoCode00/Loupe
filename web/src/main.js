import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource-variable/caveat';
import './styles/base.css';
import gsap from 'gsap';
import { $, html, set, still } from './lib/dom.js';
import { asset, href, onRoute, where } from './lib/route.js';

const root = $('#root');
const TITLES = { app: 'New report', r: 'Condition report', c: 'Then and now', privacy: 'Privacy', deploy: 'Deploy the contract' };
let leave, turn = 0, first = true;

async function page() {
  const me = ++turn, { path, query, hash } = where(), [, name = '', id = ''] = path.split('/');
  const load = {
    '': () => import('./site/home.js').then((m) => (el) => m.home(el, { entered })),
    app: () => import('./app/app.js').then((m) => (el) => m.app(el, query)),
    r: () => import('./pages/report.js').then((m) => (el) => m.report(el, id)),
    c: () => import('./pages/compare.js').then((m) => (el) => m.compare(el, id)),
    privacy: () => import('./pages/privacy.js').then((m) => m.privacy),
    deploy: () => import('./pages/deploy.js').then((m) => m.deployPage),
  }[name];
  const entered = first ? opening(name === '') : Promise.resolve();
  first = false;
  const show = load ? await load() : lost;
  if (me !== turn) return;
  leave?.();
  root.className = '';
  if (!hash) scrollTo(0, 0);
  document.title = TITLES[name] ? `${TITLES[name]} · Loupe` : 'Loupe · Look closer before you buy, sell or lend';
  leave = show(root);
  if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
}

const lost = (el) => { set(el, html`<main class="lost wrap"><h1>Nothing to see <em>here.</em></h1><p class="lead">We looked closely. This page doesn’t exist.</p><a class="btn plain" data-go="/" href="${href('/')}">Back to the start</a></main>`); };

/** A red dot grows into the lens. On the site it opens fully; other pages skip straight to the content. */
function opening(full) {
  const el = $('#load');
  if (!full || still() || sessionStorage.getItem('loupe:seen')) { el.remove(); return Promise.resolve(); }
  sessionStorage.setItem('loupe:seen', '1');
  const n = $('.n', el), c = $('.c', el), o = { v: 0 }, pad = (v, k) => String(Math.round(v)).padStart(k, '0');
  const at = (e) => { c.textContent = `x ${pad(e.clientX, 4)} y ${pad(e.clientY, 4)}`; };
  addEventListener('pointermove', at);
  let done = 0;
  const img = (src) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = asset(src); });
  const jobs = [document.fonts.ready, img('img/watch-now.webp'), img('img/loupe.webp'), new Promise((r) => setTimeout(r, 900))];
  // The dot ends exactly where the loupe is waiting.
  const lens = (k) => { const r = $('#watch')?.getBoundingClientRect(); return r ? (k === 'x' ? r.left + r.width / 2 - innerWidth / 2 : r.top + r.height / 2 - innerHeight / 2) : 0; };
  const grow = () => gsap.to(o, { v: (++done / jobs.length) * 100, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => { n.textContent = `${pad(o.v, 3)}%`; } });
  jobs.forEach((j) => j.then(grow));
  return Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 6000))]).then(() => new Promise((ok) => {
    gsap.timeline({ onComplete: () => { el.remove(); removeEventListener('pointermove', at); } })
      .to('#load .say, #load p', { y: -30, opacity: 0, duration: 0.45, stagger: 0.04, ease: 'power2.in' }, 0.35)
      .to('#load .dot', { scale: 0.9, duration: 0.8, ease: 'expo.inOut' }, 0.3)
      .add(ok, 0.95)
      .to('#load .bg', { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, 0.95)
      .to('#load .dot', { x: () => lens('x'), y: () => lens('y'), scale: 0.72, duration: 0.7, ease: 'expo.inOut' }, 0.95)
      .to('#load .dot', { opacity: 0, duration: 0.45, ease: 'power1.in' }, 1.25);
  }));
}

onRoute(page);
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-scroll]');
  if (!a) return;
  const t = document.getElementById(a.dataset.scroll);
  if (!t) return;
  e.preventDefault();
  t.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
});
page();

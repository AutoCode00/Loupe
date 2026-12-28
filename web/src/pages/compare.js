import gsap from 'gsap';
import { $, $$, html, make, set, still } from '../lib/dom.js';
import { href } from '../lib/route.js';
import { disc } from '../lib/marks.js';
import { GRADES, TYPES, day, sizeOf } from '../lib/words.js';
import { compareSlider } from '../lib/compare.js';
import { diff, fileUrl, readReport } from '../lib/report.js';
import { load } from '../lib/load.js';
import * as chain from '../chain/index.js';
import { ruleDown, shell } from '../app/shell.js';
import { SAMPLE, sampleReport } from '../site/sample.js';
import '../styles/app.css';

const lost = (title, text) => html`<div class="lost rp"><h1>${title}</h1><p class="lead">${text}</p><a class="btn" data-go="/c/sample" href="${href('/c/sample')}">See a sample ${disc}</a></div>`;

export function compare(root, id) {
  const ui = shell(root, { links: html`<a data-go="/#how" href="${href('/#how')}">How it works</a><a data-go="/c/sample" href="${href('/c/sample')}">Sample</a><a data-go="/app" href="${href('/app')}">Start a report</a>` });
  let dead = false, item, ids = [], turn = 0;
  const cache = new Map();
  set(ui.main, html`<p class="rp mono dim" role="status">Laying them side by side…</p>`);
  (async () => {
    try {
      if (id === 'sample') {
        const now = sampleReport(), old = ['scratch', 'wear'];
        const then = { ...now, at: now.at - 365 * 86400, grade: 1, photos: [{ ...now.photos[0], src: SAMPLE.then }], marks: SAMPLE.marks.filter((m) => old.includes(m.type)).map((m) => ({ ...m, size: 'small' })), declined: [] };
        [then, now].forEach((r, i) => { const x = readReport(r, { local: true }); cache.set(i + 1, { report: x, chain: { id: i + 1, at: x.at, grade: x.grade } }); });
        ids = [1, 2]; item = { ...SAMPLE.item };
      } else if (!/^[1-9]\d{0,8}$/.test(id) || !chain.live) return set(ui.main, lost('Nothing to compare', chain.live ? 'Compare links end in an item number.' : 'The contract isn’t live yet, so there are no real reports to compare.'));
      else { [item, ids] = await Promise.all([chain.getItem(+id), chain.reportsOf(+id)]); if (ids.length < 2) return set(ui.main, lost('One report so far', 'This item needs a second report before there’s anything to compare.')); }
      const all = await Promise.all(ids.map(async (r) => ({ id: r, at: cache.get(r)?.chain.at ?? (await chain.getReport(r)).at })));
      if (!dead) frame(all);
    } catch (e) { if (!dead) set(ui.main, lost('Couldn’t open it', chain.explain(e).message)); }
  })();

  function frame(all) {
    document.title = `${item.name}, then and now · Loupe`;
    const opt = (sel) => html`${all.map((r) => html`<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${day(r.at)}${id === 'sample' ? '' : ` · report ${r.id}`}</option>`)}`;
    set(ui.main, html`<article class="rp cp">${ruleDown}<header class="rp-head"><div><p class="mono dim">${id === 'sample' ? 'Sample. A 3D model, not on the chain.' : `Item ${id} · ${all.length} reports`}</p><h1>${item.name}</h1></div></header>
      <div class="cp-pick"><label>Earlier<select data-a>${opt(ids.at(-2))}</select></label><label>Later<select data-b>${opt(ids.at(-1))}</select></label><label>Photo<select data-p></select></label></div>
      <div class="rp-main"><div class="cp-slot"></div><div class="rp-side"></div></div></article>`);
    $('.cp-pick', root).onchange = (e) => draw(!e.target.matches('[data-p]'));
    draw(true);
  }

  async function get(r) { if (!cache.has(r)) cache.set(r, await load(r)); return cache.get(r); }
  async function draw(fresh) {
    const me = ++turn, slot = $('.cp-slot', root), side = $('.rp-side', root), pick = $('[data-p]', root);
    let one = +$('[data-a]', root).value, two = +$('[data-b]', root).value;
    if (one === two) { set(slot, html`<p class="lead">Choose two different reports.</p>`); set(side, ''); return; }
    if (one > two) { [one, two] = [two, one]; $('[data-a]', root).value = one; $('[data-b]', root).value = two; }
    let a, b;
    try { [a, b] = await Promise.all([get(one), get(two)]); } catch (e) { set(slot, html`<p class="alert">${chain.explain(e).message}</p>`); return; }
    if (dead || me !== turn) return;
    if (!a.report || !b.report) { set(slot, html`<div class="alert"><b>${a.report ? 'The later' : 'The earlier'} report can’t be shown.</b><p>Its photos are missing or don’t match the chain.</p></div>`); set(side, ''); return; }
    const pairs = b.report.photos.map((p, i) => ({ angle: p.angle, a: a.report.photos.findIndex((q) => q.angle === p.angle), b: i })).filter((p) => p.a >= 0);
    if (!pairs.length) { set(slot, html`<p class="lead">These two reports have no photo of the same side.</p>`); set(side, ''); return; }
    if (fresh) set(pick, html`${pairs.map((p, i) => html`<option value="${i}">${p.angle}</option>`)}`);
    const pair = pairs[+pick.value] ?? pairs[0], pa = a.report.photos[pair.a], pb = b.report.photos[pair.b], src = (p) => p.src ?? fileUrl(p.cid);
    const on = (r, i) => r.marks.filter((m) => m.photo === i);
    const before = on(a.report, pair.a), after = diff(before, on(b.report, pair.b)), news = after.filter((m) => m.fresh);
    const el = compareSlider({ ratio: pb.w / pb.h, a: { src: src(pa), alt: `${pa.angle}, ${day(a.chain.at)}`, label: day(a.chain.at), marks: before }, b: { src: src(pb), alt: `${pb.angle}, ${day(b.chain.at)}`, label: day(b.chain.at), marks: after } });
    slot.replaceChildren(el, make(html`<p class="fine" style="margin-top:14px">Pins are matched by type and place on the photo. If the two photos were framed differently, an old mark can show up as new.</p>`));
    const row = (m) => html`<li><div class="who"><i class="num ${m.fresh ? 'yes' : 'no'}">${m.n}</i><span><b>${TYPES[m.type].name}</b><span class="mono dim">${sizeOf(m)}${m.where ? ` · ${m.where}` : ''}</span></span></div></li>`;
    set(side, html`<div class="grade-big"><b>${GRADES[b.chain.grade].name}</b><span>${a.chain.grade === b.chain.grade ? 'Same grade as before' : `Was “${GRADES[a.chain.grade].name}”`}</span></div>
      <h2>${news.length ? `${news.length} new on this side` : 'Nothing new on this side'}</h2><ul class="pins">${news.map(row)}</ul>${after.length > news.length ? html`<h2>Already there</h2><ul class="pins">${after.filter((m) => !m.fresh).map(row)}</ul>` : ''}`);
    if (!still()) { const o = { v: 100 }; gsap.to(o, { v: 50, duration: 1.4, ease: 'expo.inOut', onUpdate: () => el.move(o.v) }); gsap.from($$('.rp-side > *', root), { opacity: 0, y: 14, stagger: 0.05, duration: 0.5, clearProps: 'all' }); }
  }
  return () => { dead = true; ui.kill(); };
}

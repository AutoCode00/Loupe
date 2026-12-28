import gsap from 'gsap';
import { $, $$, copy, html, on, raw, set, still, toast } from '../lib/dom.js';
import { fullUrl, href } from '../lib/route.js';
import { disc, signPath } from '../lib/marks.js';
import { GRADES, KINDS, NOTE_MAX, TYPES, count, day, foundBy, minute, short, sizeOf } from '../lib/words.js';
import { fileUrl, lookOf, readReport, unlisted } from '../lib/report.js';
import { load } from '../lib/load.js';
import * as chain from '../chain/index.js';
import { CHAIN, CONTRACT } from '../config.js';
import { ruleDown, shell } from '../app/shell.js';
import { sampleReport } from '../site/sample.js';
import '../styles/app.css';

const links = html`<a data-go="/#how" href="${href('/#how')}">How it works</a><a data-go="/r/sample" href="${href('/r/sample')}">Sample</a><a data-go="/app" href="${href('/app')}">Start a report</a>`;
const lost = (title, text) => html`<div class="lost rp"><h1>${title}</h1><p class="lead">${text}</p><a class="btn" data-go="/" href="${href('/')}">Back to the start ${disc}</a></div>`;
const signature = (i) => raw(`<svg viewBox="0 0 260 60" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" style="transform:scaleX(${1 - (i % 3) * 0.12}) rotate(${(i % 3) - 1}deg)"><path d="${signPath}"/></svg>`);

export function report(root, id) {
  const ui = shell(root, { links });
  const ends = [() => ui.kill()];
  let dead = false;
  set(ui.main, html`<p class="rp mono dim" role="status">Opening the report…</p>`);

  if (id === 'sample') { const r = readReport(sampleReport(), { local: true }); show({ sample: true, report: r, item: { ...r.item, owner: null }, chain: null, signs: [], others: [] }); }
  else if (!/^[1-9]\d{0,8}$/.test(id)) set(ui.main, lost('No such report', 'Report links end in a number, like /r/12.'));
  else if (!chain.live) set(ui.main, lost('Not on the chain yet', 'The contract isn’t live, so there are no public reports. The sample shows what one looks like.'));
  else open();

  async function open() {
    try {
      const got = await load(+id);
      const [item, signs, others] = await Promise.all([chain.getItem(got.chain.item), chain.signaturesOf(+id), chain.reportsOf(got.chain.item)]);
      if (!dead) show({ ...got, item, signs, others });
    } catch (e) { if (!dead) { const x = chain.explain(e); set(ui.main, x.code === 'NotFound' ? lost('No such report', 'Nothing has been published under this number.') : lost('Couldn’t open it', x.message)); } }
  }

  function show(s) {
    const r = s.report, grade = GRADES[s.chain?.grade ?? r.grade];
    const at = s.chain?.at ?? r.at, src = (p) => p.src ?? fileUrl(p.cid);
    document.title = `${s.item.name} · Loupe`;
    const later = s.others.at(-1);
    set(ui.main, html`<article class="rp">${ruleDown}
      <header class="rp-head"><div><p class="mono dim">${s.sample ? 'Sample report. A 3D model, not on the chain.' : `Report ${id} · ${minute(at)}`}</p><h1>${s.item.name}</h1><p class="lead">${KINDS[s.item.kind]?.name ?? 'Item'}${s.item.year ? `, ${s.item.year}` : ''}</p></div>
        <div class="rp-tools">${s.others.length > 1 ? html`<a class="btn small ghost" data-go="/c/${s.item.id}" href="${href(`/c/${s.item.id}`)}">Compare ${s.others.length} reports</a>` : s.sample ? html`<a class="btn small ghost" data-go="/c/sample" href="${href('/c/sample')}">Compare with 1 year earlier</a>` : ''}<button class="btn small ghost" data-link>Copy link</button>${r ? html`<button class="btn small ghost" data-pdf>Save PDF</button>` : ''}</div></header>
      ${later && later !== +id ? html`<p class="alert">There is a newer report for this item. <a data-go="/r/${later}" href="${href(`/r/${later}`)}">Open report ${later}</a></p>` : ''}
      <div class="rp-main"><div class="rp-photo">${r ? html`<div class="osd"><div class="osd-view"></div><span class="chip osd-cap"></span><div class="osd-tools"><button data-z="1.6" aria-label="Zoom in">+</button><button data-z="0.625" aria-label="Zoom out">−</button><button data-z="0" aria-label="Whole photo">⤢</button></div></div>
          <div class="strip">${r.photos.map((p, i) => html`<button class="thumb" data-i="${i}" aria-label="${p.angle}"><img src="${src(p)}" alt="" loading="lazy" crossorigin="anonymous"><i>${r.marks.filter((m) => m.photo === i).length || ''}</i></button>`)}</div>`
        : html`<div class="alert"><b>${{ missing: 'The photos can’t be loaded right now.', changed: 'This file isn’t the one that was published.', unreadable: 'The report file can’t be read.' }[s.problem]}</b><p>${s.problem === 'changed' ? 'Its fingerprint doesn’t match the one on the chain, so it isn’t shown.' : 'The grade, number of marks and signatures below come from the chain and still stand.'}</p></div>`}</div>
        <div class="rp-side"><div class="grade-big"><b>${grade.name}</b><span>${grade.say}</span></div><p class="fine">Grade chosen by the owner. ${s.chain?.marks ?? r.marks.length} marks confirmed.</p>
          <div class="objections"></div>
          ${r ? html`<h2>Marks</h2><ol class="pins"></ol><div class="declined"></div>` : ''}
          <h2>Signatures</h2><ul class="sigs"></ul><div class="sign-box"></div>
          <h2>${s.sample ? 'Good to know' : 'On the chain'}</h2><ul class="checks"></ul>
          <p class="fine">Loupe describes condition only. It never says whether an item is genuine or what it’s worth.</p></div></div></article>`);
    if (!still()) gsap.from($$('.rp-head > *, .rp-side > *', root), { opacity: 0, y: 18, duration: 0.6, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' });

    // Signatures. Disagreements also stand right under the grade.
    const paintSigns = () => {
      set($('.objections', root), html`${s.signs.filter((x) => !x.matches).map((x) => html`<div class="differs"><b>${short(x.by)} saw something different</b><p>${x.note}</p><p class="mono dim">${day(x.at)}</p></div>`)}`);
      set($('.sigs', root), s.signs.length ? html`${s.signs.map((x, i) => html`<li class="${x.matches ? '' : 'no'}">${x.matches ? signature(i) : ''}<b>${x.matches ? 'Seen, and it matches' : 'Something differs'}</b>${x.note ? html`<span class="hand">${x.note}</span>` : ''}<span class="mono dim">${s.sample ? '' : `${x.by} · `}${minute(x.at)}</span></li>`)}` : html`<li><b>No one has countersigned yet</b><span class="fine">Only the owner’s word so far.</span></li>`);
    };
    paintSigns();
    if (r) photos(s, src);
    if (!s.sample) { signing(s, paintSigns); facts(s); } else {
      set($('.sign-box', root), html`<p class="fine">On a real report, a buyer, a friend or a shop signs here with their own wallet after seeing the item.</p>`);
      set($('.checks', root), html`<li>The watch is a 3D model we made, so it belongs to no brand.</li><li>Every size in millimetres is measured from that model.</li>`);
    }
    $('[data-link]', root).onclick = () => copy(fullUrl(`/r/${id}`), 'Link copied');
    $('[data-pdf]', root)?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Making the PDF…';
      try { const m = await import('./pdf.js'); await m.savePdf({ ...s, id, grade, at, src, link: fullUrl(`/r/${id}`) }); } catch (x) { console.error(x); toast('The PDF couldn’t be made. Use your browser’s print instead.', { bad: true }); }
      b.disabled = false; b.textContent = 'Save PDF';
    });
  }

  async function photos(s, src) {
    const r = s.report, list = $('.pins', root), cap = $('.osd-cap', root);
    let now = -1, chosen = null, overlays = [];
    set(list, r.marks.length ? html`${r.marks.map((m) => html`<li data-n="${m.n}"><button class="who"><i class="num yes">${m.n}</i><span><b>${TYPES[m.type].name}</b><span class="mono dim">${sizeOf(m)}${m.where ? ` · ${m.where}` : ''}${r.photos.length > 1 ? ` · ${r.photos[m.photo].angle}` : ''}</span></span></button>${m.text ? html`<p>${m.text}</p>` : ''}${m.note ? html`<p class="hand">${m.note}</p>` : ''}<span class="mono dim">${foundBy(m)}${m.maybe ? ', AI wasn’t sure' : ''}</span></li>`)}` : html`<li class="none"><p>The owner confirmed no marks on these photos.</p></li>`);
    if (r.declined.length) set($('.declined', root), html`<h2>Declined by the owner</h2><ul class="pins">${r.declined.map((m) => html`<li class="no"><p>AI saw a possible mark here, owner says no</p><span class="mono dim">${TYPES[m.type].name.toLowerCase()} · ${m.where || r.photos[m.photo].angle}</span></li>`)}</ul>`);

    const { default: OSD } = await import('openseadragon');
    if (dead) return;
    const v = OSD({ element: $('.osd-view', root), showNavigationControl: false, crossOriginPolicy: 'Anonymous', maxZoomPixelRatio: 4, visibilityRatio: 0.6, minZoomImageRatio: 0.9, animationTime: still() ? 0 : 0.9, springStiffness: 7, gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true, scrollToZoom: false }, gestureSettingsTouch: { pinchToZoom: true }, drawer: 'canvas' });
    ends.push(() => v.destroy());
    // Ctrl/⌘ + wheel zooms; a plain wheel keeps scrolling the page.
    v.addHandler('canvas-scroll', (e) => { if (e.originalEvent.ctrlKey || e.originalEvent.metaKey) { e.preventDefault = true; v.viewport.zoomBy(e.scroll > 0 ? 1.2 : 1 / 1.2, v.viewport.pointFromPixel(e.position)); v.viewport.applyConstraints(); } else e.preventDefault = false; });
    const light = (n) => { overlays.forEach((o) => o.classList.toggle('hot', +o.dataset.n === n)); $$('li', list).forEach((l) => l.classList.toggle('on', +l.dataset.n === n)); };
    const focus = (n, zoom = true) => {
      const m = r.marks.find((x) => x.n === n); chosen = n;
      const act = () => { light(n); if (zoom) { const p = r.photos[m.photo]; v.viewport.zoomTo(v.viewport.getHomeZoom() * 2.6).panTo(new OSD.Point(m.x / 100, (m.y / 100) * (p.h / p.w))); v.viewport.applyConstraints(); } };
      if (m.photo !== now) open(m.photo, act); else act();
    };
    const open = (i, then) => {
      now = i;
      const p = r.photos[i];
      cap.textContent = [p.angle, p.scale && 'ruler or coin in photo', p.blurred && 'serial number covered', p.soft && 'a little soft', !p.looked && 'AI didn’t look at this one'].filter(Boolean).join(' · ');
      $$('.thumb', root).forEach((t, k) => t.classList.toggle('on', k === i));
      v.addOnceHandler('open', () => {
        const ratio = v.world.getItemAt(0).getContentSize(), h = ratio.y / ratio.x;
        overlays = r.marks.filter((m) => m.photo === i).map((m) => {
          const b = Object.assign(document.createElement('button'), { className: 'pin', textContent: m.n }); b.dataset.n = m.n;
          b.setAttribute('aria-label', `Mark ${m.n}: ${TYPES[m.type].name}, ${sizeOf(m)}${m.where ? `, ${m.where}` : ''}`);
          new OSD.MouseTracker({ element: b, clickHandler: () => { focus(m.n); $(`li[data-n="${m.n}"]`, list).scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); } });
          b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focus(m.n); } });
          b.addEventListener('pointerenter', () => light(m.n)); b.addEventListener('pointerleave', () => light(chosen));
          v.addOverlay({ element: b, location: new OSD.Point(m.x / 100, (m.y / 100) * h), placement: OSD.Placement.CENTER, checkResize: false });
          return b;
        });
        if (then) then(); else if (!still()) gsap.from(overlays, { opacity: 0, duration: 0.3, stagger: 0.07 });
      });
      v.open({ type: 'image', url: src(p), crossOriginPolicy: 'Anonymous' });
    };
    v.addHandler('open-failed', () => { cap.textContent = 'This photo couldn’t be loaded.'; });
    on(root, 'click', '.thumb', (t) => { chosen = null; light(null); open(+t.dataset.i); });
    on(root, 'click', '[data-z]', (b) => { const z = +b.dataset.z; if (z) { v.viewport.zoomBy(z); v.viewport.applyConstraints(); } else { chosen = null; light(null); v.viewport.goHome(); } });
    on(list, 'click', 'li[data-n]', (l) => focus(+l.dataset.n));
    on(list, 'pointerover', 'li[data-n]', (l) => light(+l.dataset.n));
    list.addEventListener('pointerleave', () => light(chosen));
    open(0);
  }

  function signing(s, repaint) {
    const box = $('.sign-box', root);
    let mode = null, busy = false;
    const paint = () => {
      const { address } = chain.wallet, me = address?.toLowerCase();
      const own = me && (me === s.chain.by.toLowerCase() || me === s.item.owner.toLowerCase());
      const done = me && s.signs.some((x) => x.by.toLowerCase() === me);
      if (done) return set(box, html`<p class="ok-line">You’ve signed this report.</p>`);
      if (own) return set(box, html`<div class="sign"><p><b>This is your report.</b> Ask someone else to look at the item and sign.</p><button class="btn small ghost plain" data-share>Copy the link for them</button></div>`);
      if (s.signs.length >= 10) return set(box, html`<p class="fine">This report has all ten signatures it can hold.</p>`);
      set(box, mode === 'differs'
        ? html`<div class="sign"><label class="field small"><span>What’s different? <i class="left">${NOTE_MAX} left</i></span><textarea placeholder="There’s a second scratch on the clasp."></textarea></label><button class="btn" data-send="no">Sign with this note ${disc}</button><button class="link" data-back>Back</button><p class="fine">The note is public and can’t be removed.</p></div>`
        : html`<div class="sign"><p><b>Is the item in front of you?</b> Compare it with the photos, then sign.</p><button class="btn" data-send="yes">I’ve seen it, this matches ${disc}</button><button class="btn ghost plain" data-differs>Something differs</button></div>`);
    };
    const off = chain.onWallet(() => { if (!busy) paint(); }); ends.push(off);
    box.oninput = (e) => { const c = [...e.target.value]; if (c.length > NOTE_MAX) e.target.value = c.slice(0, NOTE_MAX).join(''); $('.left', box).textContent = `${NOTE_MAX - count(e.target.value)} left`; };
    box.onclick = async (e) => {
      if (e.target.closest('[data-share]')) return copy(fullUrl(`/r/${id}`), 'Link copied');
      if (e.target.closest('[data-differs]')) { mode = 'differs'; paint(); $('textarea', box).focus(); return; }
      if (e.target.closest('[data-back]')) { mode = null; paint(); return; }
      const b = e.target.closest('[data-send]'); if (!b || busy) return;
      const yes = b.dataset.send === 'yes', note = yes ? '' : $('textarea', box).value.trim();
      if (!yes && !note) { toast('Write what differs first.', { bad: true }); $('textarea', box).focus(); return; }
      busy = true; b.disabled = true; b.classList.add('busy'); const label = b.innerHTML; b.firstChild.textContent = 'Confirm in MetaMask… ';
      try {
        await chain.countersign(+id, yes, note, () => { b.firstChild.textContent = 'Waiting for BOT Chain… '; });
        s.signs = await chain.signaturesOf(+id); busy = false; mode = null;
        if (dead) return;
        repaint(); paint(); toast(yes ? 'Signed. Thank you for looking.' : 'Signed, with your note.');
        const p = $$('.sigs path', root).at(-1);
        if (yes && p && !still()) { const { DrawSVGPlugin } = await import('gsap/DrawSVGPlugin'); gsap.registerPlugin(DrawSVGPlugin); gsap.from(p, { drawSVG: '0%', duration: 1.5, ease: 'power2.inOut' }); }
      } catch (x) { busy = false; toast(chain.explain(x).message, { bad: true }); b.innerHTML = label; b.disabled = false; b.classList.remove('busy'); }
    };
  }

  async function facts(s) {
    const ul = $('.checks', root), r = s.report;
    const rows = [
      html`<li>Published by <a class="mono" href="${CHAIN.explorer}/address/${s.chain.by}" target="_blank" rel="noopener">${short(s.chain.by)} ↗</a> on ${day(s.chain.at)}</li>`,
      s.item.owner !== s.chain.by ? html`<li>The item now belongs to <span class="mono">${short(s.item.owner)}</span></li>` : '',
      r ? html`<li>The report file is exactly the one that was published</li>` : html`<li class="warn">The report file couldn’t be checked</li>`,
      r && !s.checks.facts ? html`<li class="warn">Grade or number of marks in the file differ from the chain. Trust the chain.</li>` : '',
      html`<li>Contract <a class="mono" href="${CHAIN.explorer}/address/${CONTRACT}" target="_blank" rel="noopener">${short(CONTRACT)} ↗</a></li>`,
    ];
    set(ul, html`${rows}${r ? html`<li class="wait ai">Checking what the AI saw…</li>` : ''}`);
    if (!r) return;
    let hidden = 0, silent = 0, failed = false;
    await Promise.all(r.photos.map(async (p, i) => {
      try { const look = await lookOf(p.lookOf || p.cid); if (look) hidden += unlisted(r, i, look).length; else if (p.looked) silent++; } catch { failed = true; }
    }));
    const li = $('.ai', ul); if (!li) return;
    const none = r.photos.every((p) => !p.looked);
    li.className = hidden || silent || none || failed ? 'warn' : '';
    li.textContent = hidden ? `The AI saw ${hidden} more possible ${hidden === 1 ? 'mark' : 'marks'} that this report doesn’t mention` : failed ? 'What the AI saw couldn’t be checked right now' : silent ? `There’s no AI record for ${silent} ${silent === 1 ? 'photo' : 'photos'} that the report says it looked at` : none ? 'AI didn’t look at these photos. The owner placed the pins.' : 'Everything the AI saw is listed, confirmed or declined';
  }

  return () => { dead = true; ends.forEach((f) => f()); };
}

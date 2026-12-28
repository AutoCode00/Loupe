import gsap from 'gsap';
import qrcode from 'qrcode-generator';
import { $, $$, copy, html, make, on, raw, set, still, toast } from '../lib/dom.js';
import { fullUrl, href } from '../lib/route.js';
import { disc, drawing, outline } from '../lib/marks.js';
import { askAi, cidOf, toReport, upload } from '../lib/report.js';
import { hide, prepare } from '../lib/photo.js';
import { mascot } from '../lib/mascot.js';
import { GRADES, KINDS, NOTE_MAX, SIZES, SIZE_HELP, TYPES, count, day, foundBy, sizeOf } from '../lib/words.js';
import * as chain from '../chain/index.js';
import { CHAIN } from '../config.js';
import { shell } from './shell.js';
import { shoot } from './camera.js';
import { stage } from './stage.js';
import * as drafts from './draft.js';
import '../styles/app.css';

const STEPS = ['Item', 'Shots', 'Look', 'Confirm', 'Grade', 'Hand over'];
const TX = { wait: 'Confirm in MetaMask…', sent: 'Waiting for BOT Chain…' };

export function app(root, query) {
  const ui = shell(root, { steps: STEPS });
  const who = mascot(104);
  set(ui.main, html`<div class="bench"><section class="bench-left" aria-live="off"></section><aside class="bench-side"><div class="say"><p class="hand" role="status"></p></div><div class="panel"></div><div class="acts"></div></aside></div>`);
  const left = $('.bench-left', root), panel = $('.panel', root), acts = $('.acts', root), line = $('.say p', root);
  $('.say', root).prepend(who);
  let d, view, dead = false, busy = false;
  const urls = new Map();

  const say = (mood, text) => {
    who.mood(mood);
    if (line.textContent === text) return;
    line.textContent = text;
    if (!still()) gsap.fromTo(line, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4 });
  };
  /** Saves the draft. Any change to its content makes an already uploaded report file out of date. */
  const keep = (changed = true) => { if (changed) Object.assign(d, { json: null, cid: null, hash: null }); drafts.save(d); };
  const url = (p) => { if (urls.get(p.id)?.blob !== p.blob) { if (urls.has(p.id)) URL.revokeObjectURL(urls.get(p.id).url); urls.set(p.id, { blob: p.blob, url: URL.createObjectURL(p.blob) }); } return urls.get(p.id).url; };
  const kind = () => KINDS[d.item.kind ?? 5];
  const pinsOf = (p) => d.marks.filter((m) => m.photo === p.id);
  const number = (m) => d.marks.indexOf(m) + 1;

  const reach = () => (d.published ? 5 : d.item.kind === null || !d.item.name ? 0 : !d.photos.length ? 1 : !d.looked ? 2 : d.marks.some((m) => m.state === 'ask') ? 3 : 4);
  function go(step) {
    if (busy || step > reach()) return;
    d.step = step;
    keep(false);
    draw();
    scrollTo({ top: 0, behavior: 'instant' });
  }
  ui.onStep(go);
  const actions = (tpl) => set(acts, tpl);
  function draw() {
    view?.();
    left.className = `bench-left at-${d.step}`;
    ui.step(d.step, reach());
    set(left, ''); set(panel, ''); set(acts, '');
    view = [itemStep, shotStep, lookStep, confirmStep, gradeStep, handStep][d.step]();
    if (!still()) gsap.from([...left.children, ...panel.children, ...acts.children], { opacity: 0, y: 16, duration: 0.5, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity' });
  }
  /** Runs one chain call behind a button and shows where it is. Everything entered so far is kept on failure. */
  async function tx(btn, fn) {
    if (busy) return null;
    busy = true;
    const label = btn.innerHTML, text = (t) => { btn.firstChild.textContent = `${t} `; };
    btn.disabled = true; btn.classList.add('busy');
    text(TX.wait);
    try { return await fn(() => text(TX.sent)); }
    catch (e) { const x = chain.explain(e); say('sorry', x.code === 'rejected' ? 'No rush. Nothing is lost.' : 'That didn’t go through. Your work is kept.'); toast(x.message, { bad: true }); return null; }
    finally { busy = false; if (!dead) { btn.innerHTML = label; btn.disabled = false; btn.classList.remove('busy'); } }
  }

  // ---- 1 · item
  function itemStep() {
    say('idle', d.item.id ? 'It’s on the chain. On to the photos.' : 'What are we looking at?');
    const locked = Boolean(d.item.id);
    set(left, html`<h1>What’s on <em>your table?</em></h1><div class="kinds pick" role="radiogroup" aria-label="Type of item">${KINDS.map((k, i) => html`<button class="kind" role="radio" aria-checked="${d.item.kind === i}" data-kind="${i}" ${raw(locked ? 'disabled' : '')}>${drawing(k.art)}<span class="kind-name">${k.name}</span></button>`)}</div><div class="mine" hidden></div>`);
    set(panel, html`<label class="field"><span>Name</span><input id="name" maxlength="80" autocomplete="off" value="${d.item.name}" placeholder="${kind().ask}" ${raw(locked ? 'disabled' : '')}></label>
      <label class="field"><span>Year <i>if you know it</i></span><input id="year" inputmode="numeric" maxlength="4" autocomplete="off" value="${d.item.year}" placeholder="1968" ${raw(locked ? 'disabled' : '')}></label>`);
    actions(locked
      ? html`<p class="ok-line">Item ${d.item.id} on ${CHAIN.name}</p><button class="btn" data-next>Go to the shots ${disc}</button>`
      : html`<button class="btn" data-add>Add item ${disc}</button><button class="link" data-later>Take photos first, add it when I publish</button><p class="fine">Adding an item is one small transaction. You pay gas only.</p>`);
    const check = () => {
      d.item.name = $('#name', panel).value.trim(); d.item.year = $('#year', panel).value.trim();
      const bad = d.item.kind === null ? 'Pick a type first.' : !d.item.name ? 'Give it a name first.' : new TextEncoder().encode(d.item.name).length > 80 ? 'That name is too long.' : d.item.year && !/^\d{4}$/.test(d.item.year) ? 'The year should be four digits.' : '';
      return bad;
    };
    const ready = () => { const bad = check(); if (bad) { say('unsure', bad); (d.item.kind === null ? $('.kind', left) : !d.item.name ? $('#name', panel) : $('#year', panel)).focus(); } return !bad; };
    panel.oninput = () => { check(); keep(); ui.step(0, reach()); };
    panel.onkeydown = (e) => { if (e.key === 'Enter') $('[data-add],[data-next]', acts)?.click(); };
    left.onclick = (e) => {
      const b = e.target.closest('[data-kind]');
      if (!b) return;
      d.item.kind = +b.dataset.kind;
      $$('[data-kind]', left).forEach((k) => k.setAttribute('aria-checked', k === b));
      $('#name', panel).placeholder = kind().ask;
      say('found', `${kind().name}. Good choice.`);
      keep(); $('#name', panel).focus({ preventScroll: true });
    };
    acts.onclick = async (e) => {
      if (e.target.closest('[data-next]')) return go(1);
      if (e.target.closest('[data-later]')) { if (ready()) go(1); return; }
      const b = e.target.closest('[data-add]');
      if (!b || !ready()) return;
      const id = await tx(b, (sent) => chain.addItem(d.item.kind, d.item.name, +d.item.year || 0, sent));
      if (id) { d.item.id = id; keep(false); go(1); }
    };
    const off = chain.onWallet(async ({ address, right }) => {
      const box = $('.mine', left);
      if (!address || !right || !chain.live || !box) return;
      try {
        const ids = await chain.itemsOf(address);
        if (!ids.length || !box.isConnected) return;
        const items = await Promise.all(ids.slice(-12).reverse().map(async (id) => ({ ...(await chain.getItem(id)), reports: await chain.reportsOf(id) })));
        set(box, html`<h2>Yours already</h2><ul>${items.map((i) => html`<li data-id="${i.id}"><span class="mine-art">${drawing(KINDS[i.kind].art)}</span><span><b>${i.name}</b><span class="mono dim">${i.year || 'year unknown'} · ${i.reports.length} ${i.reports.length === 1 ? 'report' : 'reports'}</span></span>
          <span class="row">${i.reports.length ? html`<a class="link" data-go="/r/${i.reports.at(-1)}" href="${href(`/r/${i.reports.at(-1)}`)}">Latest</a>` : ''}${i.reports.length > 1 ? html`<a class="link" data-go="/c/${i.id}" href="${href(`/c/${i.id}`)}">Compare</a>` : ''}<button class="link" data-give>Hand over</button><button class="btn ghost small" data-again>New report</button></span></li>`)}</ul>`);
        box.hidden = false;
        on(box, 'click', '[data-again]', (b) => { const i = items.find((x) => x.id === +b.closest('li').dataset.id); const keepPhotos = !d.item.id && d.photos.length && d.item.kind === i.kind; d = { ...(keepPhotos ? d : drafts.fresh()), item: { id: i.id, kind: i.kind, name: i.name, year: i.year || '' }, step: 1 }; keep(); draw(); });
        on(box, 'click', '[data-give]', (b) => { const i = items.find((x) => x.id === +b.closest('li').dataset.id); giveAway(i); });
      } catch (e) { console.warn('items', e.message); }
    });
    return () => { off(); left.onclick = acts.onclick = panel.oninput = panel.onkeydown = null; };
  }
  function giveAway(item) {
    const el = make(html`<dialog class="box"><h2>Hand over</h2><p>${item.name} moves to another wallet. Its reports stay with it, and you can’t undo this.</p><label class="field"><span>New owner’s address</span><input placeholder="0x…" autocomplete="off" spellcheck="false"></label><div class="row"><button class="btn" data-yes>Hand it over ${disc}</button><button class="btn ghost plain" data-no>Keep it</button></div></dialog>`);
    document.body.append(el); el.showModal();
    el.addEventListener('close', () => el.remove());
    $('[data-no]', el).onclick = () => el.close();
    $('[data-yes]', el).onclick = async (e) => {
      const to = $('input', el).value.trim();
      if (!/^0x[0-9a-fA-F]{40}$/.test(to)) return toast('That isn’t a wallet address. It starts with 0x and has 42 characters.', { bad: true });
      if (await tx(e.currentTarget, (sent) => chain.transferItem(item.id, to, sent))) { el.close(); toast(`${item.name} has a new owner`); draw(); }
    };
  }

  // ---- 2 · shot list
  function shotStep() {
    const tips = ['Put a coin or a ruler next to it.', 'Daylight beats a lamp.', 'Fill the outline, then hold still.'];
    const slots = kind().shots;
    const cam = Boolean(navigator.mediaDevices?.getUserMedia);
    let slot = 0;
    set(left, html`<h1>Six shots, <em>good light.</em></h1><div class="shots">${slots.map(([name], i) => html`<div class="shot" data-slot="${i}"></div>`)}</div><input type="file" accept="image/*" multiple hidden>`);
    set(panel, html`<ul class="tips"><li>One photo is enough to start. More angles make a better report.</li><li>With a coin or a ruler in the picture, sizes come out in millimetres.</li><li>Location data is removed on your device, before anything is uploaded.</li></ul>`);
    const file = $('input[type=file]', left);
    const paint = () => {
      slots.forEach(([name, shape], i) => {
        const p = d.photos.find((x) => x.slot === i), box = $(`[data-slot="${i}"]`, left);
        box.className = `shot ${p ? 'has' : ''} ${p?.soft ? 'soft' : ''}`;
        set(box, p
          ? html`<img src="${url(p)}" alt="${name}"><span class="shot-name chip">${name}</span>${p.soft && !p.kept ? html`<div class="shot-soft"><p>Too soft to judge. Try by a window.</p><div class="row"><button class="btn small plain" data-take>Retake</button><button class="link" data-keep>Use it anyway</button></div></div>` : html`<div class="shot-tools"><button class="chip" data-take>Retake</button><button class="chip" data-drop aria-label="Remove ${name}">Remove</button></div>`}`
          : html`<button class="shot-empty" data-take>${outline(shape)}<span><b>${name}</b><i class="mono">${i + 1}/6</i></span></button>${cam ? html`<button class="link shot-cam mono" data-cam>Use camera</button>` : ''}`);
      });
      const n = d.photos.length, soft = d.photos.filter((p) => p.soft && !p.kept).length;
      actions(html`<button class="btn" data-next ${raw(!n || soft ? 'disabled' : '')}>${n ? `Look at ${n === 1 ? 'this photo' : `these ${n}`}` : 'Look closer'} ${disc}</button>${soft ? html`<p class="fine">Retake or keep the soft ${soft === 1 ? 'photo' : 'photos'} first.</p>` : ''}`);
      ui.step(1, reach());
      if (soft) say('unsure', 'Too soft to judge. Try by a window.'); else say(n ? 'found' : 'idle', n ? (n === 6 ? 'All six. Lovely.' : tips[n % 3]) : tips[0]);
    };
    const put = async (blob, i) => {
      const box = $(`[data-slot="${i}"]`, left); box.classList.add('load');
      try {
        const p = await prepare(blob);
        const old = d.photos.find((x) => x.slot === i);
        if (old) { d.marks = d.marks.filter((m) => m.photo !== old.id); d.photos.splice(d.photos.indexOf(old), 1); }
        d.photos.push({ id: drafts.uid(), slot: i, angle: slots[i][0], blob: p.blob, w: p.w, h: p.h, soft: p.soft });
        d.photos.sort((a, b) => a.slot - b.slot); d.looked = false;
        keep();
      } catch { toast('This file couldn’t be opened as a photo. Try a JPG or PNG.', { bad: true }); }
      if (!dead && d.step === 1) paint();
    };
    const many = async (files) => { let i = slot; for (const f of [...files].slice(0, 6)) { while (i < 6 && i !== slot && d.photos.some((p) => p.slot === i)) i++; if (i > 5) break; await put(f, i); i++; } };
    file.onchange = () => { many(file.files); file.value = ''; };
    left.onclick = async (e) => {
      const box = e.target.closest('.shot'); if (!box) return;
      slot = +box.dataset.slot;
      const p = d.photos.find((x) => x.slot === slot), touch = matchMedia('(hover: none)').matches;
      if (e.target.closest('[data-keep]')) { p.kept = true; keep(); return paint(); }
      if (e.target.closest('[data-drop]')) { d.marks = d.marks.filter((m) => m.photo !== p.id); d.photos = d.photos.filter((x) => x !== p); keep(); return paint(); }
      const wantsCam = e.target.closest('[data-cam]') || (touch && cam && e.target.closest('[data-take]'));
      if (wantsCam) {
        try { const b = await shoot(slots[slot][0], slots[slot][1]); if (b) await put(b, slot); } catch { if (touch) file.click(); else toast('No camera available. Choose a file instead.', { bad: true }); }
      } else if (e.target.closest('[data-take]')) file.click();
    };
    left.ondragover = (e) => { e.preventDefault(); const b = e.target.closest('.shot'); $$('.shot', left).forEach((s) => s.classList.toggle('over', s === b)); };
    left.ondragleave = () => $$('.shot', left).forEach((s) => s.classList.remove('over'));
    left.ondrop = (e) => { e.preventDefault(); $$('.shot', left).forEach((s) => s.classList.remove('over')); slot = +(e.target.closest('.shot')?.dataset.slot ?? Math.max(0, slots.findIndex((_, i) => !d.photos.some((p) => p.slot === i)))); many(e.dataTransfer.files); };
    acts.onclick = (e) => { if (e.target.closest('[data-next]')) go(2); };
    paint();
    return () => { left.onclick = left.ondrop = left.ondragover = left.ondragleave = acts.onclick = null; };
  }

  // ---- 3 · look
  function lookStep() {
    let gone = false, current, stop;
    const show = (p) => { stop?.(); current?.kill(); current = stage({ ...p, url: url(p) }, { marks: pinsOf(p), number, loupe: false }); $('.look-slot', left).replaceChildren(current); };
    set(left, html`<div class="look-slot"></div><div class="strip">${d.photos.map((p) => html`<button class="thumb" data-id="${p.id}" aria-label="${p.angle}"><img src="${url(p)}" alt=""><i></i></button>`)}</div>`);
    const mark = () => $$('.thumb', left).forEach((t) => { const p = d.photos.find((x) => x.id === t.dataset.id); t.className = `thumb ${p.looked ? 'done' : p.failed ? 'fail' : ''} ${p.id === shown ? 'on' : ''}`; $('i', t).textContent = p.looked ? pinsOf(p).length : p.failed ? '!' : ''; });
    let shown = d.photos[0].id;
    const open = (p) => { shown = p.id; show(p); mark(); };
    requestAnimationFrame(() => open(d.photos[0]));

    const summary = () => {
      const ai = d.marks.filter((m) => m.by === 'ai').length, failed = d.photos.filter((p) => !p.looked), codes = d.photos.filter((p) => p.serials?.length && !p.blurred && !p.codesOk);
      set(panel, html`
        ${codes.map((p) => html`<div class="alert" data-code="${p.id}"><b>${p.angle}: a serial number is visible.</b><p>Cover it before the photo is uploaded. It can’t be uncovered later, by anyone.</p><div class="row"><button class="btn small plain" data-blur>Blur it</button><button class="link" data-leave>Leave it visible</button></div></div>`)}
        ${failed.length ? html`<div class="alert"><b>${failed[0].failed === 'off' ? 'The AI isn’t connected here.' : failed[0].failed === 'slow_down' ? 'That was a lot of looking.' : `AI couldn’t look at ${failed.length === d.photos.length ? 'your photos' : failed.length === 1 ? failed[0].angle.toLowerCase() : `${failed.length} photos`}.`}</b><p>${failed[0].failed === 'slow_down' ? 'Wait a minute, then try again, or place pins by hand.' : 'You can place the pins by hand. The report will say that AI didn’t look.'}</p>${failed[0].failed === 'off' ? '' : html`<button class="btn small ghost plain" data-retry>Try again</button>`}</div>` : ''}
        <dl class="facts"><div><dt>Possible marks</dt><dd>${ai}</dd></div><div><dt>Photos looked at</dt><dd>${d.photos.length - failed.length} of ${d.photos.length}</dd></div></dl>`);
      actions(html`<button class="btn" data-next>${ai ? 'Go through the pins' : 'Place pins'} ${disc}</button>${codes.length ? html`<p class="fine">Decide about the serial number first.</p>` : ''}`);
      $('[data-next]', acts).disabled = codes.length > 0;
      if (codes.length) say('unsure', 'I can see a serial number. Cover it?');
      else if (failed.length === d.photos.length) say('sorry', 'My eyes are closed today. Yours work fine.');
      else if (!ai) say('unsure', 'No marks spotted. Check the edges yourself.');
      else say('found', `${ai} possible ${ai === 1 ? 'mark' : 'marks'}. You decide.`);
      d.looked = true; keep(false); ui.step(2, reach());
    };
    const run = async () => {
      busy = true;
      set(panel, html`<ul class="looking">${d.photos.map((p) => html`<li data-p="${p.id}"><span></span>${p.angle}</li>`)}</ul>`); set(acts, '');
      say('looking', 'Looking. Hold still.');
      ui.step(2, 2);
      for (const p of d.photos) {
        if (gone) break;
        const row = $(`[data-p="${p.id}"]`, panel);
        if (p.looked) { row.className = 'done'; continue; }
        row.className = 'now'; open(p);
        await new Promise((r) => requestAnimationFrame(r));
        stop = still() ? null : current.scan();
        const [res] = await Promise.all([askAi(p.blob, d.item.kind).catch((e) => ({ error: e.code ?? 'server' })), new Promise((r) => setTimeout(r, still() ? 0 : 1600))]);
        if (gone) break;
        stop?.(); stop = null;
        if (res.error) { p.failed = res.error; row.className = 'fail'; if (res.error === 'off') { d.photos.forEach((x) => { x.failed = 'off'; }); break; } mark(); continue; }
        Object.assign(p, { looked: true, failed: null, scale: res.scale, serials: res.serials, lookOf: res.photo, aiSoft: res.soft });
        d.marks = d.marks.filter((m) => m.photo !== p.id || m.by !== 'ai').concat(res.marks.map((m) => ({ id: drafts.uid(), photo: p.id, by: 'ai', state: 'ask', x: m.x, y: m.y, type: m.type, size: m.size, where: m.where, text: m.text, mm: m.mm, maybe: !m.sure, note: '', ai: { x: m.x, y: m.y } })));
        keep(); row.className = 'done';
        current.pins(pinsOf(p));
        if (!still() && res.marks.length) { say('found', `${res.marks.length} on the ${p.angle.toLowerCase()}.`); await current.land(); say('looking', 'Looking. Hold still.'); }
        mark();
      }
      busy = false;
      if (!gone) summary();
    };
    left.onclick = (e) => { const t = e.target.closest('.thumb'); if (t && !busy) open(d.photos.find((p) => p.id === t.dataset.id)); };
    panel.onclick = async (e) => {
      if (e.target.closest('[data-retry]')) return run();
      const box = e.target.closest('[data-code]'); if (!box) return;
      const p = d.photos.find((x) => x.id === box.dataset.code);
      if (e.target.closest('[data-blur]')) { p.blob = await hide(p.blob, p.serials); p.blurred = true; p.cid = null; toast('Covered. The original stays on this device only.'); }
      else if (e.target.closest('[data-leave]')) p.codesOk = true;
      else return;
      keep(); open(p); $(`.thumb[data-id="${p.id}"] img`, left).src = url(p); summary();
    };
    acts.onclick = (e) => { if (e.target.closest('[data-next]')) go(3); };
    if (d.photos.some((p) => !p.looked) && !d.looked) run(); else requestAnimationFrame(summary);
    return () => { gone = true; busy = false; stop?.(); current?.kill(); left.onclick = panel.onclick = acts.onclick = null; };
  }

  // ---- 4 · confirm
  function confirmStep() {
    let photo = d.photos.find((p) => pinsOf(p).some((m) => m.state === 'ask')) ?? d.photos[0], active = null, editing = null, current;
    set(left, html`<div class="look-slot"></div><div class="under"><div class="strip">${d.photos.map((p) => html`<button class="thumb" data-id="${p.id}" aria-label="${p.angle}"><img src="${url(p)}" alt=""><i></i></button>`)}</div><label class="tick"><input type="checkbox" data-scale> A ruler or coin is in this photo</label></div>`);
    set(panel, html`<div class="pins-head"><b></b><button class="link" data-new>Add a pin</button></div><ol class="pins"></ol>`);
    const list = $('.pins', panel);
    const open = (p) => {
      photo = p; editing = null; current?.kill();
      current = stage({ ...p, url: url(p) }, { marks: pinsOf(p), number, onPin: (id) => choose(id, true), onAdd: (x, y) => { if (editing) move(editing, x, y); else add(x, y); } });
      $('.look-slot', left).replaceChildren(current);
      $('[data-scale]', left).checked = Boolean(p.scale);
      $$('.pin', current).forEach(bindKeys);
      paint();
    };
    const bindKeys = (b) => b.addEventListener('keydown', (e) => {
      const m = d.marks.find((x) => x.id === b.dataset.id), k = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
      if (k) { e.preventDefault(); move(m, Math.min(100, Math.max(0, m.x + k[0])), Math.min(100, Math.max(0, m.y + k[1]))); $(`.pin[data-id="${m.id}"]`, current).focus(); }
      else if (e.key === 'y') decide(m, 'yes'); else if (e.key === 'n') decide(m, 'no'); else if (e.key === 'f') edit(m);
    });
    const repin = () => { current.pins(pinsOf(photo)); $$('.pin', current).forEach(bindKeys); current.focusPin(active); };
    const move = (m, x, y) => { Object.assign(m, { x, y }); if (m.by === 'ai') m.edited = true; keep(); repin(); };
    const add = (x, y) => {
      if (d.marks.length >= 200) return;
      const m = { id: drafts.uid(), photo: photo.id, by: 'owner', state: 'yes', x, y, type: 'scratch', size: 'small', where: '', text: '', mm: null, note: '', fresh: true };
      d.marks.push(m); keep(); edit(m);
      if (!still()) gsap.from($(`.pin[data-id="${m.id}"]`, current), { y: -40, scale: 0.4, duration: 0.45, ease: 'bounce.out' });
    };
    const choose = (id, scroll) => { active = id; current.focusPin(id); $$('li', list).forEach((l) => l.classList.toggle('on', l.dataset.id === id)); if (scroll) $(`li[data-id="${id}"]`, list)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: still() ? 'auto' : 'smooth' }); };
    const edit = (m) => { editing = m; active = m.id; paint(); repin(); $('li.edit [aria-checked=true]', list)?.focus({ preventScroll: true }); choose(m.id, true); };
    const decide = (m, state) => {
      m.state = state; editing = null; delete m.fresh; keep();
      const here = pinsOf(photo).find((x) => x.state === 'ask');
      if (here) active = here.id;
      else { const p = d.photos.find((x) => pinsOf(x).some((q) => q.state === 'ask')); if (p) { open(p); active = pinsOf(p).find((q) => q.state === 'ask').id; } }
      paint(); repin(); if (active) choose(active, true);
    };
    const chips = (name, map, value) => html`<div class="chips" role="radiogroup" aria-label="${name}">${Object.entries(map).map(([k, v]) => html`<button role="radio" aria-checked="${k === value}" data-set="${name}" data-v="${k}">${v.name ?? v}</button>`)}</div>`;
    const row = (m) => {
      const n = number(m);
      if (editing === m) return html`<li class="edit" data-id="${m.id}"><div class="edit-in"><p class="mono dim">Pin ${n}. Tap the photo to move it.</p>${chips('type', TYPES, m.type)}${chips('size', SIZES, m.size)}<p class="fine">${SIZES[m.size]}: ${SIZE_HELP[m.size]}</p>
        <label class="field small"><span>Where</span><input data-f="where" maxlength="40" value="${m.where}" placeholder="left edge"></label><label class="field small"><span>What you see</span><input data-f="text" maxlength="140" value="${m.text}" placeholder="A thin line on the bezel."></label>
        ${photo.scale ? html`<label class="field small"><span>Millimetres <i>optional</i></span><input data-f="mm" inputmode="decimal" maxlength="5" value="${m.mm ?? ''}" placeholder="3.2"></label>` : ''}
        <label class="field small"><span>Your note <i class="left">${NOTE_MAX - count(m.note)} left</i></span><input data-f="note" value="${m.note}" placeholder="From a door frame, 2019"></label>
        <div class="row"><button class="btn small plain" data-do="yes">Save pin</button>${m.by === 'owner' ? html`<button class="link" data-do="drop">Remove</button>` : html`<button class="link" data-do="cancel">Cancel</button>`}</div></div></li>`;
      return html`<li class="${m.state} ${active === m.id ? 'on' : ''}" data-id="${m.id}"><button class="who" data-do="see"><i class="num ${m.state === 'ask' ? 'todo' : m.state}">${n}</i><span><b>${TYPES[m.type].name}${m.maybe && m.state === 'ask' ? html` <em>maybe</em>` : ''}</b><span class="mono dim">${sizeOf(m)}${m.where ? ` · ${m.where}` : ''}</span></span></button>
        <p>${m.text}</p>${m.note ? html`<p class="hand">${m.note}</p>` : ''}
        ${m.state === 'ask' ? html`<div class="row"><button class="btn small plain" data-do="yes">Yes, that’s there</button><button class="btn small ghost" data-do="fix">Fix it</button><button class="link" data-do="no">Not a mark</button></div>`
          : html`<div class="row"><span class="mono dim">${m.state === 'no' ? 'AI saw a possible mark here, owner says no' : foundBy(m)}</span><button class="link" data-do="fix">Change</button></div>`}</li>`;
    };
    const paint = () => {
      const here = pinsOf(photo), ask = d.marks.filter((m) => m.state === 'ask').length, yes = d.marks.filter((m) => m.state === 'yes').length;
      $('.pins-head b', panel).textContent = photo.angle;
      set(list, here.length ? html`${here.map(row)}` : html`<li class="none"><p>No pins on this photo. Check the edges yourself, and tap the photo to add one.</p></li>`);
      $$('.thumb', left).forEach((t) => { const p = d.photos.find((x) => x.id === t.dataset.id), open = pinsOf(p).filter((m) => m.state === 'ask').length; t.className = `thumb ${p === photo ? 'on' : ''} ${open ? 'open' : 'done'}`; $('i', t).textContent = open || pinsOf(p).length; });
      actions(html`<button class="btn" data-next ${raw(ask || editing ? 'disabled' : '')}>Choose a grade ${disc}</button><p class="fine">${ask ? `${ask} ${ask === 1 ? 'pin needs' : 'pins need'} your answer. Nothing is published until you’ve seen each one.` : `${yes} ${yes === 1 ? 'mark' : 'marks'} will be in the report.`}</p>`);
      if (editing) say('looking', 'Tell me what you see.'); else if (ask) say('unsure', 'Is that really there?'); else say(yes ? 'done' : 'idle', yes ? 'All checked. Honest work.' : 'Spotless? Look once more at the edges.');
      ui.step(3, reach());
    };
    list.oninput = (e) => {
      const f = e.target.dataset.f; if (!f || !editing) return;
      if (f === 'note') { const c = [...e.target.value]; if (c.length > NOTE_MAX) e.target.value = c.slice(0, NOTE_MAX).join(''); $('.left', list).textContent = `${NOTE_MAX - count(e.target.value)} left`; }
      editing[f] = f === 'mm' ? (parseFloat(e.target.value.replace(',', '.')) > 0 ? Math.round(parseFloat(e.target.value.replace(',', '.')) * 10) / 10 : null) : e.target.value;
      if (f !== 'note' && editing.by === 'ai') editing.edited = true;
      keep();
    };
    panel.onclick = (e) => {
      if (e.target.closest('[data-new]')) return add(50, 50);
      const li = e.target.closest('li[data-id]'); if (!li) return;
      const m = d.marks.find((x) => x.id === li.dataset.id), s = e.target.closest('[data-set]'), a = e.target.closest('[data-do]')?.dataset.do;
      if (s) { m[s.dataset.set] = s.dataset.v; if (m.by === 'ai') m.edited = true; keep(); paint(); $(`[data-set="${s.dataset.set}"][data-v="${s.dataset.v}"]`, list).focus({ preventScroll: true }); return; }
      if (a === 'see') choose(m.id); else if (a === 'fix') edit(m); else if (a === 'yes' || a === 'no') decide(m, a);
      else if (a === 'cancel') { editing = null; paint(); repin(); } else if (a === 'drop') { d.marks = d.marks.filter((x) => x !== m); editing = active = null; keep(); paint(); repin(); }
    };
    on(list, 'pointerover', 'li[data-id]', (l) => { if (!editing) current.focusPin(l.dataset.id); });
    const hover = (e) => { const p = e.target.closest?.('.pin'); $$('li', list).forEach((l) => l.classList.toggle('hov', l.dataset.id === p?.dataset.id)); };
    left.addEventListener('pointerover', hover);
    left.onclick = (e) => { const t = e.target.closest('.thumb'); if (t) open(d.photos.find((p) => p.id === t.dataset.id)); };
    left.onchange = (e) => { if (e.target.matches('[data-scale]')) { photo.scale = e.target.checked; if (!photo.scale) pinsOf(photo).forEach((m) => { m.mm = null; }); keep(); paint(); } };
    acts.onclick = (e) => { if (e.target.closest('[data-next]')) go(4); };
    active = pinsOf(photo).find((m) => m.state === 'ask')?.id ?? null;
    open(photo);
    return () => { current?.kill(); left.removeEventListener('pointerover', hover); left.onclick = left.onchange = panel.onclick = list.oninput = acts.onclick = null; };
  }

  // ---- 5 · grade and publish
  function gradeStep() {
    const yes = d.marks.filter((m) => m.state === 'yes'), no = d.marks.filter((m) => m.state === 'no' && m.by === 'ai').length, big = yes.filter((m) => m.size === 'large').length;
    set(left, html`<h1>How would you <em>describe it?</em></h1><div class="grades" role="radiogroup" aria-label="Grade">${GRADES.map((g, i) => html`<button class="grade" role="radio" aria-checked="${d.grade === i}" data-g="${i}"><i></i><b>${g.name}</b><span>${g.say}</span></button>`)}</div>`);
    const paint = () => {
      const doubt = d.grade === null ? '' : d.grade === 0 && yes.length ? `You confirmed ${yes.length} ${yes.length === 1 ? 'mark' : 'marks'}. “Like new” may surprise a buyer.` : d.grade === 1 && (big || yes.some((m) => m.size === 'medium')) ? '“Very good” is for small marks only. You confirmed bigger ones.' : d.grade < 3 && yes.some((m) => m.type === 'missing') ? 'A part is missing. Buyers usually expect “Worn” or “For parts”.' : '';
      set(panel, html`<dl class="facts"><div><dt>Item</dt><dd>${d.item.name}</dd></div><div><dt>Photos</dt><dd>${d.photos.length}</dd></div><div><dt>Marks</dt><dd>${yes.length}</dd></div>${no ? html`<div><dt>AI hints you declined, still listed</dt><dd>${no}</dd></div>` : ''}</dl>${doubt ? html`<div class="alert"><p>${doubt}</p></div>` : ''}<ol class="stages" hidden><li>Photos</li><li>Report file</li>${d.item.id ? '' : html`<li>Add the item</li>`}<li>Publish</li></ol>`);
      actions(html`<button class="btn" data-pub ${raw(d.grade === null ? 'disabled' : '')}>Publish report ${disc}</button><p class="fine">${d.item.id ? 'One transaction.' : 'Two transactions: one adds the item, one publishes.'} Photos and pins become public, and a report can’t be edited afterwards.</p>`);
      if (d.grade === null) say('idle', 'You choose. The pins back it up.'); else say(doubt ? 'unsure' : 'found', doubt ? 'Are you sure about that?' : `“${GRADES[d.grade].name}”. Fair enough.`);
    };
    left.onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b || busy) return; d.grade = +b.dataset.g; keep(); $$('.grade', left).forEach((g) => g.setAttribute('aria-checked', g === b)); paint(); };
    left.onkeydown = (e) => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); const g = $$('.grade', left), n = (g.indexOf(document.activeElement) + k + g.length) % g.length; g[n].focus(); g[n].click(); } };
    acts.onclick = async (e) => {
      const b = e.target.closest('[data-pub]'); if (!b) return;
      if (!chain.live) return toast('The contract isn’t live yet. Your draft stays in this browser.', { bad: true });
      const rows = $$('.stages li', panel); $('.stages', panel).hidden = false;
      let at = -1; const stage = () => { rows.forEach((r, i) => { r.className = i <= at ? 'done' : i === at + 1 ? 'now' : ''; }); };
      const next = () => { at++; stage(); };
      stage(); say('looking', 'Filing it carefully.');
      const id = await tx(b, async (sent) => {
        const text = (t) => { b.firstChild.textContent = `${t} `; };
        try {
          if (!chain.wallet.address || !chain.wallet.right) { await (chain.wallet.address ? chain.switchChain() : chain.connect()); }
          text('Uploading photos…');
          for (const p of d.photos) if (!p.cid) { const cid = await upload(p.blob, 'image/jpeg'); if (cid !== await cidOf(await p.blob.arrayBuffer())) throw new chain.ChainError('upload', 'A photo changed on its way to storage. Try again.'); p.cid = cid; drafts.save(d); }
          next();
          if (!d.cid) { d.json = JSON.stringify(toReport(d, Math.floor(Date.now() / 1000))); const bytes = new TextEncoder().encode(d.json); const cid = await upload(d.json, 'application/json'); if (cid !== await cidOf(bytes)) throw new chain.ChainError('upload', 'The report changed on its way to storage. Try again.'); d.cid = cid; d.hash = chain.keccak256(bytes); drafts.save(d); }
          next();
        } catch (err) { if (err.name === 'WorkerError' || err.code === 'offline' || err.status) throw new chain.ChainError('upload', err.code === 'off' ? 'Photo storage isn’t connected in this build, so nothing can be published yet.' : err.code === 'slow_down' ? 'Too many uploads at once. Wait a minute and try again.' : 'The photos couldn’t be uploaded. Check your connection and try again.'); throw err; }
        if (!d.item.id) { text(TX.wait); d.item.id = await chain.addItem(d.item.kind, d.item.name, +d.item.year || 0, sent); keep(false); next(); }
        text(TX.wait);
        return chain.publish(d.item.id, d.grade, yes.length, d.cid, d.hash, sent);
      });
      if (id) { next(); d.published = id; keep(false); go(5); } else rows[at + 1]?.classList.replace('now', 'fail');
    };
    paint();
    return () => { left.onclick = left.onkeydown = acts.onclick = null; };
  }

  // ---- 6 · hand it to someone
  function handStep() {
    $('.reset', root)?.remove();
    const link = fullUrl(`/r/${d.published}`), qr = qrcode(0, 'M');
    qr.addData(link); qr.make();
    say('done', 'It’s on the chain. Now hand it to someone.');
    set(left, html`<h1>Report ${d.published} <em>is public.</em></h1><p class="lead">Ask a buyer, a friend or a shop to open it with the item in front of them. If it matches, they sign with their own wallet.</p><div class="handover"><div class="qr">${raw(qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true }))}</div><div><p class="mono dim">${day(Date.now() / 1000)}</p><h3>${d.item.name}</h3><p>${GRADES[d.grade].name}, ${d.marks.filter((m) => m.state === 'yes').length} marks</p><p class="hand">scan me with the item next to you</p></div></div>`);
    actions(html`<a class="btn" data-go="/r/${d.published}" href="${href(`/r/${d.published}`)}">Open the report ${disc}</a><div class="row"><button class="btn ghost plain" data-copy>Copy link</button><button class="btn ghost plain" data-over>Start another</button></div>`);
    acts.onclick = async (e) => { if (e.target.closest('[data-copy]')) copy(link, 'Link copied'); if (e.target.closest('[data-over]')) { d = drafts.fresh(); await drafts.clear(); draw(); } };
    return () => { acts.onclick = null; };
  }

  // ---- start: pick up the draft unless the visitor chose a type on the site
  (async () => {
    const saved = await drafts.read(), want = query.get('kind');
    if (dead) return;
    const pick = /^[0-5]$/.test(want ?? '') ? +want : null;
    const started = saved && !saved.published && (saved.photos.length || saved.item.id);
    d = saved && !(saved.published && pick !== null) ? saved : drafts.fresh();
    if (pick !== null && !started) d = { ...drafts.fresh(pick), step: 0 };
    if (started && pick !== null && pick !== saved.item.kind) toast(`You have an unfinished report for “${saved.item.name}”. It’s still here.`);
    if (d.step > reach() || (d.step === 2 && !d.looked)) d.step = Math.min(d.step, reach());
    d.photos.forEach((p) => { p.failed = null; });
    draw();
    if (started) ui.offerReset(async () => { if (busy) return; d = drafts.fresh(); await drafts.clear(); draw(); });
  })();

  return () => { dead = true; view?.(); who.kill(); ui.kill(); urls.forEach((u) => URL.revokeObjectURL(u.url)); };
}

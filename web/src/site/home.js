import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { SplitText } from 'gsap/SplitText';
import { $, $$, html, make, on, raw, set, still, touch, clamp } from '../lib/dom.js';
import { asset, href } from '../lib/route.js';
import { Lens } from '../lib/lens.js';
import { compareSlider } from '../lib/compare.js';
import { disc, drawing, signPath } from '../lib/marks.js';
import { GRADES, KINDS, TYPES } from '../lib/words.js';
import { SAMPLE, sampleCompare } from './sample.js';
import { nav, rail } from './nav.js';
import { footer } from './footer.js';
import '../styles/home.css';
gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, SplitText);

const STEPS = [
  ['A photo.', 'Daylight, close up. Lay a ruler or a coin next to it and sizes come out in millimetres.'],
  ['Guides.', 'An outline shows where the item goes, so the next report can use the same angle.'],
  ['Pins.', 'AI looks for marks. You go through them: yes, fix it, or not a mark.'],
  ['Sizes.', 'Every pin gets a type, a size and one plain sentence.'],
  ['A grade.', 'Five steps, from like new to for parts. You choose, the pins back it up.'],
  ['A signature.', 'Publish to BOT Chain. Then hand it to someone who can say: I’ve seen it, this matches.'],
];
const FAQ = [
  ['Does it prove it’s genuine?', 'No. A report covers condition only: what is visible, where, and on which date. For authenticity, ask a specialist for that kind of item.'],
  ['Can I hide a scratch?', 'Not quietly. If AI points at a mark and you say it isn’t one, the report still lists it as “AI saw a possible mark here, owner says no”. What the AI said about each photo is also stored apart from your report, and the page compares the two.'],
  ['Is it valid for insurance?', 'Ask your insurer. A dated report with photos and a second signature can help, but each insurer has its own rules.'],
  ['What does it cost?', 'Just gas on BOT Chain: one small transaction to add an item, one to publish a report. Countersigning costs the signer gas too. Reading is free and needs no wallet.'],
  ['Who can see my photos?', 'Everyone with the link, once you publish. Location data is removed before upload. If a serial number is in the picture, Loupe offers to cover it first.'],
  ['Can I change a report later?', 'No, and neither can we. Make a new one. The old one stays next to it, so changes over time are easy to see.'],
];
const DIMS = { 1: [[640, 285], [540, 400]], 0: [[290, 520], [385, 432]], 3: [[570, 645], [650, 645]], 4: [[715, 745], [715, 835]] };

const TICKS = Array.from({ length: 71 }, (_, i) => `<path d="M${i * 10 + 10} 0v${i % 10 ? (i % 5 ? 12 : 19) : 28}"/>${i % 10 ? '' : `<text x="${i * 10 + 14}" y="42">${i / 10}</text>`}`).join('');
const rulerSvg = raw(`<svg class="steel-rule" viewBox="0 0 720 58" aria-hidden="true"><rect width="720" height="58" rx="3"/><g stroke="#121214" stroke-width="1">${TICKS}</g></svg>`);

const view = () => html`
${nav()}
<main id="main">
  <section class="hero" id="top" data-rail="Look">
    <div class="hero-watch" id="watch">
      <img src="${SAMPLE.now}" alt="A worn steel wristwatch with a black dial, photographed from above" width="1000" height="1000" fetchpriority="high" draggable="false">
      <div class="hero-pins"></div>
    </div>
    <div class="wrap hero-copy">
      <h1><span>Take a closer look.</span> <em>Before they do.</em></h1>
      <p class="lead">Loupe turns close-up photos into a dated condition report on BOT Chain, mark by mark.</p>
      <div class="row"><a class="btn" data-go="/app" href="${href('/app')}">Start a report ${disc}</a><a class="btn ghost" data-go="/r/sample" href="${href('/r/sample')}">Read a sample</a></div>
    </div>
    <p class="hand hero-hint"><svg viewBox="0 0 60 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M56 6C40 4 18 12 8 32M8 32l1-13M8 32l12-6"/></svg><span>${touch() ? 'drag me over the watch' : 'it’s your cursor. find seven marks'}</span></p>
    <div class="hero-found"><span class="chip"><i></i><span aria-live="polite"><b class="num">0</b>/7 marks found</span></span><button class="link mono" data-all>Show all</button></div>
  </section>

  <section class="story" id="how" data-rail="How it works">
    <div class="story-pin wrap">
      <div class="story-copy">
        <h2>From a photo <em>to a report.</em></h2>
        <ol>${STEPS.map(([t, p], i) => html`<li class="step"><span class="mono dim">Step ${i + 1} of 6</span><h3>${t}</h3><p>${p}</p></li>`)}</ol>
        <div class="story-bar"><div class="story-fill"></div><span class="mono"><b class="pct">0</b>%</span></div>
      </div>
      <div class="sheet" aria-hidden="true">
        <div class="sheet-photo"><img src="${SAMPLE.now}" alt="" loading="lazy">
          ${rulerSvg}
          <div class="g v" style="left:22%"></div><div class="g v" style="left:78%"></div><div class="g h" style="top:22.5%"></div><div class="g h" style="top:77.5%"></div>
          <svg class="sheet-lines" viewBox="0 0 1000 1000" fill="none" stroke="#ff3e3e"><circle class="ghost" cx="500" cy="500" r="279" stroke-width="2"/>
            ${raw(Object.values(DIMS).map(([[a, b], [c, d]]) => { const k = 11 / Math.hypot(c - a, d - b), nx = (d - b) * k, ny = (a - c) * k; return `<g class="dimline" stroke-width="3"><path d="M${a} ${b}L${c} ${d}"/><path d="M${a - nx} ${b - ny}L${a + nx} ${b + ny}M${c - nx} ${d - ny}L${c + nx} ${d + ny}"/></g>`; }).join(''))}</svg>
          ${SAMPLE.marks.map((m) => html`<span class="pin" style="--x:${m.x};--y:${m.y}">${m.n}</span>`)}
          ${Object.keys(DIMS).map((i) => { const m = SAMPLE.marks[i], [a, b] = DIMS[i]; return html`<span class="chip dimtag" style="left:${Math.max(a[0], b[0]) / 10 + 1.5}%;top:${(a[1] + b[1]) / 20}%">${m.mm} mm</span>`; })}
        </div>
        <div class="sheet-side">
          <div class="sheet-head"><b>Condition report</b><span class="mono dim">${SAMPLE.item.name}</span></div>
          <ol class="sheet-rows">${SAMPLE.marks.map((m) => html`<li><span class="blank"></span><span class="full"><i>${m.n}</i>${TYPES[m.type].name}<span class="mono">${m.mm} mm</span></span></li>`)}</ol>
          <div class="sheet-grade">${GRADES.map((g, i) => html`<span class="${i === 3 ? 'pick' : ''}">${g.name}</span>`)}</div>
          <div class="sheet-sign"><svg viewBox="0 0 320 64" fill="none" stroke="#121214" stroke-width="2.6" stroke-linecap="round"><path class="ink" d="${signPath}"/></svg><span class="mono">I’ve seen it, this matches.</span></div>
        </div>
      </div>
    </div>
  </section>

  <section class="names" id="marks" data-rail="Marks">
    <div class="wrap"><div class="head"><h2>Every mark <em>has a name.</em></h2><p class="lead">Seven types, so two people looking at the same watch use the same word.</p></div>
      <div class="fan" role="tablist" aria-label="Mark types">${Object.entries(TYPES).map(([k, t], i) => html`<button class="leaf" role="tab" aria-selected="${i === 0}" data-i="${i}" style="z-index:${i}">
        <img src="${asset(`img/mark-${k}.webp`)}" alt="" loading="lazy"><span class="leaf-shade"></span><span class="leaf-n mono">0${i + 1}</span><span class="leaf-side">${t.name}</span>
        <span class="leaf-copy"><b>${t.name}</b><span>${t.say}</span></span><span class="cross h"></span><span class="cross v"></span></button>`)}</div></div>
  </section>

  <section class="eyes wrap" id="eyes" data-rail="Two pairs of eyes">
    <div class="eyes-box">
      <div class="eyes-copy"><h2>Two pairs <em>of eyes.</em></h2><p>The owner publishes. Then a buyer, a friend or a shop opens the link with the item in front of them and signs with their own wallet.</p></div>
      <div class="eyes-stage" aria-hidden="true">
        <div class="orb owner"><img src="${asset('img/mark-wear.webp')}" alt="" loading="lazy"><span class="mono">owner</span></div>
        <div class="orb second"><span class="mono">countersigner</span></div>
        <div class="orb-hit"><span class="hand">seen it. matches.</span><svg viewBox="0 0 320 64" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="${signPath}"/></svg></div>
      </div>
      <dl class="eyes-lists">
        <div><dt>What a signature means</dt><dd>One wallet, other than the owner’s, says the item matches the report. You see the address and the time.</dd></div>
        <div><dt>What it doesn’t</dt><dd>It isn’t an appraisal, and a wallet isn’t a name. Ask who signed. A signature from someone you can call is worth more.</dd></div>
        <div><dt>If something differs</dt><dd>Their note goes next to the grade. The owner can’t remove it.</dd></div>
      </dl>
    </div>
  </section>

  <section class="then wrap" id="reports" data-rail="Then and now">
    <div class="then-copy"><h2>Then <em>and now.</em></h2><p class="lead">Same angle, two dates. Old marks are outlined, new ones are red.</p>
      <p class="hand then-note">five new marks since the last look</p>
      <div class="then-links"><a class="btn ghost" data-go="/c/sample" href="${href('/c/sample')}" id="cmp-link">Open the comparison</a></div>
      <div class="latest" hidden><h3>Latest reports</h3><ul></ul></div></div>
    <div class="then-slider"></div>
  </section>

  <section class="faq wrap" id="faq" data-rail="FAQ">
    <h2>Fair <em>questions.</em></h2>
    <div>${FAQ.map(([q, a], i) => html`<details ${i === 0 ? 'open' : ''}><summary><h3>${q}</h3><span class="plus"></span></summary><p>${a}</p></details>`)}</div>
  </section>

  <section class="start wrap" id="start" data-rail="Your turn">
    <div class="head"><h2>Your turn. <em>Bring good light.</em></h2><p class="lead">Pick what’s on your table. You get a shot list for it.</p></div>
    <div class="kinds">${KINDS.map((k, i) => html`<a class="kind" data-go="/app?kind=${i}" href="${href(`/app?kind=${i}`)}">${drawing(k.art)}<span class="kind-name">${k.name}</span><span class="mono dim">${k.shots.length} photos</span><span class="cross h"></span><span class="cross v"></span></a>`)}</div>
  </section>
</main>
${footer.view()}`;

export function home(root, { entered }) {
  set(root, view());
  const ctx = gsap.context(() => {}, root), off = [];
  const calm = still();
  off.push(rail(root), footer.start(root));
  hero(root, ctx, off, calm, entered);
  crosshairs(root);
  fan(root, calm);
  then(root);
  if (!calm) ctx.add(() => {
    story(root);
    eyes(root);
    titles(root);
    $$('.kind .art', root).forEach((svg, i) => gsap.from(svg.querySelectorAll('path,circle,rect'), { drawSVG: 0, duration: 1.4, stagger: 0.08, delay: i * 0.08, ease: 'power2.inOut', scrollTrigger: { trigger: '.kinds', start: 'top 82%' } }));
  });
  else root.classList.add('calm');
  on(root, 'pointerenter', '.kind', (el) => { if (!calm) gsap.fromTo(el.querySelectorAll('.art *'), { drawSVG: 0 }, { drawSVG: '100%', duration: 0.9, stagger: 0.05, ease: 'power2.inOut', overwrite: true }); }, true);
  return () => { off.forEach((f) => f?.()); ctx.revert(); };
}

function titles(root) {
  $$('.head h2, .story-copy h2, .eyes h2, .then h2, .faq h2', root).forEach((h) => {
    SplitText.create(h, { type: 'lines', mask: 'lines', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { yPercent: 105, duration: 1.1, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } }) });
  });
}

// ---- hero: the visitor's cursor is the loupe
function hero(root, ctx, off, calm, entered) {
  const box = $('.hero', root), watch = $('#watch', root), layer = $('.hero-pins', root), num = $('.num', box), hint = $('.hero-hint', box);
  const found = new Set();
  const tag = (m) => `${TYPES[m.type].name} · ${m.where}`;
  const drop = (i) => {
    if (found.has(i)) return;
    found.add(i);
    const m = SAMPLE.marks[i], left = m.x > 64;
    const pin = make(html`<button class="pin hp ${left ? 'left' : ''}" style="--x:${m.x};--y:${m.y}" aria-label="Mark ${m.n}: ${tag(m)}. ${m.text}">${m.n}<span class="chip">${tag(m)}</span></button>`);
    layer.append(pin);
    num.textContent = found.size;
    if (!calm) {
      gsap.from(pin, { y: -56, scale: 0.3, opacity: 0, duration: 0.55, ease: 'bounce.out' });
      gsap.fromTo(num, { yPercent: -90, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'back.out(2)' });
    }
    pin.classList.add('talk');
    setTimeout(() => pin.classList.remove('talk'), 2600);
    if (found.size === SAMPLE.marks.length) { hint.classList.add('end'); $('span', hint).textContent = 'that’s all seven. would the ad have said so?'; $('[data-all]', box).hidden = true; }
  };
  $('[data-all]', box).onclick = () => SAMPLE.marks.forEach((_, i) => setTimeout(() => drop(i), calm ? 0 : i * 140));
  if (calm) { SAMPLE.marks.forEach((_, i) => drop(i)); entered.then(() => box.classList.add('ready')); return; }

  const img = new Image(); img.src = SAMPLE.now; img.alt = '';
  const small = innerWidth < 760;
  const lens = new Lens(watch, img, { r: small ? 62 : clamp(innerWidth * 0.075, 84, 124), zoom: 2.3 });
  const spot = (x, y) => [watch.clientWidth * x, watch.clientHeight * y];
  lens.at(...spot(0.5, 0.5));
  let held = false, dwell = -1, since = 0, tour;
  lens.onMove = (x, y) => {
    if (!held) return;
    const px = (x / lens.w) * 100, py = (y / lens.h) * 100, reach = (lens.r / lens.w) * 100 * 0.42;
    const i = SAMPLE.marks.findIndex((m, k) => !found.has(k) && Math.hypot(m.x - px, m.y - py) < reach);
    if (i !== dwell) { dwell = i; since = performance.now(); }
  };
  const tick = () => { if (dwell >= 0 && performance.now() - since > 220) { drop(dwell); dwell = -1; } };
  gsap.ticker.add(tick);
  off.push(() => { gsap.ticker.remove(tick); tour?.kill(); lens.kill(); });

  entered.then(() => {
    box.classList.add('ready');
    ctx.add(() => {
      const h = SplitText.create($('h1', box), { type: 'lines', mask: 'lines' });
      gsap.from(h.lines, { yPercent: 110, duration: 1.2, stagger: 0.1, ease: 'expo.out' });
      gsap.from([$('.hero .lead', root), $('.hero .row', root), $('.hero-found', root)], { y: 24, opacity: 0, duration: 1, stagger: 0.08, delay: 0.25, ease: 'expo.out' });
      gsap.from(hint, { opacity: 0, rotate: -8, duration: 0.8, delay: 1.1 });
      gsap.to('.hero-watch', { yPercent: -7, ease: 'none', scrollTrigger: { trigger: box, start: 'top top', end: 'bottom top', scrub: true } });
    });
    // Until someone takes the loupe it drifts over the dial, never close enough to give a mark away.
    const [a, b] = [spot(small ? 0.6 : 0.58, 0.46), spot(0.47, 0.53)];
    tour = gsap.timeline({ repeat: -1, yoyo: true, onUpdate: () => lens.draw() }).to(lens, { x: a[0], y: a[1], duration: 1.4, ease: 'expo.out' }).to(lens, { x: b[0], y: b[1], duration: 4, ease: 'sine.inOut' });
  });

  const take = (e) => {
    const r = watch.getBoundingClientRect(), z = r.width / watch.clientWidth;
    if (!held) { held = true; tour?.kill(); box.classList.add('held'); }
    lens.to((e.clientX - r.left) / z, (e.clientY - r.top) / z - (e.pointerType === 'touch' ? 46 : 0), e.pointerType === 'touch' ? 0.18 : 0.42);
  };
  box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') take(e); });
  // Touch: the watch itself takes the drag, the rest of the page still scrolls.
  watch.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { watch.setPointerCapture(e.pointerId); take(e); } });
  watch.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') take(e); });
}

// ---- photo to report, in six steps
function story(root) {
  const s = $('.story', root), q = gsap.utils.selector(s), steps = q('.step'), pct = q('.pct')[0];
  const mm = gsap.matchMedia();
  mm.add('(min-height: 560px)', () => {
    s.classList.add('live');
    const tl = gsap.timeline({
      defaults: { ease: 'power2.out', duration: 0.5 },
      scrollTrigger: { trigger: s, start: 'top top', end: () => `+=${innerHeight * 4.6}`, pin: '.story-pin', scrub: 0.6, invalidateOnRefresh: true, onUpdate: (t) => { pct.textContent = Math.round(t.progress * 100); } },
    });
    gsap.set(steps.slice(1), { opacity: 0, y: 34 });
    const next = (i) => tl.to(steps[i - 1], { opacity: 0, y: -34, duration: 0.3, ease: 'power2.in' }, i).to(steps[i], { opacity: 1, y: 0, duration: 0.4 }, i + 0.25);
    tl.to(q('.story-fill'), { scaleX: 1, duration: 6.4, ease: 'none' }, 0);
    tl.from(q('.sheet-photo img'), { scale: 1.16, duration: 1, ease: 'power1.out' }, 0).from(q('.steel-rule'), { yPercent: 160, duration: 0.5 }, 0.35);
    next(1); tl.from(q('.g.v'), { scaleY: 0, stagger: 0.08 }, 1.1).from(q('.g.h'), { scaleX: 0, stagger: 0.08 }, 1.2).from(q('.ghost'), { drawSVG: '50% 50%', duration: 0.7 }, 1.25);
    next(2); tl.from(q('.sheet-photo .pin'), { y: -70, opacity: 0, scale: 0.4, stagger: 0.07, duration: 0.3, ease: 'back.out(1.8)' }, 2.1).to(q('.g, .ghost'), { opacity: 0, duration: 0.3 }, 2.1);
    next(3); tl.from(q('.dimline path'), { drawSVG: '50% 50%', stagger: 0.04, duration: 0.4 }, 3.1).from(q('.dimtag'), { opacity: 0, scale: 0.6, stagger: 0.07, duration: 0.25 }, 3.25)
      .to(q('.blank'), { opacity: 0, stagger: 0.06, duration: 0.2 }, 3.2).from(q('.full'), { opacity: 0, x: -14, stagger: 0.06, duration: 0.3 }, 3.2);
    next(4); tl.from(q('.sheet-grade'), { opacity: 0, y: 16, duration: 0.3 }, 4.1).fromTo(q('.sheet-grade .pick'), { '--on': 0 }, { '--on': 1, duration: 0.25 }, 4.5);
    next(5); tl.from(q('.sheet-sign'), { opacity: 0, duration: 0.2 }, 5.1).from(q('.ink'), { drawSVG: 0, duration: 0.8, ease: 'none' }, 5.2).from(q('.sheet-sign .mono'), { opacity: 0, duration: 0.2 }, 5.9);
    return () => s.classList.remove('live');
  });
}

// ---- seven leaves: each is full width inside, stacked, and only slides
function fan(root, calm) {
  const box = $('.fan', root), leaves = $$('.leaf', box);
  let active = 0;
  const lay = (jump) => {
    if (innerWidth < 860) { gsap.set(leaves, { clearProps: 'transform' }); box.style.removeProperty('--open'); return; }
    const w = box.clientWidth, strip = clamp(w * 0.082, 64, 104), open = w - strip * (leaves.length - 1);
    box.style.setProperty('--open', `${open}px`); box.style.setProperty('--strip', `${strip}px`);
    leaves.forEach((l, i) => { l.setAttribute('aria-selected', i === active); l.tabIndex = i === active ? 0 : -1; gsap.to(l, { x: i <= active ? i * strip : (i - 1) * strip + open, duration: jump || calm ? 0 : 0.85, ease: 'expo.out', overwrite: true }); });
  };
  const pick = (i, focus) => { if (i === active) return; active = i; lay(); if (focus) leaves[i].focus({ preventScroll: true }); };
  on(box, 'click', '.leaf', (l) => pick(+l.dataset.i));
  let soon;
  leaves.forEach((l, i) => { l.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && innerWidth >= 860) { clearTimeout(soon); soon = setTimeout(() => pick(i), 90); } }); });
  box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((active + d + leaves.length) % leaves.length, true); } });
  new ResizeObserver(() => lay(true)).observe(box);
  lay(true);
}

function eyes(root) {
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: $('.eyes-box', root), start: 'top 62%', end: 'top -8%', scrub: 0.8 } });
  tl.fromTo('.orb.owner', { xPercent: -34 }, { xPercent: 0, duration: 1 }, 0).fromTo('.orb.second', { xPercent: 62, yPercent: -26 }, { xPercent: 0, yPercent: 0, duration: 1 }, 0)
    .from('.orb-hit .hand', { opacity: 0, y: 14, duration: 0.25 }, 0.8).from('.orb-hit path', { drawSVG: 0, duration: 0.5 }, 0.85);
}

/** Red guides that follow the pointer across a card. */
function crosshairs(root) {
  if (touch()) return;
  $$('.leaf, .kind', root).forEach((c) => {
    const [h, v] = [$('.cross.h', c), $('.cross.v', c)];
    c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); h.style.transform = `translateY(${e.clientY - r.top}px)`; v.style.transform = `translateX(${e.clientX - r.left}px)`; });
  });
}

// ---- then and now: a real item when the contract has one with two reports, otherwise the sample
function then(root) {
  const slot = $('.then-slider', root);
  const slider = compareSlider({ ...sampleCompare(), start: still() ? 50 : 88 });
  slot.replaceChildren(slider);
  if (!still()) ScrollTrigger.create({ trigger: slot, start: 'top 65%', once: true, onEnter: () => { const o = { v: 88 }; gsap.to(o, { v: 42, duration: 2, ease: 'power3.inOut', onUpdate: () => slider.move(o.v) }); } });
  // The chain code is a separate download, so ask for it only when this section is close.
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const { latest, realCompare } = await import('./fromchain.js');
      latest($('.latest', root));
      const real = await realCompare();
      if (real) { slot.replaceChildren(real.slider); real.slider.move(45); const a = $('#cmp-link', root); a.dataset.go = `/c/${real.item.id}`; a.href = href(a.dataset.go); $('.then-note', root).textContent = real.note; }
    } catch (err) { console.warn('then and now', err.message); }
  }, { rootMargin: '600px' });
  io.observe(slot);
}

import { comparable, getItem, getReport, live, reportsOf, totals } from '../chain/index.js';
import { compareSlider } from '../lib/compare.js';
import { load } from '../lib/load.js';
import { diff, fileUrl } from '../lib/report.js';
import { html, set } from '../lib/dom.js';
import { href } from '../lib/route.js';
import { day, GRADES } from '../lib/words.js';

export async function latest(box) {
  if (!live) return;
  const { reports } = await totals();
  if (!reports) return;
  const rows = await Promise.all(Array.from({ length: Math.min(4, reports) }, async (_, i) => { const r = await getReport(reports - i); return { r, item: await getItem(r.item) }; }));
  set(box.querySelector('ul'), html`${rows.map(({ r, item }) => html`<li><a data-go="/r/${r.id}" href="${href(`/r/${r.id}`)}"><b>${item.name}</b><span>${GRADES[r.grade].name}</span><span class="mono dim">${r.marks} ${r.marks === 1 ? 'mark' : 'marks'} · ${day(r.at)}</span></a></li>`)}`);
  box.hidden = false;
}

export async function realCompare() {
  if (!live) return null;
  const id = await comparable();
  if (!id) return null;
  const ids = (await reportsOf(id)).slice(-2);
  const [item, a, b] = await Promise.all([getItem(id), ...ids.map(load)]);
  if (!a.report || !b.report) return null;
  const pair = b.report.photos.map((p, i) => [a.report.photos.findIndex((q) => q.angle === p.angle), i]).find(([i]) => i >= 0);
  if (!pair) return null;
  const of = (r, i) => r.marks.filter((m) => m.photo === i);
  const marks = diff(of(a.report, pair[0]), of(b.report, pair[1])), p = b.report.photos[pair[1]], fresh = marks.filter((m) => m.fresh).length;
  return {
    item, note: `${item.name}: ${fresh ? `${fresh} new ${fresh === 1 ? 'mark' : 'marks'}` : 'nothing new'} on this side`,
    slider: compareSlider({ ratio: p.w / p.h, a: { src: fileUrl(a.report.photos[pair[0]].cid), label: day(a.chain.at), marks: of(a.report, pair[0]) }, b: { src: fileUrl(p.cid), label: day(b.chain.at), marks } }),
  };
}

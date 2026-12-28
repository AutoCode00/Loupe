// The report on paper. Built off-screen with plain styles, because html2canvas knows only simple CSS.
import qrcode from 'qrcode-generator';
import { html, make, raw } from '../lib/dom.js';
import { TYPES, foundBy, minute, sizeOf } from '../lib/words.js';
import { CHAIN, CONTRACT } from '../config.js';

const MONO = "font:10px 'IBM Plex Mono',monospace;color:#4a4a50";
/** Draws the pins into the photo, so nothing can slip out of place on paper. */
async function pinned(src, marks) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src; await img.decode();
  const w = Math.min(1100, img.naturalWidth), h = Math.round((w * img.naturalHeight) / img.naturalWidth), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
  const r = w * 0.021; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${r * 1.1}px "IBM Plex Mono"`;
  for (const m of marks) { const x = (m.x / 100) * w, y = (m.y / 100) * h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#c81e1e'; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fillText(m.n, x, y + r * 0.05); }
  return { url: c.toDataURL('image/jpeg', 0.86), ratio: w / h };
}

export async function savePdf({ report, item, grade, at, signs, src, link, id, sample }) {
  const pics = await Promise.all(report.photos.map((p, i) => pinned(src(p), report.marks.filter((m) => m.photo === i))));
  const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
  const el = make(html`<div style="width:720px;padding:4px;background:#fff;color:#121214;font:13px/1.5 'Space Grotesk Variable',Arial,sans-serif">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #121214;padding-bottom:14px"><div><div style="${MONO}">Loupe · ${sample ? 'sample report, not on the chain' : `report ${id}`} · ${minute(at)}</div><div style="font:500 32px/1.1 'Bricolage Grotesque Variable',Arial,sans-serif;margin:10px 0 6px;max-width:540px">${item.name}</div><div>${item.year || 'Year unknown'}</div></div><div style="width:92px">${raw(qr.createSvgTag({ cellSize: 3, margin: 0 }).replace(/width="\d+px" height="\d+px"/, 'width="92" height="92"'))}</div></div>
    <div style="padding:14px 0"><b style="font-size:20px">${grade.name}</b> &nbsp; ${grade.say}</div>
    ${signs.filter((s) => !s.matches).map((s) => html`<div style="border:2px solid #c81e1e;border-radius:8px;padding:8px 12px;margin-bottom:10px"><b>Something differs:</b> ${s.note} <div style="${MONO}">${s.by}, ${minute(s.at)}</div></div>`)}
    ${report.photos.map((p, i) => html`<div style="break-inside:avoid;page-break-inside:avoid;margin:0 0 20px;padding-top:10px"><img src="${pics[i].url}" style="display:block;width:${Math.min(700, 500 * pics[i].ratio)}px;border-radius:6px"><div style="${MONO};margin:6px 0 8px">${p.angle}${p.blurred ? ' · serial number covered' : ''}${p.looked ? '' : ' · AI didn’t look at this one'}</div>
      ${report.marks.filter((m) => m.photo === i).map((m) => html`<div style="padding:5px 0;border-top:1px solid #ddd"><b>${m.n}. ${TYPES[m.type].name}</b>, ${sizeOf(m)}${m.where ? `, ${m.where}` : ''}. ${m.text}${m.note ? html` <i>“${m.note}”</i>` : ''} <span style="${MONO}">${foundBy(m)}</span></div>`)}
      ${report.declined.filter((m) => m.photo === i).map((m) => html`<div style="padding:5px 0;border-top:1px solid #ddd;color:#62626a">AI saw a possible mark here, owner says no: ${TYPES[m.type].name.toLowerCase()}${m.where ? `, ${m.where}` : ''}</div>`)}</div>`)}
    <div style="break-inside:avoid;page-break-inside:avoid"><b>Signatures</b>${signs.length ? signs.map((s) => html`<div style="padding:5px 0;border-top:1px solid #ddd">${s.matches ? 'Seen, and it matches' : 'Something differs'}<div style="${MONO}">${s.by}, ${minute(s.at)}</div></div>`) : html`<div>No one had countersigned when this PDF was made.</div>`}
    <div style="${MONO};margin-top:16px;border-top:1px solid #121214;padding-top:10px">${link}${sample ? '' : html`<br>${CHAIN.name} (${CHAIN.id}) · ConditionReport ${CONTRACT}`}<br>Condition only. Not a statement about authenticity or value. The online report is the one that counts.</div></div></div>`);
  const { default: html2pdf } = await import('html2pdf.js');
  await html2pdf().set({ margin: [12, 10, 14, 10], filename: `loupe-${sample ? 'sample' : `report-${id}`}.pdf`, image: { type: 'jpeg', quality: 0.92 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false }, jsPDF: { unit: 'mm', format: 'a4' }, pagebreak: { mode: ['css', 'legacy'] } }).from(el).save();
}

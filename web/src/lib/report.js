import { WORKER } from '../config.js';

const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
/** CIDv1 (raw, sha2-256): the same bytes always get the same name, so a file can be checked by its name. */
export async function cidOf(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let out = 'b', acc = 0, bits = 0;
  for (const b of [0x01, 0x55, 0x12, 0x20, ...digest]) {
    acc = (acc << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(acc >> (bits - 5)) & 31]; bits -= 5; }
    acc &= (1 << bits) - 1;
  }
  return bits ? out + B32[(acc << (5 - bits)) & 31] : out;
}

export class WorkerError extends Error { constructor(code, status) { super(code); this.name = "WorkerError"; this.code = code; this.status = status; } }
async function call(path, init) {
  if (!WORKER) throw new WorkerError('off');
  let res;
  try { res = await fetch(WORKER + path, init); } catch { throw new WorkerError('offline'); }
  if (!res.ok) throw new WorkerError((await res.json().catch(() => ({}))).error ?? 'server', res.status);
  return res;
}
export const fileUrl = (cid) => `${WORKER}/f/${cid}`;
export const askAi = async (blob, kind) => (await call(`/loupe/marks?kind=${kind}`, { method: 'POST', body: blob, headers: { 'content-type': 'image/jpeg' } })).json();
export const upload = async (body, type) => (await (await call('/upload', { method: 'POST', body, headers: { 'content-type': type } })).json()).cid;
/** What the AI said about a photo when it was asked, kept by the worker apart from the report. */
export async function lookOf(cid) {
  try { return await (await call(`/loupe/look/${cid}`)).json(); } catch (e) { if (e.status === 404) return null; throw e; }
}

const round = (v) => Math.round(v * 100) / 100;
/** Turns a finished draft into the public report. Every AI pin is either in `marks` or in `declined`. */
export function toReport(draft, at) {
  const photos = draft.photos.map((p) => ({ cid: p.cid, angle: p.angle, w: p.w, h: p.h, ...(p.blurred && { blurred: true, lookOf: p.lookOf ?? null }), ...(p.scale && { scale: true }), ...(p.soft && { soft: true }), looked: Boolean(p.looked) }));
  const index = new Map(draft.photos.map((p, i) => [p.id, i]));
  const live = draft.marks.filter((m) => index.has(m.photo));
  const base = (m) => ({ photo: index.get(m.photo), x: round(m.x), y: round(m.y), type: m.type, size: m.size, where: m.where || '', text: m.text || '', ...(m.mm && { mm: m.mm }) });
  return {
    v: 1, app: 'loupe',
    item: { kind: draft.item.kind, name: draft.item.name, year: draft.item.year || 0 },
    grade: draft.grade, at, photos,
    marks: live.filter((m) => m.state === 'yes').map((m, i) => ({ n: i + 1, ...base(m), by: m.by, ...(m.edited && { edited: true, ai: m.ai }), ...(m.maybe && { maybe: true }), ...(m.note && { note: m.note }) })),
    declined: live.filter((m) => m.state === 'no' && m.by === 'ai').map(base),
  };
}

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1;
/** Pins the AI returned for a photo that the report doesn't mention at all. */
export function unlisted(report, photoIndex, look) {
  const told = [...report.marks.filter((m) => m.by === 'ai').map((m) => ({ ...m, ...(m.ai ?? {}) })), ...report.declined].filter((m) => m.photo === photoIndex);
  return look.marks.filter((m) => !told.some((t) => near(t, m)));
}
/** Splits marks into ones the earlier report already had and new ones. */
export function diff(older, newer, max = 7) {
  const left = [...older];
  return newer.map((m) => {
    let best = -1, d = max;
    left.forEach((o, i) => { const q = Math.hypot(o.x - m.x, o.y - m.y); if (o.type === m.type && q < d) { d = q; best = i; } });
    if (best >= 0) left.splice(best, 1);
    return { ...m, fresh: best < 0 };
  });
}

/** Reads untrusted JSON into the shape the pages expect, or returns null. */
export function readReport(j, { local = false } = {}) {
  const T = ['scratch', 'dent', 'wear', 'stain', 'crack', 'missing', 'other'], S = ['small', 'medium', 'large'];
  const str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
  if (j?.v !== 1 || !Array.isArray(j.photos) || !Array.isArray(j.marks) || !j.photos.length) return null;
  const photos = j.photos.slice(0, 6).map((p) => ({ cid: str(p.cid, 100), angle: str(p.angle, 60), w: +p.w || 4, h: +p.h || 3, blurred: !!p.blurred, lookOf: p.lookOf ? str(p.lookOf, 100) : null, scale: !!p.scale, soft: !!p.soft, looked: !!p.looked, ...(local && { src: p.src }) }));
  const pin = (m) => ({ photo: +m.photo, x: +m.x, y: +m.y, type: T.includes(m.type) ? m.type : 'other', size: S.includes(m.size) ? m.size : 'small', where: str(m.where, 40), text: str(m.text, 160), mm: +m.mm > 0 ? +m.mm : null });
  const ok = (m) => photos[m.photo] && m.x >= 0 && m.x <= 100 && m.y >= 0 && m.y <= 100;
  return {
    v: 1, item: { kind: +j.item?.kind || 0, name: str(j.item?.name, 80), year: +j.item?.year || 0 }, grade: +j.grade, at: +j.at || 0, photos,
    marks: j.marks.slice(0, 255).map((m, i) => ({ ...pin(m), n: i + 1, by: m.by === 'ai' ? 'ai' : 'owner', edited: !!m.edited, ai: m.ai && { x: +m.ai.x, y: +m.ai.y }, maybe: !!m.maybe, note: str(m.note, 480) })).filter(ok),
    declined: (Array.isArray(j.declined) ? j.declined : []).slice(0, 80).map(pin).filter(ok),
  };
}

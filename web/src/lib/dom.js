// A tiny template helper. Values are escaped unless they come from html`` or raw().
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(s);
const show = (v) => (v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(show).join('') : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
export const html = (parts, ...vals) => new Safe(parts.reduce((out, p, i) => out + show(vals[i - 1]) + p));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const set = (el, tpl) => { el.innerHTML = String(tpl); return el; };
export const make = (tpl) => { const t = document.createElement('template'); t.innerHTML = String(tpl).trim(); return t.content.firstElementChild; };
/** Delegated listener: on(root, 'click', '[data-x]', (el, e) => …) */
export const on = (root, type, sel, fn, opt) => root.addEventListener(type, (e) => { const el = e.target.closest?.(sel); if (el && root.contains(el)) fn(el, e); }, opt);

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const touch = () => matchMedia('(hover: none)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

let toastBox;
export function toast(text, { bad = false } = {}) {
  toastBox ??= document.body.appendChild(make(html`<div class="toasts" role="status" aria-live="polite"></div>`));
  const t = make(html`<p class="toast ${bad ? 'bad' : ''}"><i></i>${text}</p>`);
  toastBox.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, 4200);
}
export async function copy(text, say = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(say); } catch { toast('Couldn’t copy. Select the text instead.', { bad: true }); }
}

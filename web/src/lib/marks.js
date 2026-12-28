import { html, raw } from './dom.js';
export const arrow = raw('<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 11 3M4.5 3H11v6.5"/></svg>');
export const disc = html`<i>${arrow}</i>`;
export const logoMark = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="14.8" cy="9.4" r="3.6" fill="#ff3e3e"/></svg>');
export const signPath = 'M6 46c10-22 24-38 30-34 7 5-16 40-10 42 8 3 20-34 28-32 6 2-8 26-1 28 8 2 14-22 22-22 6 0-6 20 1 21 9 1 12-34 24-44 7-6 8 4 2 14-8 14-20 30-14 32 7 2 14-16 21-15 5 1-3 13 3 14 8 1 18-20 27-19 6 1-4 14 2 16 7 2 22-14 40-16';

// Line drawings for the six item types and the shot outlines, on a 160 x 160 grid.
const D = {
  watch: '<path d="M58 40V8h44v32M58 120v32h44v-32"/><circle cx="80" cy="80" r="44"/><circle cx="80" cy="80" r="35"/><path d="M80 80V56M80 80l17 10M124 74h8v12h-8"/>',
  card: '<rect x="40" y="18" width="80" height="124" rx="6"/><rect x="48" y="38" width="64" height="48" rx="2"/><path d="M48 28h36M48 98h64M48 108h64M48 118h40"/><circle cx="104" cy="28" r="4"/>',
  camera: '<path d="M14 52h36l8-14h44l8 14h36v72H14z"/><circle cx="80" cy="88" r="27"/><circle cx="80" cy="88" r="17"/><path d="M24 52v-7h16v7M118 64h16"/>',
  vinyl: '<circle cx="80" cy="80" r="66"/><circle cx="80" cy="80" r="54"/><circle cx="80" cy="80" r="42"/><circle cx="80" cy="80" r="22"/><circle cx="80" cy="80" r="3"/>',
  sneakers: '<path d="M14 62c12 8 24 6 32-8l12 4c10 20 30 30 56 34 24 4 34 10 34 24H14z"/><path d="M14 104h134v14H20c-4 0-6-4-6-14zM66 74l12-9M77 83l11-10M90 90l10-11M14 84c10 0 20 2 26 8"/>',
  other: '<path d="M80 14 138 46v66L80 146 22 112V46z"/><path d="M22 46l58 32 58-32M80 78v68"/><path d="m50 30 59 32v18"/>',
};
export const drawing = (name) => raw(`<svg class="art" viewBox="0 0 160 160" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${D[name]}</svg>`);

const O = {
  round: '<circle cx="80" cy="60" r="44"/>', slab: '<rect x="18" y="38" width="124" height="44" rx="10"/>', strap: '<rect x="60" y="6" width="40" height="108" rx="6"/>', tile: '<rect x="42" y="22" width="76" height="76" rx="10"/>',
  card: '<rect x="46" y="10" width="68" height="100" rx="5"/>', corners: '<path d="M22 100V26a8 8 0 0 1 8-8h100a8 8 0 0 1 8 8v74"/>', camera: '<path d="M22 34h28l8-12h44l8 12h28v66H22z"/><circle cx="80" cy="66" r="22"/>',
  square: '<rect x="32" y="12" width="96" height="96" rx="4"/>', shoe: '<path d="M20 44c12 6 22 4 30-8l12 4c8 16 26 24 48 28 22 4 32 8 32 26H20z"/>', sole: '<path d="M22 62c0-20 20-24 40-18s30 4 46-2 30 2 30 20-14 24-32 20-30-6-46 0-38 0-38-20z"/>',
};
/** Outline to line the item up with; 160 x 120. */
export const outline = (name) => raw(`<svg class="outline" viewBox="0 0 160 120" fill="none" stroke="#ff3e3e" stroke-width="1.2" stroke-dasharray="4 3" aria-hidden="true">${O[name]}<path d="M80 52v16M72 60h16" stroke-dasharray="none" stroke-width=".8"/></svg>`);

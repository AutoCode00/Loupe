// The frame around the app and the report pages: logo, step ruler, wallet.
import { $, $$, copy, html, raw, set, toast } from '../lib/dom.js';
import { logo } from '../site/nav.js';
import { short } from '../lib/words.js';
import * as chain from '../chain/index.js';
import { CHAIN } from '../config.js';

let started = false;

export function shell(root, { steps = [], links = '' } = {}) {
  set(root, html`<a class="skip" href="#main">Skip to content</a><header class="top">${logo()}
    ${steps.length ? html`<ol class="steps">${steps.map((s, i) => html`<li><button data-step="${i}"><span>${s}</span></button></li>`)}<li class="steps-dot" aria-hidden="true"></li></ol>` : html`<nav class="top-links">${links}</nav>`}
    <div class="wallet"></div></header>
    ${chain.live || !steps.length ? '' : html`<p class="notice">The contract isn’t on BOT Chain yet. You can try everything up to publishing, and your draft is kept in this browser.</p>`}
    <main id="main"></main>`);
  if (!started) { started = true; chain.initWallet(); }

  const box = $('.wallet', root);
  const ask = async (fn) => { try { await fn(); } catch (e) { toast(chain.explain(e).message, { bad: true }); } };
  const off = chain.onWallet(({ address, right }) => {
    set(box, !address ? (chain.hasWallet() ? html`<button class="btn small plain" data-w="connect">Connect MetaMask</button>` : html`<a class="btn small plain" href="https://metamask.io/download/" target="_blank" rel="noopener">Get MetaMask</a>`)
      : !right ? html`<button class="btn small red plain" data-w="switch">Switch to BOT Chain</button>`
      : html`<details class="purse"><summary class="btn small ghost"><i class="live"></i>${short(address)}</summary><div><p class="mono dim">${CHAIN.name} · ${CHAIN.id}</p><button data-w="copy">Copy address</button><a href="${CHAIN.explorer}/address/${address}" target="_blank" rel="noopener">View on explorer ↗</a><button data-w="forget">Disconnect</button></div></details>`);
  });
  box.addEventListener('click', (e) => {
    const w = e.target.closest('[data-w]')?.dataset.w;
    if (w === 'connect') ask(chain.connect);
    if (w === 'switch') ask(chain.switchChain);
    if (w === 'copy') copy(chain.wallet.address, 'Address copied');
    if (w === 'forget') chain.forget();
  });
  const outside = (e) => { const p = $('.purse[open]', box); if (p && !p.contains(e.target)) p.open = false; };
  document.addEventListener('click', outside);

  return {
    main: $('#main', root),
    onStep: (fn) => root.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) fn(+b.dataset.step); }),
    step(now, reach) {
      $$('[data-step]', root).forEach((b, i) => { b.disabled = i > reach; b.classList.toggle('past', i < now); if (i === now) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      $('.steps', root).style.setProperty('--at', now);
    },
    offerReset(fn) {
      const b = Object.assign(document.createElement('button'), { className: 'link reset', textContent: 'Start over' });
      b.onclick = () => { b.remove(); fn(); };
      $('.say', root)?.append(b);
    },
    kill: () => { off(); document.removeEventListener('click', outside); },
  };
}
export const ruleDown = raw(`<svg class="rule" width="44" height="1600" aria-hidden="true">${Array.from({ length: 200 }, (_, i) => `<path d="M0 ${i * 8 + 0.5}h${i % 10 ? (i % 5 ? 5 : 9) : 14}"/>${i % 10 || !i ? '' : `<text x="18" y="${i * 8 + 3}">${i} mm</text>`}`).join('')}</svg>`);

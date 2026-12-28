import { $, copy, html, set, toast } from '../lib/dom.js';
import { disc } from '../lib/marks.js';
import * as chain from '../chain/index.js';
import { CHAIN, CONTRACT } from '../config.js';
import { shell } from '../app/shell.js';
import '../styles/app.css';

/** Puts ConditionReport on the chain from the browser, so no private key ever touches a file. */
export function deployPage(root) {
  const ui = shell(root);
  set(ui.main, html`<article class="rp prose"><h1>Deploy the contract</h1><p class="lead">For the person who runs this site. MetaMask sends ConditionReport to ${CHAIN.name} (chain ID ${CHAIN.id}). It costs gas only, about ${CHAIN.id === 677 ? '0.11 BOT' : '0.03 tBOT'}.</p>
    ${CONTRACT ? html`<div class="alert"><b>This site already uses a contract.</b><p class="mono">${CONTRACT}</p><p>Deploying again makes a new, empty one. Reports on the old one won’t move over.</p></div>` : ''}
    <div class="row"><button class="btn" data-deploy>Deploy ConditionReport ${disc}</button></div><div class="out" role="status"></div>
    <h2>After that</h2><p>Set <code class="mono">VITE_CONTRACT</code> to the address you get here and build the site again. The README has the full list of steps.</p></article>`);
  const out = $('.out', root), b = $('[data-deploy]', root);
  b.onclick = async () => {
    const label = b.innerHTML; b.disabled = true; b.classList.add('busy'); b.firstChild.textContent = 'Confirm in MetaMask… ';
    try {
      const address = await chain.deploy((hash) => { b.firstChild.textContent = `Waiting for ${CHAIN.name}… `; set(out, html`<p class="fine">Transaction <a class="mono" href="${CHAIN.explorer}/tx/${hash}" target="_blank" rel="noopener">${hash.slice(0, 18)}… ↗</a></p>`); });
      set(out, html`<div class="alert"><b>It’s live.</b><p class="mono">${address}</p><div class="row"><button class="btn small plain" data-copy>Copy the address</button><a class="link" href="${CHAIN.explorer}/address/${address}" target="_blank" rel="noopener">View on explorer ↗</a></div></div>`);
      $('[data-copy]', out).onclick = () => copy(address, 'Address copied');
    } catch (e) { toast(chain.explain(e).message, { bad: true }); }
    b.innerHTML = label; b.disabled = false; b.classList.remove('busy');
  };
  return () => ui.kill();
}

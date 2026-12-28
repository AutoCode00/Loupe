import { html, set } from '../lib/dom.js';
import { href } from '../lib/route.js';
import { shell } from '../app/shell.js';
import '../styles/app.css';

export function privacy(root) {
  const ui = shell(root, { links: html`<a data-go="/#how" href="${href('/#how')}">How it works</a><a data-go="/app" href="${href('/app')}">Start a report</a>` });
  set(ui.main, html`<article class="rp prose"><h1>What happens to <em>your photos</em></h1>
    <h2>While you’re working</h2><p>Your draft stays in this browser. Photos are made smaller and lose their location and camera data on your device. When you press “Look closer”, each photo goes to our server and from there to Anthropic’s Claude, which returns possible marks. Our server doesn’t keep the photo at that point. It keeps the list of possible marks, stored under the photo’s fingerprint.</p><p>Anthropic may hold a request for up to 30 days under its own policy.</p>
    <h2>When you publish</h2><p>The photos, pins, notes and grade become public. Anyone with the link can see them. BOT Chain stores the item’s name and year, the grade, the number of marks, the date, your wallet address and the fingerprint of the report file.</p><p>What’s on the chain can’t be changed or removed, by you or by us. Look for faces, addresses and serial numbers in your photos before you publish.</p>
    <h2>Serial numbers</h2><p>If the AI sees one, it tells you where it is so you can cover it. It’s told never to repeat the number, and covering it replaces those pixels before the photo is uploaded for publishing.</p>
    <h2>What we don’t do</h2><p>No accounts, no cookies, no analytics, no ads. Your browser remembers your draft and that you connected a wallet. “Start over” and “Disconnect” clear those.</p></article>`);
  return () => ui.kill();
}

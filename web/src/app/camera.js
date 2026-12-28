import { $, html, make } from '../lib/dom.js';
import { outline } from '../lib/marks.js';

/** Live camera with the outline on top. Resolves to a photo, or null when closed. Rejects if there's no camera. */
export async function shoot(name, shape) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } });
  const el = make(html`<dialog class="cam" aria-label="Camera"><video autoplay playsinline muted></video><div class="cam-guide">${outline(shape)}</div>
    <p class="cam-name">${name}</p><div class="cam-bar"><button class="btn plain" data-x>Close</button><button class="cam-snap" aria-label="Take the photo"></button><span></span></div></dialog>`);
  document.body.append(el);
  const video = $('video', el);
  video.srcObject = stream;
  el.showModal();
  return new Promise((done) => {
    const end = (v) => { stream.getTracks().forEach((t) => t.stop()); el.remove(); done(v); };
    el.addEventListener('cancel', (e) => { e.preventDefault(); end(null); });
    $('[data-x]', el).onclick = () => end(null);
    $('.cam-snap', el).onclick = () => {
      if (!video.videoWidth) return;
      const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
      c.getContext('2d').drawImage(video, 0, 0);
      c.toBlob(end, 'image/jpeg', 0.95);
    };
  });
}

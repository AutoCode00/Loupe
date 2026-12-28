const EDGE = 2184, TOKENS = 4784;
const fits = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28) <= TOKENS && Math.max(w, h) <= EDGE;

const toBlob = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', q));

/** Redraws a photo at the size the AI reads without resizing. Redrawing also drops EXIF, so no location leaves the device. */
export async function prepare(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let k = Math.min(1, EDGE / Math.max(img.width, img.height));
  while (!fits(Math.round(img.width * k), Math.round(img.height * k))) k *= 0.985;
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); // transparent PNGs would turn black
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  img.close();
  return { blob: await toBlob(c, 0.88), w, h, ...judge(c) };
}

/** Edge variance (Laplacian) and brightness on a small grey copy. */
export function judge(source) {
  const k = 480 / Math.max(source.width, source.height);
  const w = Math.max(8, Math.round(source.width * k)), h = Math.max(8, Math.round(source.height * k));
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, grey = new Float32Array(w * h);
  let light = 0;
  for (let i = 0; i < grey.length; i++) light += grey[i] = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
  light /= grey.length;
  // Judge the sharpest quarter of tiles, so a plain background or shallow focus doesn't count against the photo.
  const N = 8, tiles = [];
  for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
    let s = 0, s2 = 0, n = 0;
    for (let y = Math.max(1, (ty * h / N) | 0); y < Math.min(h - 1, ((ty + 1) * h / N) | 0); y++)
      for (let x = Math.max(1, (tx * w / N) | 0); x < Math.min(w - 1, ((tx + 1) * w / N) | 0); x++) {
        const i = y * w + x, v = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - w] - grey[i + w];
        s += v; s2 += v * v; n++;
      }
    if (n) tiles.push(s2 / n - (s / n) ** 2);
  }
  tiles.sort((a, b) => b - a);
  const sharp = tiles.slice(0, N * N / 4).reduce((a, b) => a + b, 0) / (N * N / 4);
  return { sharp, light, soft: sharp < 40 || light < 28 };
}

/** Covers boxes (percent) with coarse blocks of their average colour. Not reversible, unlike a light blur. */
export async function hide(blob, boxes) {
  const img = await createImageBitmap(blob);
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  for (const b of boxes) {
    const pad = 0.8, x = Math.max(0, ((b.x - pad) / 100) * c.width), y = Math.max(0, ((b.y - pad) / 100) * c.height);
    const w = Math.min(c.width - x, ((b.w + pad * 2) / 100) * c.width), h = Math.min(c.height - y, ((b.h + pad * 2) / 100) * c.height);
    const across = w >= h ? 4 : 2, down = w >= h ? 2 : 4;
    const t = Object.assign(document.createElement('canvas'), { width: across, height: down });
    const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high';
    tg.drawImage(img, x, y, w, h, 0, 0, across, down);
    g.imageSmoothingEnabled = false;
    g.drawImage(t, 0, 0, across, down, x, y, w, h);
  }
  img.close();
  return toBlob(c, 0.9);
}

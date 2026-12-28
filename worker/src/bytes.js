// Content addressing (CIDv1, raw, sha2-256) and photo clean-up.
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';

export async function cidOf(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const cid = new Uint8Array([0x01, 0x55, 0x12, 0x20, ...digest]);
  let out = 'b', acc = 0, bits = 0;
  for (const b of cid) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) { out += B32[(acc >> (bits - 5)) & 31]; bits -= 5; }
    acc &= (1 << bits) - 1;
  }
  return bits ? out + B32[(acc << (5 - bits)) & 31] : out;
}

export const isCid = (s) => /^bafkrei[a-z2-7]{52}$/.test(s);

export const isJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** Walks a JPEG's header segments. Returns the photo without EXIF, XMP, IPTC and comments, plus its size. */
export function cleanJpeg(b) {
  if (!isJpeg(b)) return null;
  const keep = [b.subarray(0, 2)];
  let i = 2, width = 0, height = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m === 0xda) {
      // Keep the scan up to the end-of-image marker; anything appended after it is dropped.
      let end = b.length;
      for (let j = b.length - 2; j > i; j--) if (b[j] === 0xff && b[j + 1] === 0xd9) { end = j + 2; break; }
      keep.push(b.subarray(i, end));
      break;
    }
    const app = m >= 0xe0 && m <= 0xef;
    const useful = m === 0xe0 || m === 0xe2 || m === 0xee; // JFIF, colour profile, Adobe transform
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      height = (b[i + 5] << 8) | b[i + 6];
      width = (b[i + 7] << 8) | b[i + 8];
    }
    if ((!app || useful) && m !== 0xfe) keep.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  if (!width || !height) return null;
  const out = new Uint8Array(keep.reduce((n, s) => n + s.length, 0));
  let at = 0;
  for (const s of keep) { out.set(s, at); at += s.length; }
  return { bytes: out, width, height };
}

export function toBase64(b) {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

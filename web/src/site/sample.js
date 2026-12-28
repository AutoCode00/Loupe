// The sample watch is a 3D model (art/watch.py), so positions and millimetres are exact.
import { asset } from '../lib/route.js';
export const SAMPLE = {
  item: { kind: 0, name: 'Sample watch, one of one', year: 1968 },
  now: asset('img/watch-now.webp'), then: asset('img/watch-then.webp'),
  marks: [
    { type: 'scratch', x: 35.79, y: 48.51, size: 'medium', mm: 8.9, where: 'crystal, left', text: 'A curved scratch across the glass, over the 9.' },
    { type: 'crack', x: 56.42, y: 34.11, size: 'medium', mm: 7.8, where: 'crystal, top right', text: 'A crack from the rim with two short branches.' },
    { type: 'dent', x: 72.2, y: 38.2, size: 'small', mm: 2.4, where: 'bezel, at 2', text: 'A small knock that bends the reflection.' },
    { type: 'stain', x: 60.58, y: 60.22, size: 'medium', mm: 4.6, where: 'dial, near 4', text: 'Brown spotting with a hard edge, likely old damp.' },
    { type: 'wear', x: 67.14, y: 78.86, size: 'medium', mm: 5.2, where: 'lower right lug', text: 'Plating rubbed through to the brass.' },
    { type: 'missing', x: 35.53, y: 58.36, size: 'small', mm: 3.5, where: 'dial, at 8', text: 'The hour marker is gone. Its two holes are left.' },
    { type: 'other', x: 38.57, y: 11.14, size: 'small', mm: 4.1, where: 'strap, left seam', text: 'Two stitches have come loose.' },
  ].map((m, i) => ({ n: i + 1, photo: 0, by: 'ai', ...m })),
};
const OLD = ['scratch', 'wear'];
export const sampleCompare = () => ({
  a: { src: SAMPLE.then, alt: 'Sample watch in the earlier report', label: '2 marks', marks: SAMPLE.marks.filter((m) => OLD.includes(m.type)) },
  b: { src: SAMPLE.now, alt: 'Sample watch in the later report', label: '7 marks', marks: SAMPLE.marks.map((m) => ({ ...m, fresh: !OLD.includes(m.type) })) },
});
/** The same shape a published report has, for /r/sample. */
export const sampleReport = () => ({
  v: 1, item: SAMPLE.item, grade: 3, at: 1767225600,
  photos: [
    { cid: '', src: SAMPLE.now, angle: 'Dial', w: 1, h: 1, scale: true, looked: true },
    { cid: '', src: asset('img/mark-crack.webp'), angle: 'Crystal, tilted to the light', w: 4, h: 3, looked: true },
    { cid: '', src: asset('img/mark-other.webp'), angle: 'Strap', w: 4, h: 3, looked: true },
  ],
  marks: SAMPLE.marks.map((m, i) => (i === 6 ? { ...m, by: 'owner' } : i === 3 ? { ...m, edited: true, note: 'It has been like this since I bought it.' } : m)),
  declined: [{ photo: 0, x: 50.4, y: 58.6, type: 'scratch', size: 'small', where: 'dial, below centre', text: 'A possible fine line near the seconds hand.' }],
});

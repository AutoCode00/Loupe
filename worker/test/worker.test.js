import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import worker from '../src/index.js';
import { cidOf, cleanJpeg } from '../src/bytes.js';
import { fits, tidy } from '../src/look.js';
import { mockAi } from './mock-ai.js';

const seg = (m, d) => [0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d];
const str = (s) => [...Buffer.from(s)];
const sof = (w, h) => seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]);
const jpeg = ({ w = 1000, h = 800, extra = [], tail = [], id = 1 } = {}) => new Uint8Array([
  0xff, 0xd8, ...seg(0xe0, str('JFIF\0')), ...extra, ...sof(w, h), ...seg(0xda, [1, 1, 0, 0, 63, 0]), id, 2, 3, 0xff, 0xd9, ...tail]);
const mark = (o) => ({ x: 250, y: 400, type: 'scratch', size: 'small', where: 'left edge', sentence: 'A thin line.', sure: true, mm: null, ...o });
const answer = (o) => ({ out: { too_soft: false, scale_present: false, marks: [mark()], serials: [], ...o } });

let ai, next = answer(), env;
beforeAll(async () => { ai = await mockAi(() => next); });
afterAll(() => ai.close());
beforeEach(() => {
  const kv = new Map();
  next = answer(); ai.calls.length = 0;
  env = {
    ALLOWED_ORIGINS: 'https://loupe.test', ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: ai.url,
    STORE: {
      put: async (k, v, o) => void kv.set(k, { value: v, metadata: o?.metadata ?? null }),
      get: async (k, t) => { const v = kv.get(k)?.value ?? null; return v && t === 'json' ? JSON.parse(v) : v; },
      getWithMetadata: async (k) => kv.get(k) ?? { value: null, metadata: null },
    },
  };
});
const post = (path, body, { type = 'image/jpeg', origin = 'https://loupe.test' } = {}) =>
  worker.fetch(new Request('https://w' + path, { method: 'POST', body, headers: { 'content-type': type, origin } }), env);
const get = (path) => worker.fetch(new Request('https://w' + path), env);

it('makes the same CID as IPFS', async () => {
  expect(await cidOf(new TextEncoder().encode('hello world'))).toBe('bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e');
});
it('strips EXIF, comments and trailing data, and keeps the picture', () => {
  const dirty = jpeg({ extra: [...seg(0xe1, str('Exif\0\0GPS 52.1')), ...seg(0xfe, str('secret'))], tail: str('hidden') });
  const c = cleanJpeg(dirty);
  expect(c.bytes).toEqual(jpeg());
  expect([c.width, c.height]).toEqual([1000, 800]);
  expect(cleanJpeg(new Uint8Array([1, 2, 3, 4, 5]))).toBeNull();
});
it('turns pixels into percent and asks the model the right way', async () => {
  const r = await (await post('/loupe/marks?kind=0', jpeg())).json();
  expect(r.marks[0]).toMatchObject({ x: 25, y: 50, type: 'scratch', sure: true, mm: null });
  const sent = ai.calls[0];
  expect(sent.model).toBe('claude-opus-5-6');
  expect(sent.messages[0].content[1].text).toContain('1000 x 800');
  expect(sent.output_config.format.type).toBe('json_schema');
});
it('looks once per photo and keeps the first answer', async () => {
  const a = await (await post('/loupe/marks?kind=0', jpeg())).json();
  next = answer({ marks: [] });
  const b = await (await post('/loupe/marks?kind=0', jpeg({ extra: seg(0xe1, str('Exif')) }))).json();
  expect(b).toEqual(a);
  expect(ai.calls.length).toBe(1);
  expect(await (await get('/loupe/look/' + a.photo)).json()).toEqual(a);
  expect((await get('/f/' + a.photo)).status).toBe(404); // looking does not store the photo
});
it('drops millimetres without a scale, off-photo pins and readable codes', () => {
  const t = tidy({ too_soft: false, scale_present: false, serials: [], marks: [mark({ mm: 3 }), mark({ x: 5000 }), mark({ sentence: 'Wear over AB-1234567 on the 1968 case.' })] }, 1000, 800);
  expect(t.marks.length).toBe(2);
  expect(t.marks[0].mm).toBeNull();
  expect(t.marks[1].text).toBe('Wear over [code] on the 1968 case.');
});
it('reports refusals, API errors and a missing key as errors, and stores nothing', async () => {
  next = { stop: 'refusal' };
  expect((await post('/loupe/marks?kind=0', jpeg())).status).toBe(502);
  next = { status: 400, error: { type: 'error', error: { type: 'invalid_request_error', message: 'no' } } };
  expect((await post('/loupe/marks?kind=0', jpeg())).status).toBe(502);
  delete env.ANTHROPIC_API_KEY;
  expect((await post('/loupe/marks?kind=0', jpeg())).status).toBe(503);
  expect((await get('/loupe/look/' + await cidOf(jpeg()))).status).toBe(404);
});
it('stores photos and reports by content and serves them back', async () => {
  const { cid } = await (await post('/upload', jpeg({ extra: seg(0xe1, str('Exif')) }))).json();
  expect(cid).toBe(await cidOf(jpeg()));
  const f = await get('/f/' + cid);
  expect(f.headers.get('content-type')).toBe('image/jpeg');
  expect(f.headers.get('access-control-allow-origin')).toBe('*');
  const json = '{"v":1,"photos":[],"marks":[]}';
  const r = await (await post('/upload', json, { type: 'application/json' })).json();
  expect(await (await get('/f/' + r.cid)).text()).toBe(json);
});
it('refuses other sites, other files and oversized photos', async () => {
  expect((await post('/upload', jpeg(), { origin: 'https://evil.test' })).status).toBe(403);
  expect((await post('/upload', '<svg/>', { type: 'image/svg+xml' })).status).toBe(415);
  expect((await post('/upload', 'nope')).status).toBe(415);
  expect((await post('/upload', '{"a":1}', { type: 'application/json' })).status).toBe(400);
  expect((await post('/loupe/marks?kind=0', jpeg({ w: 4000, h: 3000 }))).status).toBe(413);
  expect((await post('/loupe/marks?kind=9', jpeg())).status).toBe(400);
  expect([fits(2184, 1638), fits(2600, 100), fits(2000, 2000)]).toEqual([true, false, false]);
  env.UPLOAD_LIMIT = { limit: async () => ({ success: false }) };
  expect((await post('/upload', jpeg())).status).toBe(429);
});

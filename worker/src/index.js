import { cidOf, cleanJpeg, isCid } from './bytes.js';
import { fits, look, LookError, MODEL, KINDS } from './look.js';

const MAX_PHOTO = 4 * 1024 * 1024;
const MAX_REPORT = 128 * 1024;

const fail = (status, error) => Response.json({ error }, { status });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const write = req.method === 'POST';
    let res;
    if (req.method === 'OPTIONS') res = new Response(null, { status: 204 });
    else if (write && !allowed.includes(origin)) res = fail(403, 'origin');
    else {
      try {
        res = await route(req, env);
      } catch (e) {
        console.error(e);
        res = fail(500, 'server');
      }
    }
    res = new Response(res.body, res);
    // Reports are public: anyone may read them. Only the site may write.
    res.headers.set('access-control-allow-origin', '*');
    if (req.method === 'OPTIONS') {
      res.headers.set('access-control-allow-methods', 'GET, POST');
      res.headers.set('access-control-allow-headers', 'content-type');
      res.headers.set('access-control-max-age', '86400');
    }
    res.headers.set('x-content-type-options', 'nosniff');
    return res;
  },
};

async function route(req, env) {
  const url = new URL(req.url);
  const key = `${req.method} ${url.pathname.replace(/\/$/, '')}`;
  const ip = req.headers.get('cf-connecting-ip') ?? 'local';
  const over = async (limit) => limit && !(await limit.limit({ key: ip })).success;

  if (key === 'POST /loupe/marks') {
    if (await over(env.LOOK_LIMIT)) return fail(429, 'slow_down');
    return marks(req, env, url);
  }
  if (key === 'POST /upload') {
    if (await over(env.UPLOAD_LIMIT)) return fail(429, 'slow_down');
    return upload(req, env);
  }
  let m = key.match(/^GET \/f\/([a-z0-9]+)$/);
  if (m && isCid(m[1])) return file(m[1], env);
  m = key.match(/^GET \/loupe\/look\/([a-z0-9]+)$/);
  if (m && isCid(m[1])) {
    const saved = await env.STORE.get(`look:${m[1]}`);
    return saved ? new Response(saved, { headers: { 'content-type': 'application/json' } }) : fail(404, 'not_found');
  }
  if (key === 'GET') return Response.json({ ok: true, ai: Boolean(env.ANTHROPIC_API_KEY) });
  return fail(404, 'not_found');
}

async function body(req, max) {
  if (Number(req.headers.get('content-length')) > max) return null;
  const b = new Uint8Array(await req.arrayBuffer());
  return b.length && b.length <= max ? b : null;
}

/**
 * One look per photo. The answer is stored under the photo's own content address and never
 * replaced, so a report page can always ask what the AI said about a photo, whatever the
 * report claims. The photo itself is not stored here.
 */
async function marks(req, env, url) {
  const raw = await body(req, MAX_PHOTO);
  if (!raw) return fail(413, 'too_big');
  const photo = cleanJpeg(raw);
  if (!photo) return fail(415, 'not_a_jpeg');
  const kind = Number(url.searchParams.get('kind') ?? 5);
  if (!KINDS[kind]) return fail(400, 'kind');
  const { width, height } = photo;
  if (!fits(width, height)) return fail(413, 'too_big');

  const cid = await cidOf(photo.bytes);
  const saved = await env.STORE.get(`look:${cid}`, 'json');
  if (saved) return Response.json(saved);
  if (!env.ANTHROPIC_API_KEY) return fail(503, 'ai_off');
  try {
    const seen = await look({ apiKey: env.ANTHROPIC_API_KEY, jpeg: photo.bytes, width, height, kind, baseURL: env.ANTHROPIC_BASE_URL });
    const record = { v: 1, photo: cid, model: MODEL, at: Math.floor(Date.now() / 1000), ...seen };
    await env.STORE.put(`look:${cid}`, JSON.stringify(record));
    return Response.json(record);
  } catch (e) {
    if (e instanceof LookError) return fail(502, 'ai');
    throw e;
  }
}

async function upload(req, env) {
  const type = (req.headers.get('content-type') ?? '').split(';')[0];
  if (type === 'image/jpeg') {
    const raw = await body(req, MAX_PHOTO);
    if (!raw) return fail(413, 'too_big');
    const photo = cleanJpeg(raw);
    if (!photo) return fail(415, 'not_a_jpeg');
    return store(env, photo.bytes, 'image/jpeg');
  }
  if (type === 'application/json') {
    const raw = await body(req, MAX_REPORT);
    if (!raw) return fail(413, 'too_big');
    let r;
    try { r = JSON.parse(new TextDecoder().decode(raw)); } catch { return fail(400, 'json'); }
    if (r?.v !== 1 || !Array.isArray(r.photos) || !Array.isArray(r.marks)) return fail(400, 'report');
    return store(env, raw, 'application/json');
  }
  return fail(415, 'type');
}

async function store(env, bytes, type) {
  const cid = await cidOf(bytes);
  await env.STORE.put(`f:${cid}`, bytes, { metadata: { type } });
  return Response.json({ cid });
}

async function file(cid, env) {
  const { value, metadata } = await env.STORE.getWithMetadata(`f:${cid}`, 'arrayBuffer');
  if (!value) return fail(404, 'not_found');
  return new Response(value, {
    headers: {
      'content-type': metadata?.type ?? 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}

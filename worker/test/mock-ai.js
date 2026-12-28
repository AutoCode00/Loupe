// A stand-in for the Messages API, for tests and local work without a key: node test/mock-ai.js
import { createServer } from 'node:http';
export function mockAi(answer, port = 0) {
  const calls = [];
  const s = createServer(async (req, res) => {
    let b = ''; for await (const c of req) b += c;
    const sent = JSON.parse(b); calls.push(sent);
    const a = typeof answer === 'function' ? await answer(sent) : answer;
    res.writeHead(a.status ?? 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(a.error ?? {
      id: 'msg_1', type: 'message', role: 'assistant', model: sent.model, stop_reason: a.stop ?? 'end_turn', stop_details: null,
      content: a.stop === 'refusal' ? [] : [{ type: 'text', text: JSON.stringify(a.out) }], usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
  return new Promise((ok) => s.listen(port, () => ok({ url: `http://127.0.0.1:${s.address().port}`, calls, close: () => s.close() })));
}
if (process.argv[1] === import.meta.filename) {
  const { url } = await mockAi(async (sent) => {
    const [, w, h] = sent.messages[0].content[1].text.match(/(\d+) x (\d+)/).map(Number);
    await new Promise((r) => setTimeout(r, Number(process.env.DELAY ?? 2500)));
    const at = (x, y, o) => ({ x: x * w, y: y * h, where: 'left edge', sure: true, mm: null, size: 'small', type: 'scratch', sentence: 'A thin line on the bezel.', ...o });
    return { out: { too_soft: false, scale_present: true, serials: [{ x: .3 * w, y: .8 * h, width: .25 * w, height: .07 * h }], marks: [
      at(.3, .3, { mm: 3.2 }), at(.62, .45, { type: 'stain', size: 'medium', where: 'dial, right', sentence: 'Brown spotting next to the hour marker.' }),
      at(.7, .72, { type: 'wear', where: 'lower lug', sentence: 'Finish rubbed smooth along the edge.', sure: false }),
    ] } };
  }, 8799);
  console.log('mock AI on', url);
}

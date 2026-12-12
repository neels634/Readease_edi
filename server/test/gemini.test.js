import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiProvider } from '../src/providers/gemini.js';

function withFetch(fake, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = fake;
  return Promise.resolve(fn()).finally(() => { globalThis.fetch = real; });
}

test('gemini maps messages, roles and system prompt', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  let sent;
  await withFetch(async (url, init) => {
    sent = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Simple answer.' }] }, finishReason: 'STOP' }] }), { status: 200 });
  }, async () => {
    const p = createGeminiProvider();
    const out = await p.generate({ system: 'SYS', messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'a' }, { role: 'user', content: 'more' }] });
    assert.equal(out.text, 'Simple answer.');
  });
  assert.match(sent.url, /models\/gemini-flash-latest:generateContent$/);
  assert.equal(sent.init.headers['x-goog-api-key'], 'test-key');
  assert.equal(sent.body.systemInstruction.parts[0].text, 'SYS');
  assert.deepEqual(sent.body.contents.map((c) => c.role), ['user', 'model', 'user']);
});

test('gemini parses JSON for diagrams and reports bad keys clearly', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  await withFetch(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '```json\n{"title":"T","summary":"S"}\n```' }] } }] }), { status: 200 }), async () => {
    const out = await createGeminiProvider().generate({ system: 's', messages: [{ role: 'user', content: 'x' }], schema: { type: 'object' } });
    assert.deepEqual(out.json, { title: 'T', summary: 'S' });
  });
  await withFetch(async () => new Response(JSON.stringify({ error: { message: 'API key not valid.' } }), { status: 401 }), async () => {
    await assert.rejects(createGeminiProvider().generate({ system: 's', messages: [{ role: 'user', content: 'x' }] }), (e) => e.status === 503);
  });
});

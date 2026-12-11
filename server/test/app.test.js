import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { buildSystem, buildUserMessage } from '../src/prompts.js';

const calls = [];
const provider = {
  name: 'test', model: 'test-model',
  async generate(args) { calls.push(args); return args.schema ? { json: { type: 'flow', title: 'T', summary: 'S', nodes: [], columns: [], rows: [] } } : { text: '## Answer' }; },
  async describeImage(args) { calls.push(args); return { text: 'An image.' }; },
};

async function withServer(opts, fn) {
  const server = createServer(createApp({ provider, log: {}, ...opts }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}

const post = (base, path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('health reports provider', () => withServer({}, async (base) => {
  const r = await (await fetch(`${base}/health`)).json();
  assert.equal(r.provider, 'test');
}));

test('assist personalises the system prompt', () => withServer({}, async (base) => {
  const res = await post(base, '/v1/assist', { action: 'simplify', text: 'Photosynthesis converts light.', profiles: ['dyslexia', 'adhd'] });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).content, '## Answer');
  const sys = calls.at(-1).system;
  assert.match(sys, /simple sentence structures/);
  assert.match(sys, /Be concise/);
  assert.match(calls.at(-1).messages[0].content, /<selected_text>/);
}));

test('rejects unknown actions and empty text', () => withServer({}, async (base) => {
  assert.equal((await post(base, '/v1/assist', { action: 'hack', text: 'x' })).status, 400);
  assert.equal((await post(base, '/v1/assist', { action: 'explain', text: '   ' })).status, 400);
}));

test('visualize returns diagram data', () => withServer({}, async (base) => {
  const r = await (await post(base, '/v1/assist', { action: 'visualize', text: 'Water cycle.' })).json();
  assert.equal(r.data.type, 'flow');
}));

test('blocks foreign web origins and non-allowlisted extensions', () => withServer({ allowedExtensionIds: ['a'.repeat(32)] }, async (base) => {
  assert.equal((await post(base, '/v1/assist', { action: 'explain', text: 'x' }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(base, '/v1/assist', { action: 'explain', text: 'x' }, { Origin: `chrome-extension://${'b'.repeat(32)}` })).status, 403);
  const ok = await post(base, '/v1/assist', { action: 'explain', text: 'x' }, { Origin: `chrome-extension://${'a'.repeat(32)}` });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('access-control-allow-origin'), `chrome-extension://${'a'.repeat(32)}`);
}));

test('rate limits per client', () => withServer({ rateLimit: 2 }, async (base) => {
  await post(base, '/v1/assist', { action: 'explain', text: 'x' });
  await post(base, '/v1/assist', { action: 'explain', text: 'x' });
  assert.equal((await post(base, '/v1/assist', { action: 'explain', text: 'x' })).status, 429);
}));

test('image descriptions need https', () => withServer({}, async (base) => {
  assert.equal((await post(base, '/v1/describe-image', { imageUrl: 'http://x/y.png' })).status, 400);
  assert.equal((await post(base, '/v1/describe-image', { imageUrl: 'https://x/y.png' })).status, 200);
}));

test('translate prompt names the target language; ESL level applied', () => {
  const msg = buildUserMessage({ action: 'translate', text: 'Hi.', options: { targetLanguage: 'hi' } });
  assert.match(msg, /Hindi/);
  assert.match(buildSystem({ profiles: ['esl'], options: { level: 'beginner' } }), /A2/);
});

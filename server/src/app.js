/**
 * ReadEase AI server request handling (framework-free, Node >= 18).
 * Privacy: request text is processed in memory and never logged or stored.
 */
import { ACTIONS, VISUAL_SCHEMA, buildSystem, buildUserMessage, buildImageSystem } from './prompts.js';

const MAX_BODY = 64 * 1024;
const PROFILES = new Set(['adhd', 'add', 'dyslexia', 'lowVision', 'fatigue', 'esl']);

export function createApp({ provider, allowedExtensionIds = [], rateLimit = 30, log = console }) {
  const buckets = new Map(); // ip -> { tokens, at }

  function allowed(ip) {
    const now = Date.now();
    const b = buckets.get(ip) || { tokens: rateLimit, at: now };
    b.tokens = Math.min(rateLimit, b.tokens + ((now - b.at) / 60000) * rateLimit);
    b.at = now;
    if (b.tokens < 1) { buckets.set(ip, b); return false; }
    b.tokens -= 1;
    buckets.set(ip, b);
    if (buckets.size > 5000) buckets.clear();
    return true;
  }

  function originOk(origin) {
    if (!origin) return true; // non-browser clients (curl, tests)
    const m = /^chrome-extension:\/\/([a-p]{32})$/.exec(origin);
    if (!m) return false;
    return allowedExtensionIds.length === 0 || allowedExtensionIds.includes(m[1]);
  }

  function send(res, status, body, origin) {
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    if (origin && originOk(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers.Vary = 'Origin';
    }
    res.writeHead(status, headers);
    res.end(JSON.stringify(body));
  }

  async function readJson(req) {
    let size = 0;
    const chunks = [];
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw Object.assign(new Error('Request too large'), { status: 413 });
      chunks.push(c);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    } catch {
      throw Object.assign(new Error('Invalid JSON'), { status: 400 });
    }
  }

  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  function validateAssist(body) {
    const action = str(body.action, 32);
    if (!ACTIONS.includes(action)) throw Object.assign(new Error('Unknown action'), { status: 400 });
    const text = str(body.text, 8000);
    if (!text) throw Object.assign(new Error('No text was provided'), { status: 400 });
    const question = str(body.question, 1000);
    if (action === 'followup' && !question) throw Object.assign(new Error('Ask a question first'), { status: 400 });
    const profiles = Array.isArray(body.profiles) ? body.profiles.filter((p) => PROFILES.has(p)) : [];
    const o = body.options || {};
    const options = {
      level: ['beginner', 'intermediate', 'advanced'].includes(o.level) ? o.level : 'intermediate',
      language: /^[a-z]{2}$/.test(o.language || '') ? o.language : 'en',
      targetLanguage: /^[a-z]{2}$/.test(o.targetLanguage || '') ? o.targetLanguage : 'es',
      length: ['auto', 'short', 'detailed'].includes(o.length) ? o.length : 'auto',
      simpleEnglish: !!o.simpleEnglish,
    };
    const history = Array.isArray(body.history)
      ? body.history.slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: str(m.content, 6000) })).filter((m) => m.content)
      : [];
    return { action, text, question, profiles, options, history, pageTitle: str(body.pageTitle, 200) };
  }

  async function assist(body) {
    const r = validateAssist(body);
    const system = buildSystem(r);
    const firstUser = buildUserMessage({ ...r, action: r.action === 'followup' ? 'explain' : r.action, question: r.action === 'followup' ? '' : r.question });
    let messages;
    if (r.action === 'followup' && r.history.length) {
      // history[0] is the original action; anchor it to the selected text
      messages = [{ role: 'user', content: firstUser }, ...r.history.slice(1), { role: 'user', content: buildUserMessage({ ...r, text: '(same selected text as above)' }) }];
      if (messages[1]?.role !== 'assistant') messages.splice(1, 0, { role: 'assistant', content: '(answer above)' });
    } else if (r.action === 'followup') {
      messages = [{ role: 'user', content: buildUserMessage(r) }];
    } else {
      messages = [{ role: 'user', content: firstUser }];
    }
    // merge any consecutive same-role turns
    messages = messages.reduce((acc, m) => {
      const last = acc.at(-1);
      if (last && last.role === m.role) last.content += `\n\n${m.content}`;
      else acc.push({ ...m });
      return acc;
    }, []);
    if (r.action === 'visualize') {
      const out = await provider.generate({ system, messages, maxTokens: 3000, schema: VISUAL_SCHEMA });
      return { content: out.json.summary ? `**${out.json.title}**\n\n${out.json.summary}` : '', data: out.json };
    }
    const out = await provider.generate({ system, messages, maxTokens: r.action === 'translate' || r.action === 'simplify' || r.action === 'breakdown' ? 6000 : 3000 });
    return { content: out.text + (out.truncated ? '\n\n_(Answer shortened. Select less text for a complete answer.)_' : '') };
  }

  async function describeImage(body) {
    const imageUrl = str(body.imageUrl, 2000);
    if (!/^https:\/\//i.test(imageUrl)) throw Object.assign(new Error('Only https images can be described'), { status: 400 });
    const profiles = Array.isArray(body.profiles) ? body.profiles.filter((p) => PROFILES.has(p)) : [];
    const alt = str(body.alt, 300);
    const title = str(body.pageTitle, 200);
    const prompt = `Describe this image.${title ? ` It appears on a page titled <page_title>${title}</page_title>.` : ''}${alt ? ` Its existing alt text is <alt>${alt}</alt>.` : ''}`;
    const out = await provider.describeImage({ system: buildImageSystem(profiles), imageUrl, prompt });
    return { content: out.text };
  }

  return async function handler(req, res) {
    const origin = req.headers.origin;
    const url = new URL(req.url, 'http://localhost');
    const started = Date.now();
    if (origin && !originOk(origin)) return send(res, 403, { error: 'Origin not allowed' });
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin || '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-ReadEase-Version',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
      });
      return res.end();
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      return send(res, 200, { ok: true, service: 'readease-server', provider: provider.name, model: provider.model }, origin);
    }
    const routes = { '/v1/assist': assist, '/v1/describe-image': describeImage };
    const route = routes[url.pathname];
    if (!route || req.method !== 'POST') return send(res, 404, { error: 'Not found' }, origin);
    const ip = req.socket.remoteAddress || 'unknown';
    if (!allowed(ip)) return send(res, 429, { error: 'Too many requests. Please wait a minute.' }, origin);
    try {
      const body = await readJson(req);
      const result = await route(body);
      log.info?.(`[readease] ${url.pathname} ${body.action || 'image'} ok ${Date.now() - started}ms`);
      return send(res, 200, result, origin);
    } catch (err) {
      const status = err.status || 500;
      log.warn?.(`[readease] ${url.pathname} failed ${status}: ${err.message}`);
      return send(res, status, { error: status === 500 ? 'Internal server error' : err.message }, origin);
    }
  };
}

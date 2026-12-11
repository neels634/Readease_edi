/**
 * End-to-end tests: loads the built extension (dist/, built with RF_DEV=1 so the
 * shadow root is inspectable) into Chromium and exercises it on fixture pages
 * that reproduce real site structures (MediaWiki, news, docs, dynamic SPA).
 * A local READFLOW server with a stub provider stands in for the AI.
 *   RF_DEV=1 npm run build && npm run test:e2e
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../server/src/app.js';
import { DEFAULT_SETTINGS } from '../../src/shared/defaults.js';

// Playwright is resolved like require() so a globally installed copy works too (npm i -D playwright otherwise).
const { chromium } = createRequire(import.meta.url)('playwright');
const PROFILE_NEED_ESL = 'English is not my first language';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dist = join(root, 'dist');
const shots = join(root, 'tests/e2e/screenshots');
mkdirSync(shots, { recursive: true });

/* ---------- servers ---------- */
const site = createServer((req, res) => {
  const f = join(here, 'fixtures', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' });
  res.end(readFileSync(f));
}).listen(5179, '127.0.0.1');
const aiCalls = [];
const stub = {
  name: 'stub', model: 'stub-1',
  async generate({ system, messages, schema }) {
    aiCalls.push({ system, messages });
    if (schema) return { json: { type: 'flow', title: 'How it works', summary: 'Three steps.', nodes: [{ label: 'Light', detail: 'absorbed', when: '', children: [] }, { label: 'Sugar', detail: 'made', when: '', children: [] }], columns: [], rows: [] } };
    const task = /Task: (\w+)/.exec(messages.at(-1).content)?.[1];
    return { text: `## Answer\n\nThis is a **stub** answer for: ${task}.\n\n- point one\n- point two` };
  },
  async describeImage() { return { text: 'A logo.' }; },
};
const ai = createServer(createApp({ provider: stub, log: {} })).listen(8787, '127.0.0.1');

/* ---------- harness ---------- */
const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push(['PASS', name]);
    console.log(`  ✓ ${name}`);
  } catch (err) {
    results.push(['FAIL', name, err.message]);
    console.log(`  ✗ ${name}\n      ${(err.message || err.stack || String(err)).split('\n').slice(0, 3).join(' | ')}`);
  }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

const userDir = join(root, '.e2e-profile');
rmSync(userDir, { recursive: true, force: true });
const ctx = await chromium.launchPersistentContext(userDir, {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1280, height: 860 },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--enable-speech-dispatcher'],
  ignoreDefaultArgs: ['--mute-audio'],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const extId = sw.url().split('/')[2];
console.log(`extension ${extId}`);
const ext = (p) => `chrome-extension://${extId}/${p}`;

// onboarding tab opens on install
await new Promise((r) => setTimeout(r, 800));
const onboardingOpened = ctx.pages().some((p) => p.url().includes('onboarding'));

const setSettings = async (patchFn) => {
  // read in the worker, change in Node, write back (the worker's CSP forbids eval)
  const cur = await sw.evaluate(async () => (await chrome.storage.local.get('rf.settings'))['rf.settings'] || null);
  const s = cur || structuredClone(DEFAULT_SETTINGS);
  patchFn(s);
  await sw.evaluate(async (next) => { await chrome.storage.local.set({ 'rf.settings': next }); }, s);
  await new Promise((r) => setTimeout(r, 350));
};
const resetSettings = () => sw.evaluate(() => chrome.storage.local.clear()).then(() => new Promise((r) => setTimeout(r, 300)));
const shadow = (page, sel) => page.evaluate((s) => !!document.querySelector('readflow-root')?.shadowRoot?.querySelector(s), sel);
const URL_ = (f) => `http://127.0.0.1:5179/${f}`;

const page = await ctx.newPage();

console.log('\nPhase 3–5: install, storage, profiles');
await check('onboarding opens on first install', async () => assert(onboardingOpened, 'no onboarding tab'));
await check('content script loads and leaves page untouched with defaults', async () => {
  await page.goto(URL_('wiki.html'));
  await page.waitForFunction(() => window.getComputedStyle(document.body).fontSize === '14px');
  const fs = await page.$eval('.mw-parser-output p', (p) => getComputedStyle(p).fontSize);
  assert(fs === '14px', `font-size changed to ${fs}`);
});

console.log('\nPhase 6: ADHD / ADD focus');
await check('ADHD ruler draws a band that follows the mouse', async () => {
  await setSettings((s) => { s.activeProfiles = ['adhd']; });
  await page.mouse.move(600, 300);
  await page.mouse.move(610, 320);
  await page.waitForTimeout(200);
  const band = await page.evaluate(() => { const b = document.querySelector('readflow-root').shadowRoot.querySelector('.rf-band'); const r = b.getBoundingClientRect(); return { display: b.style.display, top: r.top, h: r.height }; });
  assert(band.display === 'block' && band.top < 320 && band.top + band.h > 320, JSON.stringify(band));
  await page.screenshot({ path: join(shots, 'adhd-ruler-wiki.png') });
});
await check('ruler does not block clicks or scrolling', async () => {
  const before = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  assert((await page.evaluate(() => scrollY)) > before, 'scroll blocked');
});
await check('ads and sidebars hidden; article kept', async () => {
  await page.goto(URL_('news.html'));
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({
    ad: getComputedStyle(document.querySelector('#div-gpt-ad-1')).display,
    ins: getComputedStyle(document.querySelector('ins.adsbygoogle')).display,
    aside: getComputedStyle(document.querySelector('aside')).display,
    article: getComputedStyle(document.querySelector('article')).display,
  }));
  assert(r.ad === 'none' && r.ins === 'none' && r.aside === 'none' && r.article !== 'none', JSON.stringify(r));
});
await check('link blocking stops navigation but buttons, forms and #anchors work', async () => {
  await setSettings((s) => { s.profiles.adhd.blockLinks = true; s.profiles.adhd.ruler = false; });
  const url = page.url();
  await page.click('article p a');
  await page.waitForTimeout(300);
  assert(page.url() === url, 'navigated');
  assert(await shadow(page, '.rf-toast'), 'no toast');
  await page.click('#counter');
  assert((await page.textContent('#counter')) === 'Clicked 1', 'button broken');
  await page.click('#submit');
  assert((await page.getAttribute('#f', 'data-sent')) === '1', 'form broken');
  await page.click('#anchor');
  assert(page.url().endsWith('#comments'), 'anchor blocked');
});
await check('link blocking is reversible', async () => {
  await setSettings((s) => { s.profiles.adhd.blockLinks = false; });
  await page.goto(URL_('news.html'));
  await Promise.all([page.waitForURL(/story=1/, { timeout: 3000 }).catch(() => {}), page.click('article p a')]);
  assert(page.url().includes("story=1"), 'link still blocked');
});
await check('ADD paragraph spotlight + article dimming', async () => {
  await setSettings((s) => { s.activeProfiles = ['add']; s.profiles.add.ruler = false; s.profiles.add.paragraphIsolation = true; });
  await page.goto(URL_('wiki.html'));
  await page.mouse.move(500, 300);
  await page.waitForTimeout(250);
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(400);
  const dims = await page.evaluate(() => [...document.querySelector('readflow-root').shadowRoot.querySelectorAll('.rf-dim')].filter((d) => d.style.display === 'block').length);
  assert(dims === 4, `dims ${dims}`);
  await page.screenshot({ path: join(shots, 'add-spotlight.png') });
});
await check('sentence under pointer is highlighted', async () => {
  await setSettings((s) => { s.activeProfiles = ['adhd']; s.profiles.adhd.ruler = false; });
  const box = await page.locator('.mw-parser-output p').first().boundingBox();
  await page.mouse.move(box.x + 60, box.y + 8);
  await page.waitForTimeout(250);
  assert(await page.evaluate(() => CSS.highlights.has('rf-hover')), 'no highlight');
});

console.log('\nPhase 7: Dyslexia');
await check('OpenDyslexic font, spacing and left alignment applied', async () => {
  await resetSettings();
  await setSettings((s) => { s.activeProfiles = ['dyslexia']; });
  await page.goto(URL_('wiki.html'));
  await page.waitForTimeout(800);
  const st = await page.$eval('.mw-parser-output p', (p) => { const c = getComputedStyle(p); return { ff: c.fontFamily, ls: c.letterSpacing, lh: c.lineHeight, ta: c.textAlign, fs: c.fontSize }; });
  assert(st.ff.includes('RF OpenDyslexic'), st.ff);
  assert(st.ls !== 'normal' && st.ta === 'left', JSON.stringify(st));
  assert(await page.evaluate(() => document.fonts.check('16px "RF OpenDyslexic"')), 'font not loaded');
  await page.screenshot({ path: join(shots, 'dyslexia-wiki.png') });
});
await check('icon fonts and code are not re-fonted', async () => {
  await page.goto(URL_('docs.html'));
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ code: getComputedStyle(document.querySelector('code')).fontFamily, icon: getComputedStyle(document.querySelector('.icon')).fontFamily }));
  assert(!r.code.includes('OpenDyslexic') && !r.icon.includes('OpenDyslexic'), JSON.stringify(r));
});
await check('syllable colouring uses highlights', async () => {
  await setSettings((s) => { s.profiles.dyslexia.syllableHighlight = true; });
  await page.waitForTimeout(500);
  assert(await page.evaluate(() => CSS.highlights.has('rf-syl-a') && CSS.highlights.get('rf-syl-a').size > 5), 'no syllables');
});
await check('word-by-word stepper', async () => {
  await page.keyboard.press('Alt+Shift+KeyW');
  await page.waitForTimeout(200);
  assert(await shadow(page, '.rf-bar-stepper'), 'no stepper');
  await page.keyboard.press('ArrowRight');
  const word = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-step-word').textContent);
  assert(word.length > 0, 'no word');
  await page.keyboard.press('Escape');
  assert(!(await shadow(page, '.rf-bar-stepper')), 'stepper not closed');
});

console.log('\nPhase 8: Low vision');
await check('text scaling with exact restore', async () => {
  await resetSettings();
  await page.goto(URL_('news.html'));
  const before = await page.$eval('article p', (p) => getComputedStyle(p).fontSize);
  await setSettings((s) => { s.activeProfiles = ['lowVision']; s.profiles.lowVision.fontScale = 1.5; });
  const after = await page.$eval('article p', (p) => getComputedStyle(p).fontSize);
  assert(parseFloat(after) === parseFloat(before) * 1.5, `${before} -> ${after}`);
  await setSettings((s) => { s.activeProfiles = []; });
  const restored = await page.$eval('article p', (p) => [getComputedStyle(p).fontSize, p.getAttribute('style')]);
  assert(restored[0] === before && !restored[1], `restore ${restored}`);
});
await check('yellow-on-black contrast, link highlight, large cursor', async () => {
  await setSettings((s) => { s.activeProfiles = ['lowVision']; s.profiles.lowVision.contrast = 'yb'; });
  const r = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, fg: getComputedStyle(document.querySelector('article p')).color, cur: getComputedStyle(document.body).cursor }));
  assert(r.bg === 'rgb(0, 0, 0)' && r.fg === 'rgb(255, 255, 0)', JSON.stringify(r));
  assert(r.cur.includes('data:image/svg'), 'cursor');
  await page.screenshot({ path: join(shots, 'lowvision-yb-news.png') });
});
await check('magnifier shows the hovered sentence', async () => {
  await setSettings((s) => { s.profiles.lowVision.magnifier = true; });
  const box = await page.locator('article p').first().boundingBox();
  await page.mouse.move(box.x + 50, box.y + 10);
  await page.waitForTimeout(250);
  const t = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-mag')?.textContent || '');
  assert(t.startsWith('City officials'), t.slice(0, 40));
});
await check('image describe button appears on hover', async () => {
  await page.hover('article img');
  await page.waitForTimeout(150);
  assert(await shadow(page, '.rf-imgbtn'), 'no describe button');
});
await check('grayscale filter overlay', async () => {
  await setSettings((s) => { s.profiles.lowVision.grayscale = true; s.profiles.lowVision.magnifier = false; });
  const f = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-filter')?.style.backdropFilter);
  assert(f?.includes('grayscale'), String(f));
});

console.log('\nPhase 9: Fatigue + ESL');
await check('fatigue: sepia page, progress bar', async () => {
  await resetSettings();
  await setSettings((s) => { s.activeProfiles = ['fatigue']; });
  await page.goto(URL_('wiki.html'));
  await page.waitForTimeout(500);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(bg === 'rgb(244, 236, 216)', bg);
  assert(await shadow(page, '.rf-progress'), 'no progress');
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(300);
  const label = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-progress-label').textContent);
  assert(/\d+% · \d+ min left|Finished/.test(label), label);
  await page.screenshot({ path: join(shots, 'fatigue-wiki.png') });
});
await check('fatigue break reminder alarm scheduled', async () => {
  const a = await sw.evaluate(() => chrome.alarms.get('rf-fatigue'));
  assert(a && a.periodInMinutes === 20, JSON.stringify(a));
});
await check('ESL: difficult words marked offline', async () => {
  await setSettings((s) => { s.activeProfiles = ['esl']; s.profiles.esl.level = 'beginner'; });
  await page.waitForTimeout(900);
  const n = await page.evaluate(() => CSS.highlights.get('rf-vocab')?.size || 0);
  assert(n > 3, `marked ${n}`);
});
await check('ESL: word card on double-click', async () => {
  await page.locator('.mw-parser-output p').first().dblclick({ position: { x: 30, y: 8 } });
  await page.waitForTimeout(200);
  assert(await shadow(page, '.rf-wordcard'), 'no word card');
  await page.keyboard.press('Escape');
});

console.log('\nPhase 10: Universal tools');
await check('reader view renders sanitised article', async () => {
  await resetSettings();
  await page.goto(URL_('wiki.html'));
  await page.waitForTimeout(700); // let the content script load settings
  await page.click('h1');
  await page.keyboard.press('Alt+Shift+KeyV');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const d = document.querySelector('readflow-root').shadowRoot.querySelector('.rf-reader-doc'); return d && { p: d.querySelectorAll('p').length, edit: d.textContent.includes('[edit]'), ref: d.textContent.includes('[1]'), scripts: d.querySelectorAll('script,style').length }; });
  assert(r && r.p >= 8 && !r.edit && !r.ref && r.scripts === 0, JSON.stringify(r));
  await page.screenshot({ path: join(shots, 'reader-view.png') });
  await page.keyboard.press('Escape');
});
await check('universal page theme (dark) + font size shortcut', async () => {
  await setSettings((s) => { s.universal.pageTheme = 'dark'; });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(bg === 'rgb(22, 24, 29)', bg);
  const before = await page.$eval('.mw-parser-output p', (p) => parseFloat(getComputedStyle(p).fontSize));
  await page.keyboard.press('Alt+Shift+Equal');
  await page.waitForTimeout(500);
  const after = await page.$eval('.mw-parser-output p', (p) => parseFloat(getComputedStyle(p).fontSize));
  assert(after > before, `${before} -> ${after}`);
});
await check('read aloud: sentence highlight + player bar (if a voice exists)', async () => {
  await resetSettings();
  await page.goto(URL_('wiki.html'));
  const voices = await page.evaluate(() => new Promise((r) => { const v = speechSynthesis.getVoices(); if (v.length) r(v.length); else { speechSynthesis.onvoiceschanged = () => r(speechSynthesis.getVoices().length); setTimeout(() => r(0), 5000); } }));
  await page.keyboard.press('Alt+Shift+KeyP'); // no-op when idle
  await page.evaluate(() => {});
  const p = await ctx.newPage();
  await p.close();
  await page.bringToFront();
  await sw.evaluate(async () => { for (const t of await chrome.tabs.query({ active: true })) chrome.tabs.sendMessage(t.id, { type: 'rf:tts:readPage' }).catch(() => {}); });
  await page.waitForTimeout(1200);
  const ui = await page.evaluate(() => { const r = document.querySelector('readflow-root').shadowRoot; return { bar: !!r.querySelector('.rf-bar'), toast: r.querySelector('.rf-toast-text')?.textContent || '' }; });
  const hl = await page.evaluate(() => CSS.highlights.has('rf-sentence'));
  console.log(`      (headless voices: ${voices}; player: ${ui.bar}; sentence highlight: ${hl}; message: ${ui.toast || '-'})`);
  if (voices) assert(ui.bar && hl, 'voices available but no player/highlight');
  else assert(ui.bar || /voices/.test(ui.toast), 'no player and no clear error');
  await page.keyboard.press('Alt+Shift+KeyX');
});
await check('dynamic content (SPA) gets transformations', async () => {
  await setSettings((s) => { s.universal.fontScale = 1.4; });
  await page.goto(URL_('spa.html'));
  await page.waitForSelector('.late');
  await page.waitForTimeout(700);
  await page.click('#more');
  await page.waitForTimeout(700);
  const sizes = await page.$$eval('.late', (ps) => ps.map((p) => parseFloat(getComputedStyle(p).fontSize)));
  assert(sizes.every((s) => Math.abs(s - 16 * 1.4) < 0.6), sizes.join(','));
});

console.log('\nPhase 11: AI assistant');
await check('selection bubble → panel → consent → stub answer', async () => {
  await resetSettings();
  await page.goto(URL_('wiki.html'));
  await page.waitForTimeout(300);
  const p = page.locator('.mw-parser-output p').first();
  const box = await p.boundingBox();
  await page.mouse.move(box.x + 2, box.y + 6);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, box.y + 30, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  assert(await shadow(page, '.rf-bubble'), 'no bubble');
  await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-bubble button').click());
  assert(await shadow(page, '.rf-panel'), 'no panel');
  await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('[data-action="explain"]').click());
  await page.waitForTimeout(150);
  assert(await shadow(page, '.rf-consent'), 'no consent prompt');
  assert(aiCalls.length === 0, 'sent before consent!');
  await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-consent .rf-btn-primary').click());
  await page.waitForFunction(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-result')?.textContent.includes('stub answer'), null, { timeout: 5000 });
  const txt = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-result').textContent);
  assert(txt.includes('stub answer for: Explain'), txt);
  const sent = aiCalls.at(-1).messages[0].content;
  assert(sent.includes('<selected_text>') && !sent.includes('Navbox link'), 'sent more than the selection');
  await page.screenshot({ path: join(shots, 'assistant-panel.png') });
});
await check('visualize renders a diagram; follow-up keeps context', async () => {
  await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('[data-action="visualize"]').click());
  await page.waitForFunction(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-dg-steps'), null, { timeout: 5000 });
  await page.evaluate(() => { const r = document.querySelector('readflow-root').shadowRoot; r.querySelector('.rf-followup input').value = 'Why is it green?'; r.querySelector('.rf-followup button').click(); });
  await page.waitForFunction(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-turn-q'), null, { timeout: 5000 });
  const last = aiCalls.at(-1).messages;
  assert(last.length >= 3 && last.at(-1).content.includes('Why is it green?'), JSON.stringify(last.map((m) => m.role)));
});
await check('AI errors are shown with retry when the server is down', async () => {
  await setSettings((s) => { s.ai.backendUrl = 'http://127.0.0.1:9'; });
  await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('[data-action="summarize"]').click());
  await page.waitForFunction(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-error'), null, { timeout: 8000 });
  const t = await page.evaluate(() => document.querySelector('readflow-root').shadowRoot.querySelector('.rf-error').textContent);
  assert(t.includes('Cannot reach') && t.includes('Try again'), t);
});
await check('master switch removes everything', async () => {
  await setSettings((s) => { s.ai.backendUrl = 'http://localhost:8787'; s.activeProfiles = ['adhd', 'dyslexia', 'lowVision']; });
  await setSettings((s) => { s.enabled = false; });
  const r = await page.evaluate(() => ({ host: !!document.querySelector('readflow-root'), sheets: document.adoptedStyleSheets.length, styled: document.querySelectorAll('[style*="font-size"]').length, hl: CSS.highlights.size }));
  assert(!r.host && r.sheets === 0 && r.styled === 0 && r.hl === 0, JSON.stringify(r));
});

console.log('\nUI pages');
for (const [name, path, w, h] of [['popup', 'src/popup/index.html', 380, 600], ['options', 'src/options/index.html#adhd', 1280, 900], ['options-lowvision', 'src/options/index.html#lowVision', 1280, 900], ['onboarding', 'src/onboarding/index.html', 1100, 800], ['sidepanel', 'src/sidepanel/index.html', 400, 800]]) {
  await check(`${name} renders without errors`, async () => {
    const errors = [];
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await p.setViewportSize({ width: w, height: h });
    await p.goto(ext(path));
    await p.waitForTimeout(600);
    await p.screenshot({ path: join(shots, `${name}.png`) });
    const filtered = errors.filter((e) => !e.includes('Could not establish connection') && !e.includes('Receiving end'));
    assert(!filtered.length, filtered.join(' | '));
    await p.close();
  });
}
await check('popup profile toggle persists to storage', async () => {
  await setSettings((s) => { s.enabled = true; s.activeProfiles = []; });
  const p = await ctx.newPage();
  await p.goto(ext('src/popup/index.html'));
  await p.getByRole('switch', { name: 'Dyslexia' }).click();
  await p.waitForTimeout(400);
  const active = await sw.evaluate(async () => (await chrome.storage.local.get('rf.settings'))['rf.settings'].activeProfiles);
  assert(active.includes('dyslexia'), JSON.stringify(active));
  await p.close();
});
await check('onboarding flow end to end', async () => {
  await resetSettings();
  const p = await ctx.newPage();
  await p.goto(ext('src/onboarding/index.html'));
  await p.getByRole('button', { name: 'Get started' }).click();
  await p.getByLabel(PROFILE_NEED_ESL).check();
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.getByRole('button', { name: 'Apply and continue' }).click();
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.getByRole('button', { name: 'Open my dashboard' }).click();
  await p.waitForURL(/options/);
  const s = await sw.evaluate(async () => (await chrome.storage.local.get(['rf.settings', 'rf.onboarding'])));
  assert(s['rf.settings'].activeProfiles.join() === 'esl' && s['rf.onboarding'].completed, JSON.stringify(s['rf.onboarding']));
  await p.close();
});

/* ---------- done ---------- */
await ctx.close();
site.close();
ai.close();
rmSync(userDir, { recursive: true, force: true });
const failed = results.filter((r) => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} passed. Screenshots: tests/e2e/screenshots/`);
process.exit(failed.length ? 1 : 0);

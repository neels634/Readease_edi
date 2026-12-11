import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeEffective } from '../../src/shared/effective.js';
import { DEFAULT_SETTINGS } from '../../src/shared/defaults.js';
import { migrate } from '../../src/shared/storage.js';
import { deepMerge, setPath, getPath } from '../../src/shared/deep.js';

const base = () => structuredClone(DEFAULT_SETTINGS);

test('disabled or excluded site yields no transformations', () => {
  const s = base();
  s.enabled = false;
  assert.deepEqual(computeEffective(s), { enabled: false });
  const t = base();
  t.privacy.excludedSites = ['news.example'];
  assert.equal(computeEffective(t, 'news.example').enabled, false);
  assert.equal(computeEffective(t, 'other.example').enabled, true);
});

test('no profiles: only universal defaults, page untouched', () => {
  const e = computeEffective(base());
  assert.equal(e.focus, null);
  assert.equal(e.ruler, null);
  assert.equal(e.colors, null);
  assert.equal(e.typography.fontScale, 1);
  assert.equal(e.links.block, false);
});

test('ADHD and ADD keep independent ruler settings', () => {
  const s = base();
  s.activeProfiles = ['add'];
  assert.equal(computeEffective(s).ruler.mode, 'paragraph');
  s.activeProfiles = ['adhd'];
  assert.equal(computeEffective(s).ruler.mode, 'lines');
  s.profiles.adhd.ruler = false;
  s.activeProfiles = ['adhd', 'add'];
  assert.equal(computeEffective(s).ruler.mode, 'paragraph', 'falls through to ADD ruler');
});

test('link blocking only when a focus profile enables it', () => {
  const s = base();
  s.activeProfiles = ['adhd'];
  assert.equal(computeEffective(s).links.block, false);
  s.profiles.adhd.blockLinks = true;
  assert.equal(computeEffective(s).links.block, true);
});

test('universal font scale multiplies profile scale', () => {
  const s = base();
  s.activeProfiles = ['lowVision'];
  s.universal.fontScale = 1.5;
  assert.equal(computeEffective(s).typography.fontScale, 1.95);
});

test('colour priority: low vision contrast beats dyslexia colours and fatigue sepia', () => {
  const s = base();
  s.activeProfiles = ['dyslexia', 'fatigue', 'lowVision'];
  s.profiles.dyslexia.customColors = true;
  assert.equal(computeEffective(s).colors.scheme, 'dyslexia');
  s.profiles.lowVision.contrast = 'yb';
  const c = computeEffective(s).colors;
  assert.equal(c.scheme, 'yb');
  assert.equal(c.fg, '#ffff00');
  s.profiles.lowVision.contrast = 'off';
  s.profiles.dyslexia.customColors = false;
  assert.equal(computeEffective(s).colors.scheme, 'sepia');
});

test('dyslexia typography and syllables', () => {
  const s = base();
  s.activeProfiles = ['dyslexia'];
  s.profiles.dyslexia.syllableHighlight = true;
  const e = computeEffective(s);
  assert.match(e.typography.fontFamily, /OpenDyslexic/);
  assert.equal(e.typography.leftAlign, true);
  assert.equal(e.syllables, true);
  assert.equal(e.sentenceHover, true);
});

test('ESL sets vocabulary level and speech rate', () => {
  const s = base();
  s.activeProfiles = ['esl'];
  s.profiles.esl.level = 'beginner';
  const e = computeEffective(s);
  assert.deepEqual(e.vocab, { level: 'beginner' });
  assert.equal(e.speech.rate, s.profiles.esl.speechRate);
});

test('fatigue: brightness, warmth, progress', () => {
  const s = base();
  s.activeProfiles = ['fatigue'];
  const e = computeEffective(s);
  assert.equal(e.overlay.brightness, 0.92);
  assert.ok(e.overlay.warmth > 0);
  assert.equal(e.progress, true);
});

test('migrate fills new keys and drops unknown profiles', () => {
  const m = migrate({ enabled: false, activeProfiles: ['adhd', 'bogus'], profiles: { adhd: { ruler: false } } });
  assert.equal(m.enabled, false);
  assert.deepEqual(m.activeProfiles, ['adhd']);
  assert.equal(m.profiles.adhd.ruler, false);
  assert.equal(m.profiles.adhd.hideAds, true);
  assert.ok(m.speech);
});

test('deep helpers', () => {
  const o = { a: { b: 1, c: [1] } };
  const n = setPath(o, 'a.b', 2);
  assert.equal(o.a.b, 1);
  assert.equal(getPath(n, 'a.b'), 2);
  assert.deepEqual(deepMerge(o, { a: { c: [2] } }).a.c, [2]);
});

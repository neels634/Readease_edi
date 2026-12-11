import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSyllables, countSyllables } from '../../src/utils/syllables.js';

test('syllable splits preserve the word', () => {
  for (const w of ['photosynthesis', 'information', 'reading', 'Wikipedia', 'computer', 'butterfly', 'accessible']) {
    assert.equal(splitSyllables(w).join(''), w);
  }
});

test('reasonable syllable counts', () => {
  assert.equal(countSyllables('cat'), 1);
  assert.equal(countSyllables('make'), 1);
  assert.equal(countSyllables('table'), 2);
  assert.equal(countSyllables('computer'), 3);
  assert.equal(countSyllables('information'), 4);
});

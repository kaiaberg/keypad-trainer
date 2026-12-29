import test from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../practice.js';
import WORDS from '../words.js';
import { LETTERS } from '../mapping.js';

test('word list is clean and covers every level and letter', () => {
  assert.deepEqual(WORDS.filter((w) => !/^[a-z]{3,8}$/.test(w)), []);
  assert.deepEqual(WORDS.filter((w, i) => WORDS.indexOf(w) !== i), []);
  for (let n = p.MIN_LEVEL; n <= p.MAX_LEVEL; n++) {
    assert.ok(WORDS.filter((w) => w.length === n).length >= 50, `length ${n}`);
  }
  for (const l of LETTERS) assert.ok(WORDS.some((w) => w.includes(l)), l);
});

test('fast answers master a letter, slow ones level off, mistakes set it back', () => {
  let fast = 0, slow = 0;
  for (let i = 0; i < 20; i++) {
    fast = p.nextScore(fast, { correct: true, ms: 500, slowMs: 2000 });
    slow = p.nextScore(slow, { correct: true, ms: 5000, slowMs: 2000 });
  }
  assert.ok(fast > 0.95);
  assert.ok(slow > 0.55 && slow <= 0.6);
  assert.equal(p.nextScore(0.8, { correct: false }), 0.4);
});

test('hints fade with the weakest letter on the key', () => {
  const { letters } = p.loadState();
  Object.assign(letters, { a: 1, b: 1, c: 0.2 });
  assert.equal(p.keyScore(letters, '2'), 0.2);
  assert.equal(p.keyScore(letters, '1'), 0);
  assert.equal(p.hintOpacity('auto', 0.2), 1);
  assert.equal(p.hintOpacity('auto', 0.9), 0);
  assert.equal(p.hintOpacity('show', 1), 1);
  assert.equal(p.hintOpacity('hide', 0), 0);
});

test('weak letters come up more often and never twice in a row', () => {
  const scores = { a: 1, b: 0, c: 1 };
  const count = { a: 0, b: 0, c: 0 };
  let previous;
  for (let i = 0; i < 2000; i++) {
    const next = p.pickByScore(scores, previous);
    assert.notEqual(next, previous);
    count[previous = next]++;
  }
  assert.ok(count.b > count.a && count.b > count.c);
});

test('words follow the level, plus custom words of any length', () => {
  const state = p.loadState({ level: 5, customWords: ['incredible'] });
  const seen = new Set();
  for (let i = 0; i < 3000; i++) seen.add(p.pickWord(state, WORDS, state.customWords));
  assert.ok(seen.has('incredible'));
  seen.delete('incredible');
  assert.deepEqual([...new Set([...seen].map((w) => w.length))].sort(), [4, 5]);
});

test('level rises after a run of clean words and stops at the maximum', () => {
  let s = { level: 3, cleanWords: 0 };
  for (let i = 0; i < 3; i++) s = p.finishWord(s, 0);
  assert.deepEqual(p.finishWord(s, 1), { level: 3, cleanWords: 0 });
  assert.deepEqual(p.finishWord(s, 0), { level: 4, cleanWords: 0 });
  assert.equal(p.finishWord({ level: 8, cleanWords: 3 }, 0).level, 8);
});

test('keypad and number row progress are kept apart', () => {
  // Saved before the number row existed: keypad progress survives, the row starts fresh.
  const old = p.loadState({ letters: { a: 0.9 }, level: 6 });
  assert.equal(old.letters.a, 0.9);
  assert.equal(old.level, 6);
  assert.equal(old.row.letters.a, 0);
  assert.equal(old.row.level, 3);
  assert.equal(old.layout, 'pad');
  const row = p.loadState({ layout: 'row', row: { letters: { b: 0.5 }, level: 4, cleanWords: 2 } });
  assert.equal(row.row.letters.b, 0.5);
  assert.equal(row.row.level, 4);
  assert.equal(row.row.cleanWords, 2);
  assert.equal(row.letters.b, 0);
  assert.equal(row.layout, 'row');
});

test('malformed saved state falls back to defaults', () => {
  const clean = p.loadState();
  for (const bad of [null, 'x', 5, { letters: { a: 9 }, level: 'q', hints: 1, customWords: 3, row: 7, layout: 'x' }]) {
    assert.deepEqual(p.loadState(bad), clean);
  }
  assert.equal(p.loadState({ level: 99 }).level, 8);
});

test('custom words are tidied', () => {
  assert.deepEqual(p.parseWords("Café, dog dog\nit's 123"), ['cafe', 'dog', 'its']);
});

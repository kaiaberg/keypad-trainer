import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, LETTERS, convert, digitFor } from '../mapping.js';

const digits = (text) => convert(text).map((w) => w.map((c) => c.digit).join('')).join(' ');

test('every letter sits on exactly one key', () => {
  assert.equal(Object.values(KEYS).join(''), LETTERS);
  assert.deepEqual(Object.keys(KEYS), ['2', '3', '4', '5', '6', '7', '8', '9']);
  assert.equal(digitFor('S'), '7');
  assert.equal(digitFor('z'), '9');
  assert.equal(digitFor('!'), null);
});

test('converts words to digits', () => {
  assert.equal(digits('Hello'), '43556');
  assert.equal(digits('hello world'), '43556 96753');
  assert.equal(digits('good'), digits('home'));
});

test('digits list every letter they could be', () => {
  const letters = (text) => convert(text)[0].map((c) => c.letters);
  assert.deepEqual(letters('27'), ['abc', 'pqrs']);
  assert.deepEqual(letters('10'), ['', '']);
  assert.deepEqual(letters('Hi5'), ['h', 'i', 'jkl']);
});

test('handles accents, punctuation, digits and empty input', () => {
  assert.equal(digits('Café'), '2233');
  assert.equal(digits('smørbrød'), '76672763');
  assert.equal(digits("don't stop!"), '3668 7867');
  assert.equal(digits('abc 10'), '222 10');
  assert.deepEqual(convert('  !? '), []);
});

import { KEYS, LETTERS, convert, digitFor } from './mapping.js';
import * as practice from './practice.js';
import WORDS from './words.js';

const STORAGE_KEY = 'keypad-trainer';
const SLOW_MS = { letters: 2500, words: 2000, reverse: 5000 };
const READING_MS = 1000; // extra time for the first letter of a word
const TITLES = {
  convert: 'Words and digits',
  letters: 'Which key is it on?',
  words: 'Spell it in digits',
  reverse: 'Which letters are on it?',
};
const HINT_LABELS = { auto: 'Letters: fading', show: 'Letters: shown', hide: 'Letters: hidden' };

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// ---- Saved state ----

function read() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private browsing */ }
}
let state = practice.loadState(read());
if (!TITLES[state.mode]) state.mode = 'convert';

/** Whether digits are answered on a plain number row, with no letters. */
const onRow = () => state.layout === 'row' && (state.mode === 'letters' || state.mode === 'words');
/** Letter scores and word level for the layout in use. */
const track = () => (onRow() ? state.row : state);

// ---- Current question ----

let target = '';      // a letter, a word or a digit, depending on the mode
let position = 0;     // how far into the word
let missed = false;   // a wrong tap since the last right one
let mistakes = 0;     // letters missed in this question
let found = new Set(); // letters found in Reverse
let finished = false; // showing a completed answer
let startedAt = 0;
let timer;

// ---- Building the pads ----

const keys = {};
for (const digit of '1234567890') {
  const key = el('button', { type: 'button', className: 'key' },
    el('b', { textContent: digit }),
    el('small', { textContent: (KEYS[digit] ?? '').toUpperCase() }));
  key.dataset.digit = digit;
  key.addEventListener('click', () => tapDigit(digit));
  keys[digit] = key;
  $('keypad').append(key);
}
const tiles = {};
for (const letter of LETTERS) {
  tiles[letter] = el('button', { type: 'button', textContent: letter.toUpperCase() });
  tiles[letter].addEventListener('click', () => tapLetter(letter));
  $('alphabet').append(tiles[letter]);
}

function clearWrong() {
  for (const node of document.querySelectorAll('.wrong')) node.classList.remove('wrong');
}
function animate(node, name) {
  clearWrong();
  node.classList.remove('hit', 'wrong');
  void node.offsetWidth; // restart the animation
  node.classList.add(name);
  if (name === 'wrong') navigator.vibrate?.(60);
}

// ---- Drawing ----

function drawKeys() {
  const row = onRow();
  $('keypad').classList.toggle('number-row', row);
  for (const [digit, key] of Object.entries(keys)) {
    const score = practice.keyScore(track().letters, digit);
    const answering = missed && !finished && digit === currentDigit();
    const opacity = state.mode === 'convert' || answering ? 1 : practice.hintOpacity(state.hints, score);
    key.style.setProperty('--mastery', Math.round(score * 100));
    key.querySelector('small').style.opacity = opacity;
    key.classList.toggle('answer', answering);
    key.classList.remove('used', 'last');
    const letters = KEYS[digit] && opacity > 0 && !row ? `, ${[...KEYS[digit].toUpperCase()].join(' ')}` : '';
    key.setAttribute('aria-label', digit + letters);
  }
}

const convertedDigits = () =>
  convert($('text').value).map((word) => word.map((c) => c.digit).join('')).join(' ');

function drawConversion() {
  const words = convert($('text').value);
  $('copy').disabled = !$('text').value;
  $('copy-digits').disabled = !words.length;
  for (const button of document.querySelectorAll('.copy')) button.classList.remove('copied');
  // Digits can stand for several letters, which are stacked in a column.
  const stacked = words.flat().some(({ letters }) => letters.length > 1);
  $('output').classList.toggle('stacked', stacked);
  $('output').replaceChildren(...words.map((word) =>
    el('div', { className: 'word' }, ...word.map(({ letters, digit }) =>
      el('div', { className: 'pair' },
        el('small', {}, ...[...letters].map((l) => el('span', { textContent: l }))),
        el('b', { textContent: digit }))))));
  $('output').scrollTop = $('output').scrollHeight;
  drawKeys();
  const digits = words.flat().map((c) => c.digit);
  for (const digit of digits) keys[digit].classList.add('used');
  if (digits.length) keys[digits.at(-1)].classList.add('last');
}

function drawQuestion() {
  const { mode } = state;
  $('prompt').classList.toggle('single', mode !== 'words');
  $('prompt').style.setProperty('--length', target.length);
  $('prompt').replaceChildren(...[...target].map((char, i) => el('span', {
    textContent: char,
    className: mode !== 'words' || i === position ? 'current' : i < position ? 'done' : '',
  })));
  $('slots').hidden = mode === 'letters';
  if (mode === 'reverse') {
    $('slots').replaceChildren(...[...KEYS[target]].map((l) =>
      el('i', { textContent: found.has(l) ? l : '' })));
    for (const [letter, tile] of Object.entries(tiles)) tile.classList.toggle('found', found.has(letter));
  }
  drawKeys();
}

function draw() {
  const { mode } = state;
  document.body.className = mode;
  const hasLayouts = mode === 'letters' || mode === 'words';
  $('title').textContent = TITLES[mode];
  $('title').classList.toggle('sr-only', hasLayouts);
  $('layout').hidden = !hasLayouts;
  for (const button of $('layout').children) {
    button.setAttribute('aria-pressed', button.dataset.layout === state.layout);
  }
  $('convert').hidden = mode !== 'convert';
  $('question').hidden = mode === 'convert';
  $('keypad').hidden = mode === 'reverse';
  $('alphabet').hidden = mode !== 'reverse';
  $('hints').textContent = HINT_LABELS[state.hints];
  $('hints').hidden = !hasLayouts || onRow();
  $('skip').textContent = mode === 'convert' ? 'Clear' : 'Skip';
  $('delete').hidden = mode !== 'convert';
  for (const button of document.querySelectorAll('nav button')) {
    if (button.dataset.mode === mode) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if (mode === 'convert') drawConversion();
  else drawQuestion();
}

// ---- Asking and answering ----

function ask() {
  clearTimeout(timer);
  clearWrong();
  const previous = target;
  position = 0;
  mistakes = 0;
  missed = false;
  finished = false;
  found = new Set();
  target = '';
  if (state.mode === 'letters') target = practice.pickByScore(track().letters, previous);
  if (state.mode === 'reverse') target = practice.pickByScore(state.digits, previous);
  if (state.mode === 'words') {
    target = practice.pickWord(track(), WORDS, state.customWords, previous);
    $('slots').replaceChildren(...[...target].map(() => el('i')));
  }
  startedAt = performance.now();
  if (target) $('status').textContent = target;
  draw();
}

const currentDigit = () =>
  state.mode === 'letters' || state.mode === 'words' ? digitFor(target[position] ?? '') : null;

function grade(scores, name, slowMs) {
  // A missed answer was already marked down at the wrong tap.
  if (!missed) {
    scores[name] = practice.nextScore(scores[name], {
      correct: true, ms: performance.now() - startedAt, slowMs,
    });
  }
}

function miss(scores, name, node, message) {
  if (!missed) {
    scores[name] = practice.nextScore(scores[name], { correct: false });
    mistakes++;
  }
  missed = true;
  animate(node, 'wrong');
  $('status').textContent = message;
  save();
}

function tapDigit(digit) {
  if (state.mode === 'convert') {
    const field = $('text');
    if (field.value.length < field.maxLength) field.value += digit;
    drawConversion();
    animate(keys[digit], 'hit');
    return;
  }
  if (finished || !currentDigit()) return;
  const letter = target[position];
  if (digit !== currentDigit()) {
    miss(track().letters, letter, keys[digit], `No, ${letter} is on ${currentDigit()}`);
    drawKeys();
    return;
  }
  const inWord = state.mode === 'words';
  grade(track().letters, letter, SLOW_MS[state.mode] + (inWord && position === 0 ? READING_MS : 0));
  animate(keys[digit], 'hit');
  if (inWord) {
    const slot = $('slots').children[position];
    slot.textContent = digit;
    slot.classList.toggle('missed', missed);
  }
  position++;
  missed = false;
  startedAt = performance.now();
  if (position < target.length) {
    drawQuestion();
  } else if (inWord) {
    finished = true;
    Object.assign(track(), practice.finishWord(track(), mistakes));
    drawQuestion();
    timer = setTimeout(ask, 900); // leave time to look at the digits
  } else {
    ask();
  }
  save();
}

function tapLetter(letter) {
  if (finished || state.mode !== 'reverse' || found.has(letter)) return;
  if (digitFor(letter) !== target) {
    miss(state.digits, target, tiles[letter], `No, ${letter} is on ${digitFor(letter)}`);
    return;
  }
  found.add(letter);
  if (found.size === KEYS[target].length) {
    grade(state.digits, target, SLOW_MS.reverse);
    finished = true;
    timer = setTimeout(ask, 700);
    save();
  }
  drawQuestion();
}

// ---- Controls ----

for (const button of document.querySelectorAll('nav button')) {
  button.addEventListener('click', () => {
    state.mode = button.dataset.mode;
    save();
    ask();
  });
}
for (const button of $('layout').children) {
  button.addEventListener('click', () => {
    state.layout = button.dataset.layout;
    save();
    ask();
  });
}
$('hints').addEventListener('click', () => {
  const modes = practice.HINT_MODES;
  state.hints = modes[(modes.indexOf(state.hints) + 1) % modes.length];
  save();
  draw();
});
$('skip').addEventListener('click', () => {
  if (state.mode === 'convert') $('text').value = '';
  ask();
});
// Tapping a key must not close the on-screen keyboard: the layout would jump
// under the finger and the tap would be lost.
for (const id of ['keypad', 'copy', 'copy-digits']) {
  $(id).addEventListener('mousedown', (e) => e.preventDefault());
}
const COPY_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <g class="icon-copy"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5.5 15A1.5 1.5 0 0 1 4 13.5V6.5A2.5 2.5 0 0 1 6.5 4H13.5A1.5 1.5 0 0 1 15 5.5"/></g>
  <path class="icon-done" d="M5 12.5l4.5 4.5L19 7.5"/>
</svg>`;
function setUpCopy(button, getText, onRefused) {
  let copiedTimer;
  button.innerHTML = COPY_ICON;
  button.addEventListener('click', async () => {
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      onRefused();
      $('status').textContent = 'Could not copy';
      return;
    }
    $('status').textContent = 'Copied';
    if (getText() !== text) return; // edited meanwhile
    button.classList.add('copied');
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => button.classList.remove('copied'), 1500);
  });
}
// If copying is refused, leave the text ready to copy by hand, or shake the button.
setUpCopy($('copy'), () => $('text').value, () => $('text').select());
setUpCopy($('copy-digits'), convertedDigits, () => animate($('copy-digits'), 'wrong'));
$('delete').addEventListener('click', () => {
  $('text').value = [...$('text').value].slice(0, -1).join('');
  drawConversion();
});
$('text').addEventListener('input', drawConversion);
$('text').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });

$('open-settings').addEventListener('click', () => {
  $('custom').value = state.customWords.join(' ');
  $('settings').showModal();
});
$('custom').addEventListener('input', () => {
  state.customWords = practice.parseWords($('custom').value);
  save();
});
$('settings').addEventListener('close', ask);
$('reset').addEventListener('click', () => {
  if (!confirm('Reset your progress? Your own words are kept.')) return;
  const { customWords, hints, mode, layout } = state;
  state = practice.loadState({ customWords, hints, mode, layout });
  save();
  draw();
});

// Physical keyboards, for practising on a computer
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || $('settings').open || state.mode === 'convert') return;
  if (/^[0-9]$/.test(e.key)) tapDigit(e.key);
  else if (/^[a-z]$/i.test(e.key)) tapLetter(e.key.toLowerCase());
});

// Time spent away from the page is not thinking time.
document.addEventListener('visibilitychange', () => { startedAt = performance.now(); });

// iOS lays the keyboard over the page, so fit the app to what stays visible.
const viewport = window.visualViewport;
function fit() {
  const typing = document.activeElement === $('text') && viewport && viewport.height < window.innerHeight - 120;
  $('app').classList.toggle('typing', Boolean(typing));
  if (typing) $('app').style.setProperty('--app-height', `${viewport.height}px`);
  else $('app').style.removeProperty('--app-height');
  $('app').style.transform = typing ? `translateY(${viewport.offsetTop}px)` : '';
}
viewport?.addEventListener('resize', fit);
viewport?.addEventListener('scroll', fit);
$('text').addEventListener('blur', fit);

ask();

navigator.serviceWorker?.register('sw.js').catch(() => { /* updates then just arrive later */ });

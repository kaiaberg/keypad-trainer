// Practice logic, kept free of the DOM so it can be tested.
import { KEYS, LETTERS, normalise } from './mapping.js';

export const MIN_LEVEL = 3;
export const MAX_LEVEL = 8;
export const CLEAN_WORDS_TO_LEVEL_UP = 4;
export const MAX_CUSTOM_LENGTH = 14;
const HINT_FADES_FROM = 0.4;
const HINT_GONE_AT = 0.8;

export const HINT_MODES = ['auto', 'show', 'hide'];
export const LAYOUTS = ['pad', 'row'];

const isFraction = (v) => typeof v === 'number' && v >= 0 && v <= 1;

/** Build a valid state from whatever was stored, ignoring anything malformed. */
export function loadState(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const scores = (names, from) =>
    Object.fromEntries(names.map((n) => [n, isFraction(from?.[n]) ? from[n] : 0]));
  const track = (t) => ({
    letters: scores([...LETTERS], t?.letters),
    level: Number.isInteger(t?.level) ? Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, t.level)) : MIN_LEVEL,
    cleanWords: Number.isInteger(t?.cleanWords) && t.cleanWords > 0 ? t.cleanWords : 0,
  });
  return {
    ...track(s), // progress on the keypad
    row: track(s.row), // progress on the number row, a separate skill
    digits: scores(Object.keys(KEYS), s.digits),
    layout: LAYOUTS.includes(s.layout) ? s.layout : 'pad',
    hints: HINT_MODES.includes(s.hints) ? s.hints : 'auto',
    customWords: Array.isArray(s.customWords) ? parseWords(s.customWords.join(' ')) : [],
    mode: typeof s.mode === 'string' ? s.mode : 'convert',
  };
}

/** New score (0–1) after an answer. Slow correct answers level off at 0.6. */
export function nextScore(score, { correct, ms, slowMs }) {
  if (!correct) return score * 0.5;
  const target = ms <= slowMs ? 1 : Math.max(score, 0.6);
  return score + (target - score) * 0.35;
}

/** A key is known only as well as its weakest letter. */
export const keyScore = (letters, digit) =>
  KEYS[digit] ? Math.min(...[...KEYS[digit]].map((l) => letters[l])) : 0;

/** How visible a key's letters should be, from 1 (fully) to 0 (hidden). */
export function hintOpacity(hints, score) {
  if (hints === 'show') return 1;
  if (hints === 'hide') return 0;
  const faded = (score - HINT_FADES_FROM) / (HINT_GONE_AT - HINT_FADES_FROM);
  return 1 - Math.min(1, Math.max(0, faded));
}

/** Pick an item at random, favouring heavier ones and never repeating `previous`. */
export function pickWeighted(items, weightOf, previous, random = Math.random) {
  const pool = items.length > 1 ? items.filter((i) => i !== previous) : items;
  const weights = pool.map(weightOf);
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool.at(-1);
}

/** Weak items come up often; known ones still return now and then. */
export const pickByScore = (scores, previous, random) =>
  pickWeighted(Object.keys(scores), (k) => 1.08 - scores[k], previous, random);

export function pickWord({ level, letters }, words, customWords, previous, random) {
  const custom = new Set(customWords);
  const pool = [...new Set([
    ...words.filter((w) => w.length === level || w.length === level - 1),
    ...custom,
  ])];
  const weight = (w) => {
    const weakness = [...w].reduce((sum, l) => sum + 1.08 - letters[l], 0) / w.length;
    return weakness * (custom.has(w) ? 3 : w.length === level ? 2 : 1);
  };
  return pickWeighted(pool, weight, previous, random);
}

/** Words get longer after a run of words without mistakes. */
export function finishWord({ level, cleanWords }, mistakes) {
  if (mistakes) return { level, cleanWords: 0 };
  if (cleanWords + 1 < CLEAN_WORDS_TO_LEVEL_UP) return { level, cleanWords: cleanWords + 1 };
  return { level: Math.min(MAX_LEVEL, level + 1), cleanWords: 0 };
}

export function parseWords(text) {
  return [...new Set(
    normalise(text)
      .split(/[\s,;]+/)
      .map((w) => w.replace(/[^a-z]/g, '').slice(0, MAX_CUSTOM_LENGTH))
      .filter(Boolean),
  )];
}

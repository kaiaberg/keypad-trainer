// The letters printed on a phone keypad. 1 and 0 have none.
export const KEYS = {
  2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl',
  6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz',
};
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

const DIGIT_OF = {};
for (const [digit, letters] of Object.entries(KEYS)) {
  for (const letter of letters) DIGIT_OF[letter] = digit;
}

// Letters that Unicode does not split into a base letter plus an accent.
const SPECIAL = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

export const digitFor = (letter) => DIGIT_OF[letter.toLowerCase()] ?? null;

/** Lowercase, and reduce accented letters to their base letters. */
export function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[ßæœøłđðþı]/g, (c) => SPECIAL[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

/**
 * Convert text to digits, one array per word: [[{ digit, letters }, …], …].
 * A letter gives itself as `letters`; a digit gives every letter it could be.
 * Punctuation is dropped.
 */
export function convert(text) {
  return normalise(text)
    .split(/\s+/)
    .map((word) =>
      [...word]
        .filter((c) => /[a-z0-9]/.test(c))
        .map((char) => {
          const digit = digitFor(char);
          return digit ? { digit, letters: char } : { digit: char, letters: KEYS[char] ?? '' };
        }))
    .filter((word) => word.length);
}

# Keypad Trainer

Learn which letters live on which phone keypad digit, until you can spell words as numbers without looking.

**Try it: https://kaiaberg.github.io/keypad-trainer/**

| 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|
| ABC | DEF | GHI | JKL | MNO | PQRS | TUV | WXYZ |

## Modes

- **Convert**: type a word to see its digits, or tap digits to see every letter each one could be. You can mix both.
- **Letters**: see a letter, tap its key.
- **Words**: see a word, tap it out. Words get longer after four in a row without mistakes.
- **Number row**: a switch in Letters and Words that swaps the keypad for a plain row of digits with no letters, for when you only have a standard keyboard. It keeps its own progress and word level.
- **Reverse**: see a digit, pick its letters.

The letters on each key fade as you learn them and return if you slip. The ring around a key (or the bar under it, on the number row) shows how well you know it. Letters you miss or answer slowly come up more often.

Progress and your own words are stored only in your browser.

## Development

Plain HTML, CSS and JavaScript: no dependencies and no build step.

```sh
python3 -m http.server   # then open http://localhost:8000
npm test                 # needs Node.js
```

The app is hosted with GitHub Pages, from the root of the `main` branch.

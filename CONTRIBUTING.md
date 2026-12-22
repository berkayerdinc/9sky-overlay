# Contributing

Thanks for helping. Bug reports, translations and pull requests are welcome, in English or Turkish.

## Start

```bash
npm install
npm start
npm test
```

Each folder in `src/features` is one page of the menu and loads by itself: read [src/features/README.md](src/features/README.md) first.

## Rules that can't be bent

1. **No requests with the player's account.** Prices and searches never carry a cookie. `test/noaccount.test.mjs` checks it.
2. **One press, one action.** A key or button never sends more than one command to the game, and nothing runs by itself.
3. **No reading of the game's memory**, only its log file and the text the player copies.

## Pull requests

- One change per pull request, with a line about why. For a bigger change, open an issue first.
- `npm test` has to pass. For a wrong price or a misread item, add the item text to `test/fixtures/items`.
- Every text in the interface exists in Turkish and English (`T("…")` plus its `EN` line).
- By sending a change you agree that it is published under GPL-3.0.

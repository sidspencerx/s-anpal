# s-anpal

An English anagram generator. Type a word or phrase and see every English word
or phrase that uses all of its letters exactly once. Phrases can join two
dictionary words, or up to four common words. A smaller palindrome check sits
beside it: it tests whether the input reads the same both ways.

Two-word phrases use the full dictionary. Three- and four-word phrases use only
the common word list, because the full list produces far too many noisy groups.
Generated phrases run on inputs of 8 to 16 letters, and the search has no hidden
cut-off: every phrase those words can spell is listed. A 16-letter input usually
answers in a few hundred milliseconds; a dense input that spells tens of
thousands of phrases can take about a second.

Plain HTML, CSS and JavaScript with Vite's live reload. No framework, accounts,
database or external services are needed.

## Run locally

```sh
bun install
bun run dev
```

Open the URL printed by Vite. The server binds to `0.0.0.0` so it also works
in a Freebuff Cloud preview.

## Layout

- `index.html` — page content, title and description.
- `src/style.css` — styles, colors and typography.
- `src/main.js` — browser behavior and the stylesheet import.
- `src/generate.js` — the anagram and palindrome logic, with no DOM code.
- `src/lexicon.js` — letter indexes over the bundled word lists.
- `src/data/` — the lexicon, word and phrase lists.
- `public/anagram-words.txt` — the large word list fetched after the first paint.
- `tests/` — the automated test suite.

## Test

```sh
bun test
```

Bun's built-in test runner needs no extra packages. The suite covers the
letter-play logic, the letter indexes, the word and phrase data files, the
deploy worker and the element ids that `index.html` must keep for `main.js`.

## Build and publish

```sh
bun run build
bun run preview
```

The build produces `dist/`. When the user asks to publish on Freebuff Sites,
use `sites_deploy` with `deploy.json`. Its tiny `worker/index.js` serves the
built assets through the platform's `ASSETS` binding. No integrations or
secrets are required. Other static hosts can serve `dist/` directly.

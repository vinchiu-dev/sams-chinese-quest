---
name: sams-quest-app-dev
description: Change the code of Sam's Chinese Quest (index.html) - new math sets, new game modes, Car Mode, layout and display fixes, bugs. Use for any edit to index.html. Content-only changes (new Chinese lessons, English words) use sams-quest-content instead.
---

# Changing the app code (index.html)

Read `AGENTS.md` at the repo root first: architecture, data shapes, the sync/token
rules and Vin's display rules are there and all apply here.

## Procedure

1. `git fetch origin && git checkout main && git pull --rebase`. Never edit from memory
   or an old copy; other agents and Vin change this file.
2. Find the right section by its `// =====` banner or component name, not by line number.
3. Make the smallest change. Match the existing style: function components with hooks
   from `React`, inline style objects using the palette `C`, no imports, no new libraries.
4. Keep the two load fixes (no `data-type="script"` on the babel tag; the `mountApp()`
   retry wrapper).
5. `bash tools/validate_app.sh .` must print `compile: OK` and `render: OK`, no runtime errors.
6. Exercise the screen you changed in a real browser (see "Browser testing" below).
7. Commit (`Math: …`, `Car Mode: …`, `English: …`, `Chinese games: …`), `git pull --rebase`,
   `git push origin main`.
8. `bash tools/deploy_check.sh <sha> index.html` (or confirm the Pages Actions run
   succeeded). Then tell Vin what changed, one sentence per new button, and to reload.

## Recipes

**New math set.** Add an entry to `MATH_SETS` with a dated comment:
```js
// --- Dec 6: Vin asked for ... ---
{ id: "sub5", title: "Take away from 5", emoji: "🍪", op: "-", a: [0,5], b: [0,5], group: "Add & subtract" },
```
Use ranges for plain sweeps, or a `gen` already handled in `factsFor`
(`bond`, `double`, `neardouble`, `plusN`, `big59`). A new generator means a new branch
in `factsFor` that returns facts with the same key format (`math:<op>:<a>:<b>`).
Use an existing `group` unless Vin asks for a new section. Never rename an existing
set id or change existing fact keys.

**New game mode.** Copy the closest existing game (e.g. `EnQuiz`, `MathQuick`) as a
starting point. It must: show a `TopicTag` with the item's source; use the shared
daily-goal / chips / sound helpers like its siblings; record misses into the existing
tricky/missed piles rather than a new pile; and be reachable from the existing
picker/menu, not a new top-level button. Math problems use `VerticalProblem`.

**Car Mode.** Speech goes through `carSpeak(text, lang)` (promise, with a timeout so a
lost `onend` never hangs). Keep the tap/timeout semantics: tap before the timer = take
off the pile; timeout = put on the pile. Car Mode drills whatever is picked on the menu.

**New synced setting or progress field.** Add it with a default to `SYNC_KEYS`; if it's
written outside React state, call `bumpProgress()` after writing. Never sync a partial
payload. Never change `PROGRESS_BRANCH`.

## Browser testing

- Serve the repo: `python3 -m http.server 8000`, open `http://localhost:8000/` at
  phone width (~390 px). Clear the `samquest_` localStorage keys for a clean state.
  Don't open it with a `#sync=` link while testing.
- Car Mode / Car Spelling: stub `speechSynthesis` so utterances end quickly (call
  `onend` after ~20 ms), or just check the flow advances.
- If unpkg.com is unreachable in your environment (some sandboxes block it), install
  `react@18`, `react-dom@18`, `@babel/standalone` locally and route the three unpkg
  URLs to the local UMD files in your browser automation. Block `api.github.com` in
  tests so you never write to Sam's real progress.

## Don't (unless Vin asks)

- Migrate to a build step / precompiled bundle (a known, flagged idea).
- Add separate "Missed only" / "Starred only" buttons.
- Touch `progress.json`, `dict/`, or other branches.

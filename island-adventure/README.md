# Sam's Island Adventure

A 3D island game for Sam. He runs, jumps and feeds "gulper" monsters the right answer, frees the animals and builds his own island.
Math, Chinese and spelling are mixed. Linked from the card on the three subject homes; address `/island-adventure/`.

Vin asked for it on Dec 29, 2026: a version of Wildblocks with Sam as the hero, filled from this repo by itself, that works well on an iPad.

## Where it comes from

Based on **Wildblocks** by Brandon Turner, `a-better-life/wildblocks` at commit `8bcd299` (Dec 28, 2026), MIT license, see `LICENSE`.
Textures, fonts and three.js: `assets/CREDITS.md` and `licenses/`. That list names scripts in `test/` and `art/`; they are in the original repo only.
The big landmarks (`assets/kit/land_*.glb`) were made by the original author with an AI 3D tool and are not CC0.

Left out on purpose: the "school" lessons, the AI teacher, the server code (`api/`) and the family account. This copy talks to no server except SamSync.

## Where the questions come from

Read again each time the game starts, so a new lesson or reading needs no change here.

| Subject | Source |
|---|---|
| Math | Wildblocks' own skill map, plus (about 4 in 10) what the app says he needs: `math_missed`, wrong or slow facts of the last 14 days in the Activity Log, Make-10 families that are not fast yet, the sets picked for Car Mode, `weeklyFocus` in `knowledge-trees/data.json` |
| Chinese | `vocab.json` (newest six lessons and picked lessons first), starred and typed-in words, the Chinese word of the newest readings. Pinyin and English only, characters are only for the voice |
| Spelling | the Word Bank box of the newest and the unread readings, explained by `words-en.json`; older reading words for review |

Every subject has its own level. Four clean, quick answers in a row: one up. Two misses in the last three: one down. Slower than 15 seconds or timed out
counts as trouble: no level up, and the question comes back a few questions later. The small grey line on each card says where the question is from.

## Files we added or changed

- `js/sam/content.js` reads the repo's files, `focus.js` maps the app's math records to the skill map, `bank.js` levels and word choice,
  `words.js` builds word questions, `cards.js` draws them, `brain.js` joins the three subjects, `progress.js` progress and log, `pack.js` packs and joins saves.
- `css/sam.css` everything visual we added, only with values from `../design-tokens.css`.
- Changed from the original: `js/models.js` (Sam), `core.js` (thumb stick, camera), `stage.js`, `screens.js`, `save.js`, `ui.js`, `main.js`, `audio.js`, `foes.js`, `gfx.js`, `turn.js`. All other files in `js/` are as they were.
- Loading pictures (`assets/sky/loading_*.webp`, small copies inside `index.html`) and icons are photos of the game with Sam in it. Take new ones if his look changes.

## Progress

- Every answer: `samquest_srs` (same keys and same rule as the app) and the Activity Log as game `island-adventure`.
- The saved game is one record in `samquest_srs`, called `island:save`. It travels with the normal SamSync progress, so nothing in the backend changed.
  Not signed in: the game is kept on that device only.
- `js/sam/progress.js` repeats the app's `SYNC_KEYS` and merge rules. **When `SYNC_KEYS` changes in the main app, change it there too**; the test fails when a key is missing.

## Controls

Tablet and phone: the left thumb puts the stick wherever it lands, JUMP and KICK/SMASH are bottom right, both thumbs work at once, answers are tapped.
Computer: arrows or WASD run, Space jumps, F smashes, Q goes wild, number keys or the mouse answer. The touch buttons show only on touch screens.

## Checking a change

```
node --test island-adventure/test/sam.test.mjs
node validate-design-tokens.mjs island-adventure/css/sam.css
python3 -m http.server 8000      # then open http://localhost:8000/island-adventure/
```

`island-adventure/#test` gives `window.WB` for tests: `WB.step(1/30)` moves the game by hand. Block `script.google.com` in browser tests so nothing reaches Sam's real progress.

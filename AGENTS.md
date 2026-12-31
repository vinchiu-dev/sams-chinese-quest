# Sam's Chinese Quest — guide for AI coding agents

Read this whole file before changing anything. It is written for any AI agent
(Gemini in Antigravity, Claude, Codex, Cursor…). Antigravity loads it automatically
as an always-on rule. Two step-by-step skills live in `.agents/skills/`:

- `.agents/skills/sams-quest-app-dev/SKILL.md` — changing the app code (`index.html`).
- `.agents/skills/sams-quest-content/SKILL.md` — adding lessons, words and word lists (JSON only).

Helper scripts are in `tools/` (run any of them with no arguments or read the header
comment for usage).

## 1. What this is and who it's for

- A learning web app for **Sam, age 7** (first-grade age, homeschooled by his dad **Vin**,
  who is the owner and only decision-maker). Sam reads well above grade level; this is
  enrichment, not remediation.
- Three sections: **Chinese** (Mandarin vocab and sentences from his Saturday GoEast
  class), **English** (vocabulary and spelling), **Math** (fact fluency).
- Live at **https://vinchiu-dev.github.io/sams-chinese-quest/** (GitHub Pages, serves
  the `main` branch, takes 1–2 minutes after a push).
- Sam uses it daily on a phone/tablet, at home and in the car (Car Mode, hands-free,
  audio only). **A broken push breaks his school day**, so every change is validated
  before it goes out.
- Tone of the app: playful, encouraging, big tap targets, emoji. Never shame wrong
  answers, never show percentiles or rankings, praise effort and thinking.

## 2. Files

| Path | What | Who edits |
|---|---|---|
| `index.html` (~290 KB) | The whole app: HTML + one big JSX block | app-dev skill |
| `vocab.json` | Chinese lessons, practice sentences, `tagMap` | content skill |
| `words-en.json` | English word lists + spelling pattern groups | content skill |
| `dict/` | Offline Chinese dictionary shards (CC-CEDICT) and English/pinyin lookup shards | rarely; never by hand |
| `readings/`, `readings-img/<slug>/` | Images/HTML for Daddy School reading lessons (shown in Google Docs, hosted here) | reading-lesson workflow |
| `chinese-lessons/` | Chinese Lessons hub: `lessons.json`, lesson pages, review MP3s. Add a lesson by appending to `lessons.json` (see `chinese-lessons/README.md`). | content skill |
| `storytime/` | Fullscreen auto-play Chinese Storytime TV player (`index.html`, `episodes.json`, `epNN/`) | content skill |
| `progress.json` on the **`progress` branch** | Sam's stars, missed facts, words he typed in | **only the app itself. Never edit, never commit.** |
| `progress.json` on `main` | Frozen 2026-10-13 snapshot | ignore; don't read, don't touch |
| `games/bug-safari.html` | Bug Safari: standalone adaptive math game (vanilla JS + canvas, no React). Saves in localStorage `samquest_bugsafari_v1`, logs every answer to the Activity Log as game `bug-safari` / `bug-safari-dash`. Linked from the Math tab next to Robo-Bug Quest (`games/robo-bug-quest.html`); Vin compares the two from Sam's Activity Log. Keep its adaptive rules (hard facts, next-day Morning Check, day-spaced review) unless Vin asks. | app-dev skill |
| `island-adventure/` | Sam's Island Adventure: 3D game (ES modules + three.js, no build step), a fork of the MIT game Wildblocks. Math, Chinese and spelling questions are filled from `vocab.json`, `words-en.json`, the readings' Word Banks, `knowledge-trees/data.json` and Sam's own records, so new content needs no change there. Logs as game `island-adventure`; the saved game is the srs record `island:save`. Linked by `IslandCard` on the three subject homes. Read `island-adventure/README.md` first; test with `node --test island-adventure/test/sam.test.mjs`. | app-dev skill |
| `tools/` | Validation, deploy-check and content helper scripts | you, carefully |
| `UPDATING.md` | Older short guide; this file supersedes it | — |
| `.nojekyll`, `.pages-rebuild` | Pages plumbing | leave alone |

Other branches (`progress`, `autofill-added-words`, feature and `claude/*` branches)
are not the app. Don't delete or rewrite them. Only ever push app/content changes to
`main`.

## 3. Architecture of index.html

- **No build step.** React 18 UMD, ReactDOM 18 and `@babel/standalone` load from
  unpkg.com. A small inline script registers a `react-classic` Babel preset (classic
  JSX runtime, `React.createElement`; the automatic runtime emits `import` and crashes).
  The app is one `<script type="text/babel" data-presets="react-classic">` block that
  Babel compiles **in the browser at load**. Hooks come from
  `const { useState, useEffect, useRef, useMemo } = React;` — there are no imports.
  Don't add `import`/`export`, npm packages, TypeScript, or a bundler.
- A plain inline script starts `window.__VOCAB_PROMISE__`: it fetches `vocab.json` and
  `words-en.json` (cache-busted with `?t=`) and merges English into `vocab.english`.
  So **content changes never need `index.html` edits**.
- Mounting: `mountApp()` at the bottom retries `ReactDOM.createRoot(...)` via
  `requestAnimationFrame` until Babel has finished.
- Source map (line numbers drift; search for the `// =====` banners):
  1. persistence & cross-device sync (`loadLS`/`saveLS` with prefix `samquest_`, GitHub sync)
  2. lessons / sentences / `tagMap` notes, speech (picks the best Mandarin and English voices)
  3. spaced repetition (`srs`)
  4. offline dictionary (`dict/w{00-63}.json`, shard = `ord(first char) % 64`, entries `[pinyin, gloss]`)
  5. daily goal (`DAILY_GOAL = 15`) + chips (rewards), streak freezes
  6. sound effects (synthesised with WebAudio, no audio files)
  7. word of the day
  8. **`SYNC_KEYS`** — the one canonical progress snapshot (see §5)
  9. Chinese games: `ChineseApp`, Flashcards, BuildSentence, BeatTheClock,
     SayTheSentence, PickTheChinese, SentenceMeaning, ToneMatch, WordList
  10. English: `EnglishApp`, EnFlashcards, EnQuiz, EnSpeed, EnSpelling, sound chunks,
      **Car Spelling**, EnWordList; spelling pattern groups + `isBigEnWord` filter
  11. language shell
  12. **MATH**: `MATH_SETS`, `factsFor`, `MathApp`, `MathHome`, `VerticalProblem`,
      Quick Facts, Speed Round, What Time Is It (clock), Bigger or Smaller, What Comes
      Next (skip counting), Missing Number, `MathMissedList`
  13. **CAR MODE** (`carSpeak` promise-based speech, three decks)
  14. `LanguageShell` / `AppLoader`, deep link `#math59`, `mountApp()`
- Styling is inline style objects with a shared palette `C` and helpers like `ghostBtn`.
  Follow the existing look rather than adding CSS frameworks.

## 4. Data shapes

**vocab.json** — `{ version, updated, lessons[], tagMap{}, sentences[] }`
```json
{ "id": "kebab-case-id", "title": "A Puppy and a Kitten", "subtitle": "story name — theme",
  "words": [ { "hanzi": "只", "pinyin": "zhī", "en": "(counting word for animals)", "emoji": "🐾",
               "phrases": [ { "en": "one kitten", "pinyin": "yì zhī xiǎomāo", "hanzi": "一只小猫" } ] } ] }
```
- New lessons are **appended to the end** of `lessons`; the app shows newest first.
- `hanzi` exists only to drive text-to-speech. **The app never shows Chinese characters**;
  Sam reads pinyin + English.
- Pinyin always has **tone marks** (not numbers), written as spoken (tone sandhi:
  yí ge, yì zhī, bú shì).
- Sentence: `{ "en", "pinyin", "hanzi", "tag" }`; every tag is registered in `tagMap`
  (`"pets": ["puppy-and-kitten"]`). A sentence's tag = the newest lesson whose words it uses.
- Lesson `words-we-added` ("Words We Added") collects Chinese words Sam/Vin typed in.

**words-en.json** — `{ version, updated, lists[], patterns[] }`
- `lists`: `en-starter-1`, `en-starter-2`, `en-my-words` (words typed into the app),
  `en-reading-words` (5 new words per Daddy School reading). Each word needs exactly
  `word`, `definition` (6–14 kid-friendly words, doesn't restate the word), `example`
  (one short sentence), `emoji`. A `def` key instead of `definition` shows blank.
  Words are deduped across all lists (case/space/hyphen-insensitive).
- `patterns`: spelling pattern groups `{ id: "pat-<key>", family, title, hint, emoji, words }`
  (STR, EA…), kept out of `lists` on purpose. The home screen "Practising" picker
  chooses All words or one group (stored per device in `en_focus`).
- In All-words mode `isBigEnWord` (8+ letters, 3+ syllables, endings like -tion/-tious)
  hides big words unless "Include big words" is ticked (`en_bigWords`). Override per
  word with `"hard": true|false`. Most new reading words are hidden by default; intended.

**Math** — no data file. `MATH_SETS` entries `{ id, title, emoji, op, group, ... }`
with ranges `a: [lo,hi], b: [lo,hi]` (op `+ - * /`) or a generator `gen` handled in
`factsFor`: `bond` (total), `double` (max), `neardouble` (max), `plusN` (n), `big59`.
Fact keys look like `math:+:7:8` and **must stay stable** (spaced repetition and the
missed pile are keyed on them).

Bump `version` and set `updated` (YYYY-MM-DD) whenever you change a JSON file.

## 5. Progress sync and the GitHub token (security-critical)

- Progress is saved in `localStorage` (prefix `samquest_`) and, if the device has a
  token, synced to `progress.json` on the **`progress` branch** via the GitHub
  Contents API (debounced ~2.5 s, flushed on tab hide, retries once on a 409).
- `PROGRESS_BRANCH = "progress"` must never change. Writing progress to `main`
  restarted the Pages build every few seconds and app updates never deployed.
- Every screen syncs the **same full payload** built from `SYNC_KEYS`. If you add a
  piece of state that should follow Sam between devices, add it to `SYNC_KEYS`
  (with a default) and call `bumpProgress()` when it changes outside React state.
  Never push a partial object; that once wiped half his progress.
  `island-adventure/js/sam/progress.js` repeats `SYNC_KEYS` and the merge rules: change both together.
- **The token is not in the repo and must never be.** The repo and site are public.
  Each device receives the token once via a link ending in `#sync=<token>`; the app
  stores it in localStorage and wipes the hash from the address bar. Without a token
  the app works fully and progress stays on that device.
- Rules: never write a token value into any file, commit, log, comment, issue or chat;
  never add other secrets to the page; never print localStorage contents that include
  it. If Vin pastes a token to you, use it only from an environment variable for that
  task and tell him to delete it after. If a token ever lands in a commit, tell Vin
  immediately so he can revoke it on GitHub (rewriting history is not enough).

## 6. Vin's display rules (keep on every new game or card)

- Every question card shows where it came from (Chinese lesson / English list / math
  set) in small grey text (the "topic tag"), so Vin can see what to drill.
- Math problems render in **vertical column format** (`VerticalProblem`), as on paper.
- The math missed pile is a pickable set chip **"⭐ Missed ones"**, chosen alongside the
  other sets (like Chinese "⭐ Starred Words"), with a "See / edit list" view. Never add
  separate Missed-only or Starred-only buttons.
- **Car Mode** drills whatever is picked on the menu. Tapping the card before the timer
  runs out takes the item **off** the tricky/missed pile; letting the timer run out puts
  it **on**. Tap-to-advance exists. Car Spelling is the hands-free spelling bee.
- Practice chips have no leading "+".
- Leave a dated comment with Vin's request above new features/sets, as existing code
  does (e.g. `// --- Oct 23: Vin asked for ... ---`).

## 7. Change procedure (every time)

1. **Start fresh.** `git fetch origin && git checkout main && git pull --rebase` right
   before editing. Other AIs and Vin edit these files too. Pushing a stale copy of
   `index.html` once silently reverted two loading fixes and broke the live app.
2. Make the smallest change that does the job. Don't reformat or reorganise the file.
3. **Never remove these two fixes** (the validator checks them):
   - the `<script type="text/babel" ...>` tag must NOT have `data-type="script"`
     (Babel's output wouldn't run; app hangs on "Loading");
   - the `mountApp()` retry wrapper around `ReactDOM.createRoot(...)`.
4. **Validate** (needs Node 18+ and npm; first run installs into a temp folder):
   - `bash tools/validate_app.sh .` → must print `compile: OK` and `render: OK` with no
     runtime errors. It compiles the JSX like the browser does and renders the app in
     jsdom with the real JSON files.
   - JSON changed? `python3 tools/check_vocab.py .` → no `ERROR` lines (a few `WARN`s
     about neutral tones like `de`/`ma` are normal).
   - Changed a specific game? Also click through it in a real browser: serve the repo
     (`python3 -m http.server 8000`) and open `http://localhost:8000/`, or use your
     browser tool. Test at phone width (~390 px). Stub or mute speech when testing
     Car Mode.
5. Commit with a plain message: `Math: …`, `Car Mode: …`, `English: …`,
   `Chinese: <lesson> (+N words, +M sentences)`, `words-en vN: …`.
6. `git pull --rebase` then `git push origin main`.
7. **Verify it's live** before saying so: `bash tools/deploy_check.sh <commit_sha> <file>`
   waits until the Pages copy matches the commit. If github.io isn't reachable from
   where you run, check the repo's Actions: the "pages build and deployment" run for
   that commit must be completed/success. Then tell Vin to reload the app (phones cache).

Vin's standing permission (since Oct 2026): **push app and content changes to `main`
without asking first**, as long as every step above passes, then tell him what changed.
Still ask before anything destructive: deleting branches or files, force-pushing,
rewriting history, or touching `progress.json`.

## 8. Pitfalls

- unpkg.com outages or a slow first load are a known fragility of runtime Babel.
  Precompiling (as Vin's `sams-shop` app does) is a flagged idea; **don't migrate
  unasked**.
- Speech: Chinese voices vary by device; `carSpeak` has a timeout so a lost `onend`
  never hangs Car Mode. Keep that pattern for any new spoken flow.
- `btoa` breaks on Chinese; use the existing `b64encode`/`b64decode` helpers.
- Keep everything working offline-ish: no new network calls besides the JSON files,
  the dictionary shards and the GitHub sync.
- Don't add new top-level buttons when a chip/picker option would do; Vin prefers one
  picker over many buttons.
- Never edit `dict/` by hand, `progress.json` anywhere, or the reading images of past
  lessons.

## 9. Teaching rules that shape content

- Chinese: sentences over isolated words; interleave words across lessons rather than
  clustering similar ones; new sentences combine new words with older ones. One
  sentence may be about Sam (his Greenbottle Blue tarantula, jiu-jitsu, Grandpa).
- English definitions are kid-friendly, concrete, and never use the word itself.
- No Norse mythology. Food is taught as fuel/mechanism, never "good food / bad food".
- Sam loves bugs and arachnids, dinosaurs, space, LEGO robotics, Valheim, Scratch.

## 10. Reporting back to Vin

Short and direct: what changed, how you checked it, whether it's confirmed live, and
"reload the app". Explain any new button in one sentence. Flag anything uncertain
(e.g. a tone you couldn't verify) instead of guessing.

## Real video clips in readings (`readings/real-video-topics.json`)

Dec 29, 2026: Vin asked that some readings play an existing real video inline (real Bruce Lee
clips, real SpaceX launches, NASA eclipse footage/explainers) instead of, or beside, a generated
NotebookLM "Cinematic" video, because seeing the real thing is more inspiring.

- `readings/real-video-topics.json` is the skip list. `skipNotebookLMVideo` is an array of reading
  slugs (matching `readings/library.json` ids). **The daily NotebookLM video pipeline must skip
  every slug in that array** and not generate or embed a NotebookLM video for it.
- `topics[]` records each slug's `videoMode: "real"`, `placement` (`replace` = the real clip took
  the NotebookLM slot; `add` = the real clip sits above the kept NotebookLM video), and the clips.
- Real clips are embedded as `<figure class="lesson-video real-video">` with a
  `https://www.youtube-nocookie.com/embed/<id>` iframe (responsive 16:9) and a short kid caption.
  Check `https://www.youtube.com/oembed?url=...&format=json` returns 200 before embedding.

## Spaced Repetition & Retention Standard (Dec 30, 2026)

Apply these learning-science defaults across all games, worksheets, and Storytime cartoons:
- **Expanding intervals:** `LEVEL_REST = [0, 1, 3, 7, 14, 30]` days in `index.html` and `worksheets/chinese.html`. Every interactive worksheet answer also calls `srsRecord()` so worksheets and games share one memory schedule.
- **80/20 interleaving in games:** When >=1 Chinese lesson is selected and `zh_mix_review` is ON (default), weave ~20% (up to 4) SRS-overdue / ⭐ starred words from earlier lessons into `activeWords`. Clearing all lessons still yields 0 words.
- **Spaced review & spoken recall in worksheets (updated Dec 31, 2026):** Both the in-app interactive worksheet (`ChineseWorksheet` in `index.html`) and printable worksheets (`worksheets/chinese.html` and per-lesson `worksheets/chinese-NN-<slug>.html`, e.g. `tools/worksheets/make_chinese_12.py`) should be **~40–50% longer** (~25 items in-app; 3 Sam pages + 1 Answer Key = 4 pages printable), sprinkle **~15–20% earlier-lesson vocabulary** across sections (prioritizing ⭐ tricky / SRS-overdue words + expanding horizons), and **culminate in a "Say It in Chinese!" section** (prompting Sam to say recent + review words aloud, then short/approachable sentences aloud) with an **Answer Key at the very bottom** so he can scroll down / flip to check.
- **Storytime cartoons:** Target 75–85% `vocab.json` words, spotlighting the newest lesson while weaving in overdue / earlier-lesson vocabulary naturally in story dialogue.


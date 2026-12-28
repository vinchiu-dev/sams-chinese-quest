---
name: sams-quest-content
description: Add content to Sam's Chinese Quest - a new Chinese lesson from his GoEast class (video or screenshots), definitions for words Sam or Vin typed into the app (English and Chinese), English word lists and spelling pattern groups, and a Chinese audio review quiz. Use when Vin says "latest lesson", uploads a lesson, or asks to define/add words.
---

# Adding content (vocab.json, words-en.json)

Content lives only in `vocab.json` and `words-en.json` on `main`; the app fetches them
on every open, so content changes never touch `index.html`. Shapes are in `AGENTS.md` §4.

Every push: `git pull --rebase` → edit → `python3 tools/check_vocab.py .` (no ERROR) →
bump `version` + `updated` → commit → `git pull --rebase` → `git push origin main` →
`bash tools/deploy_check.sh <sha> <file>`. Say "live" only after it's confirmed.
Vin's standing instruction: do new lessons without asking.

## A. New Chinese lesson (Vin uploads a GoEast video/screenshots, "latest lesson")

1. **Read the lesson.** For a video, extract frames (e.g. `ffmpeg -i in.mp4 -vf fps=1 f%03d.png`,
   or scene changes `-vf "select='gt(scene,0.3)'" -vsync vfr`) and read the caption cards.
   If you only had slides and no audio, say so.
2. **Break it down for Vin** in your reply: dialogue table (hanzi · pinyin with tone
   marks · English), key grammar/tone points, answers to practice questions on the slides.
3. **Check what's already taught**: search every lesson in `vocab.json` by hanzi and
   pinyin. Same story already there → merge missing words into that lesson. Words
   already taught stay out of the new word list but can be used in its sentences.
4. **Append one lesson object to the END of `lessons`** with `id`, `title`, `subtitle`,
   `words` (each: `hanzi`, `pinyin` with tone marks as spoken incl. sandhi, `en`,
   `emoji`, 1–3 `phrases`). Verify every tone in a dictionary or the repo's
   `dict/w{00-63}.json` (shard = `ord(first char) % 64`, entries `[pinyin, gloss]`).
   Never guess a tone.
5. **Add 3–6 sentences** `{en, pinyin, hanzi, tag}` that combine the new words with
   words from earlier lessons. One may be about Sam (tarantula, jiu-jitsu, Grandpa).
   New short tag, registered in `tagMap`: `"pets": ["puppy-and-kitten"]`.
6. Commit as `Chinese: <lesson title> (+N words, +M sentences)`; push; verify live.
7. Make the audio review quiz (section D) if you can produce audio; otherwise tell Vin
   it's still to do.
8. Make a printable worksheet (Vin, 2026-12-23; every lesson). Copy
   `tools/worksheets/make_chinese_10.py`, change the number, title and the question lists
   at the top, write `worksheets/chinese-NN-<slug>.html`, print it to PDF (Chromium
   `page.pdf`, Letter) and check it is exactly 3 pages: 2 for Sam + an answer key.
   Pinyin + English only on Sam's pages (he doesn't read characters). Sam likes circling
   the matching meaning and circling the right sentence; mix the answer letters.
   Printer is a Brother HL-L2405W: black only, one-sided, so no colour or shaded fills.
   **Auto-print immediately (Vin, 2026-12-25):** POST the worksheet straight to the
   silent-print endpoint in `silent-print.js` so it prints automatically on his Brother
   printer, and also link/deliver the worksheet.
9. Make **3 new Chinese Storytime episodes** per lesson (Vin, 2026-12-24/25; updated
   2026-12-27 & 2026-12-28 — follow `storytime/STYLE_GUIDE.md` and pass `storytime/refs/`):
   three separate coherent, **extra-silly** **~7–8 min** episodes with **different subjects,
   stories, settings, and topics** (regularly getting outside the house to fresh scenery/travel
   locations, and introducing a new guest/side character every few episodes), starring
   **Lánlán (兰兰)**, **Xiǎojī (小机)**, and **Tángtáng (螳螳, praying mantis)**, each
   spotlighting the new lesson's words (75–85% `vocab.json` + common everyday Mandarin words).
   - **Silliness & pacing (2026-12-27)**: Amp up silliness ~2× and let the gag **escalate
     and linger across 3–5 consecutive scenes** instead of snapping back to normal right away
     (rule-of-threes compounding absurdity + a playful callback at the end).
   - **Cast visuals (2026-12-27)**: Always use `storytime/refs/lanlan-gbb.jpg` and
     `storytime/refs/mantis.jpg`. **Lánlán** must match a real Greenbottle Blue tarantula
     with **three clearly separated solid color regions and NO stripes**: solid metallic
     blue legs, greenish-blue/teal carapace (under his yellow hard hat), and solid bright
     orange abdomen. **Tángtáng** is a goofy leafy-green praying mantis (bare triangular
     head — no headband, no nostrils) with dramatic martial-arts energy who escalates
     the silliness.
   - **Audio & video**: multi-voice Mandarin narration at **75% slower pacing** so Mandarin
     is easy to hear + cartoon SFX, stacked tone-marked yellow Pinyin + white English
     subtitles, crisp static 1080p panels + 0.35s crossfades (**no `zoompan` jitter**).
     Keep the 1080p H.264 Main + 48 kHz stereo AAC MP4 under **50 MB**
     (`-tune stillimage -crf 25`), verify 0 decode errors (`ffmpeg -v error -i <mp4> -f null -`),
     upload it to Google Drive `Daddy School → Chinese Storytime`
     (`1V4PDG2azhgnYLx4QFLaCxSLXOP4FxR0y`) so `YouTube_Auto_Uploader.gs` syncs it to his
     Unlisted YouTube playlist, and add its lightweight web assets (`1280×720` JPEGs +
     96 kbps MP3 + cues) to `storytime/episodes.json`.

## B. Define words Sam/Vin typed into the app ("define my words")

1. `python3 tools/pending.py .` lists what still needs work (reads `progress.json` from
   the `progress` branch, read-only): English `en_myWords` and Chinese `customWords`
   with `needsDef`, minus words already in the JSON files.
2. Skip obvious accidents (a whole sentence typed into the word box); mention them.
3. English → write a JSON array of `{word, definition, example, emoji}` and run
   `python3 tools/add_en_words.py words-en.json new.json --list en-my-words`.
4. Chinese → fill pinyin (tone marks), English, emoji, 1–2 phrases. If only English was
   typed, choose the everyday Mandarin a 7-year-old would use. Run
   `python3 tools/add_zh_words.py vocab.json new.json` (adds to lesson `words-we-added`).
5. Push. The app drops its own placeholders once the word exists in the JSON; nothing
   to clean up in `progress.json` (which you never edit anyway).

## C. English words and spelling patterns

- Reading-lesson words (5 per Daddy School reading) → list `en-reading-words` via
  `add_en_words.py ... --list en-reading-words`. Commit as
  `Reading words: <title> (w1, w2, …); words-en vN`.
- Every entry needs `word`, `definition` (6–14 kid words, no restating the word),
  `example`, `emoji`. Dedupe across all lists (the script does this).
- New spelling pattern group → append to `patterns` with
  `{ id: "pat-<key>", family, title, hint, emoji, words }`, age-7 words only.
- Mark a word `"hard": true|false` only to override the automatic big-word guess.

## D. Chinese audio: two files per lesson, "NN Recall" and "NN Refresher"

Vin (21 Dec 2026): every lesson gets TWO MP3s, and titles no longer say "Chinese Review":
- **"NN Recall — <lesson title> (YYYY-MM-DD).mp3"**: the quiz described below.
- **"NN Refresher — <lesson title> (YYYY-MM-DD).mp3"**: 5–10 min of easy softballs, see D2.

### D1. Recall (the quiz, ~7 min MP3)

Vin's format (Nov 2026): each item starts with its number in Mandarin (第一句 … 第十句,
never English "Number one"). Item = English prompt → pause for Sam to say it in Chinese
→ chime → the Chinese twice: first clearly slower, then normal speed. Start with 8 short
phrases (2–4 syllables), then 10 sentences. Mix across ALL lessons: ~60% use the newest
lesson and the 2–3 before it, ~40% older lessons, written only with already-taught words.
Pauses: phrases 7 s, sentences 12 s (15 s if over 14 characters). End with
"All done! Great work today." + 再见！

Production that has worked: offline Kokoro v1.0 multi-lang TTS via `sherpa-onnx`
(speaker 3 English af_heart, speaker 47 Mandarin zf_xiaoxiao, Chinese at speed 0.95);
make the slow reading by time-stretching the same clip with ffmpeg `atempo=0.7` (don't
lower the TTS speed; it garbles). Chime = 880 Hz sine, 0.25 s, decaying. Normalize
`loudnorm=I=-16`, mono 48 kbps MP3. Watch for out-of-vocabulary English words being
silently dropped (plurals/inflections); reword or add them to a lexicon. If possible,
run each Chinese clip back through a Mandarin speech recognizer to catch wrong syllables.
Any good Mandarin TTS works if it follows this format.

### D2. Refresher (easy dictation, 5–10 min MP3)

Plain dictation, no quizzing pressure: "The word for water is 水" → 水 again (slowed with
atempo) → ~2 s pause for Sam to say it out loud → next word. Order: the newest lesson's
words first (each with one short example phrase, Chinese then English), then the 2–3
lessons before it, then ~10 "golden oldies" from older lessons (pick ones that fit the
new lesson's theme). Then a short, easy quick-check (English → 3.5 s → chime → Chinese)
and the new words once more at the end (spaced repetition). Write a spec like
`tools/refresher-specs/09-her-busy-day.json`, then run
`python3 tools/check_refresher_asr.py spec.json <kokoro dir> <paraformer-zh-small dir>`
and `python3 tools/render_refresher.py spec.json "NN Refresher — ….mp3" <kokoro dir>`.
Single-syllable words come out garbled in Kokoro; give them as a short phrase
(很忙 "very busy", 喝水 "drink water", 我很累 "I'm very tired").

Deliver both files: give Vin the MP3s and the Recall sentence list (English · pinyin).
Vin keeps them in Google Drive → Daddy School → Chinese Audio Reviews, numbered after the
highest existing lesson number (Recall and Refresher share the number).

## Report back (short)

What was added (lesson title, words, sentence count / which words were defined),
anything skipped and why, any tone you weren't sure of, and "live" only once verified.

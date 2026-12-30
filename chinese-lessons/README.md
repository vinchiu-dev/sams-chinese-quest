# Chinese Lessons hub

This folder is the Chinese counterpart of `readings/`: a list of lessons, then one page per lesson with audio, worksheet, Word Bank, and games.

Live hub: https://vinchiu-dev.github.io/sams-chinese-quest/chinese-lessons/

## Add a lesson

1. Put MP3s in `chinese-lessons/audio/` with a friendly name: `12-recall-lesson-title.mp3` (no spaces or em-dashes). Speech at mono 48–96 kbps is enough.
2. If there is a printable HTML worksheet, put it in `worksheets/` (or reuse `worksheets/chinese.html#vocab-id`).
3. Append one object to `lessons` in `lessons.json`:

```json
{
  "id": "12-lesson-slug",
  "group": "goeast",
  "number": 12,
  "title": "Lesson Title",
  "subtitle": "short kid-facing line",
  "emoji": "📘",
  "date": "2026-12-30",
  "vocabId": "vocab-json-lesson-id",
  "worksheetHtml": "../worksheets/chinese-12-lesson-slug.html",
  "audio": [
    { "kind": "recall", "label": "Recall", "file": "audio/12-recall-lesson-title.mp3", "duration": "6:00" },
    { "kind": "refresher", "label": "Refresher", "file": "audio/12-refresher-lesson-title.mp3", "duration": "5:30" }
  ]
}
```

- `audio[].kind`: `recall`, `refresher`, `review`, or `extra`.
- `vocabId`: must match `vocab.json` `lessons[].id`. Games then open the existing Chinese games scoped to that lesson.
- If the words are not in `vocab.json` yet, leave `vocabId` empty and set `vocabTodo` to a clear TODO. Audio and worksheets still show.
- Optional `words` / `sentences` on the lesson object are used for the on-page Word Bank and mini games when `vocabId` is empty. Mark worksheet-derived items with `"source": "worksheet"`.
- `group`: `goeast`, `extra`, `tutor`, or `earlier`.
- Optional `videos`: `[{ "kind": "teacher"|"sam", "label": "Story video", "file": "video/….mp4", "poster": "posters/….jpg" }]`. Use the label `Story video (made for Sam)` when `kind` is `sam`.

Bump `version` and `updated` when you change the file.

## Pages

- `index.html` — lesson list
- `lesson.html?id=10-too-busy-to-sleep` — one lesson (the `id` matches `lessons.json`)

Progress (audio played, games opened, lesson finished) is stored in `samquest_zh_lessons` and in spaced-repetition records `zhlesson:<id>`, then synced with the rest of the app through Google Sign-In. Activity Log kinds match readings: `chinese_lesson_open`, `audio_play`, `audio_done`, `video_play`, `video_done`, `chinese_game_open`, `chinese_lesson_done`.

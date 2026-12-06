#!/usr/bin/env python3
"""Promote finished Chinese words into vocab.json's "Words We Added" lesson.

Usage:
  python3 add_zh_words.py <vocab.json> <new-words.json> [--lesson words-we-added] [--dry-run]

<new-words.json> is a JSON array:
  {"hanzi": "明天见", "pinyin": "míngtiān jiàn", "en": "see you tomorrow", "emoji": "👋",
   "phrases": [{"en": "See you tomorrow, Dad!", "pinyin": "Bàba, míngtiān jiàn!", "hanzi": "爸爸，明天见！"}]}

Rules:
  - hanzi is required (it drives text-to-speech) but is never shown in the app.
  - pinyin MUST carry tone marks (ā á ǎ à …), not tone numbers. Verify tones against
    the repo's offline dictionary (dict/w{00-63}.json, keyed by ord(first char) % 64,
    entries [pinyin, gloss]) or a real dictionary; never guess.
  - 1-3 short phrases per word, reusing words from earlier lessons where possible.
  - Dedupes against every lesson by hanzi and by pinyin. Bumps version, sets updated.
Once the word is in a lesson, the app drops Sam's "My Words" copy by itself.
Never edit progress.json.
"""
import json, sys, re, datetime

TONE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]")

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__); sys.exit(2)
    lesson_id = "words-we-added"
    if "--lesson" in sys.argv:
        lesson_id = sys.argv[sys.argv.index("--lesson") + 1]
        args = [a for a in args if a != lesson_id]
    dry = "--dry-run" in sys.argv
    path, new_path = args[0], args[1]
    data = json.load(open(path, encoding="utf-8"))
    new = json.load(open(new_path, encoding="utf-8"))
    lesson = next((l for l in data["lessons"] if l["id"] == lesson_id), None)
    if lesson is None:
        sys.exit(f"lesson '{lesson_id}' not found")
    hz = {w.get("hanzi") for l in data["lessons"] for w in l["words"] if w.get("hanzi")}
    py = {(w.get("pinyin") or "").lower() for l in data["lessons"] for w in l["words"]}
    added, skipped = [], []
    for w in new:
        for k in ("hanzi", "pinyin", "en", "emoji"):
            if not (w.get(k) or "").strip():
                sys.exit(f"{w} is missing {k}")
        if re.search(r"[1-5]", w["pinyin"]) or not TONE.search(w["pinyin"]):
            # neutral-tone-only words (e.g. "de") are rare; flag rather than block silently
            print(f"WARNING: check tone marks on '{w['pinyin']}'")
        if w["hanzi"] in hz or w["pinyin"].lower() in py:
            skipped.append(w["hanzi"]); continue
        entry = {k: w[k] for k in ("hanzi", "pinyin", "en", "emoji")}
        if w.get("phrases"):
            entry["phrases"] = w["phrases"]
        lesson["words"].append(entry)
        hz.add(w["hanzi"]); py.add(w["pinyin"].lower()); added.append(w["hanzi"])
    if added:
        data["version"] = int(data.get("version", 0)) + 1
        data["updated"] = datetime.date.today().isoformat()
    print(f"added to {lesson_id}: {added}\nskipped (already taught): {skipped}\nversion -> {data.get('version')}")
    if added and not dry:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)  # no trailing newline, matches repo

if __name__ == "__main__":
    main()

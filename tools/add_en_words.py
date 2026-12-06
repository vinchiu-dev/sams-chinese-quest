#!/usr/bin/env python3
"""Merge new English words into words-en.json (Sam's Chinese Quest, English game).

Usage:
  python3 add_en_words.py <words-en.json> <new-words.json> [--list en-reading-words] [--dry-run]

<new-words.json> is a JSON array of objects:
  {"word": "collide", "definition": "to crash or bump into something",
   "example": "The two carts collide at the bottom of the hill.", "emoji": "💥"}

Rules (Vin's, Oct 2026):
  - Words from Daddy School reading lessons go in list "en-reading-words".
  - Words Sam/Vin typed into the app (progress.json en_myWords) go in "en-my-words".
  - Dedupe against ALL lists, case/space/hyphen-insensitive (the app's own rule),
    so a word never appears twice.
  - Bump "version" by 1 and set "updated" to today when anything changes.
  - Definitions: kid-friendly, 6-14 words, never restate the word. Example: one
    short sentence a 7-year-old would say or hear. One emoji.
Once a word typed in the app lands in words-en.json, the app drops its
"(definition coming)" placeholder on its own. Never edit progress.json.
"""
import json, sys, re, datetime

def norm(s):
    return re.sub(r"[\s\-_]", "", (s or "").lower())

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__); sys.exit(2)
    target = "en-reading-words"
    if "--list" in sys.argv:
        target = sys.argv[sys.argv.index("--list") + 1]
        args = [a for a in args if a != target]
    dry = "--dry-run" in sys.argv
    path, new_path = args[0], args[1]
    data = json.load(open(path, encoding="utf-8"))
    new = json.load(open(new_path, encoding="utf-8"))
    lists = {l["id"]: l for l in data["lists"]}
    if target not in lists:
        sys.exit(f"list '{target}' not found; have {list(lists)}")
    have = {norm(w["word"]) for l in data["lists"] for w in l["words"]}
    added, skipped = [], []
    for w in new:
        missing = [k for k in ("word", "definition", "example", "emoji") if not (w.get(k) or "").strip()]
        if missing:
            sys.exit(f"'{w.get('word')}' is missing {missing}")
        if norm(w["word"]) in have:
            skipped.append(w["word"]); continue
        have.add(norm(w["word"]))
        lists[target]["words"].append({k: w[k].strip() for k in ("word", "definition", "example", "emoji")})
        added.append(w["word"])
    if added:
        data["version"] = int(data.get("version", 0)) + 1
        data["updated"] = datetime.date.today().isoformat()
    print(f"added to {target}: {added}")
    print(f"already in the game (skipped): {skipped}")
    print(f"version -> {data.get('version')}")
    if added and not dry:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)  # no trailing newline, matches repo

if __name__ == "__main__":
    main()

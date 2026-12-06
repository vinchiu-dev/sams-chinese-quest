#!/usr/bin/env python3
"""List words Sam/Vin typed into the app that still need an AI helper to finish them.

Usage:
  python3 pending.py [repo_dir]
    repo_dir: a local clone of vinchiu-dev/sams-chinese-quest (main) for comparing
              against words-en.json / vocab.json. Default: current directory.

Reads progress.json from the PROGRESS branch (never main — main's copy is a frozen
2026-10-13 snapshot):
  https://raw.githubusercontent.com/vinchiu-dev/sams-chinese-quest/progress/progress.json
Prints:
  - English: en_myWords entries with needsDef that aren't already in words-en.json
  - Chinese: customWords entries with needsDef that aren't already in a vocab.json lesson
It never writes anything. Finished words go into words-en.json / vocab.json and the
app removes the placeholders by itself.
"""
import json, os, re, sys, time, urllib.request

URL = "https://raw.githubusercontent.com/vinchiu-dev/sams-chinese-quest/progress/progress.json"

def fetch(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url + "?t=%d" % time.time(), timeout=20) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # raw.githubusercontent rate-limits; back off and retry
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))

def norm(s):
    return re.sub(r"[\s\-_]", "", (s or "").lower())

repo = sys.argv[1] if len(sys.argv) > 1 else "."
p = fetch(URL)
en = json.load(open(os.path.join(repo, "words-en.json"), encoding="utf-8"))
zh = json.load(open(os.path.join(repo, "vocab.json"), encoding="utf-8"))
have_en = {norm(w["word"]) for l in en["lists"] for w in l["words"]}
have_hz = {w.get("hanzi") for l in zh["lessons"] for w in l["words"] if w.get("hanzi")}
have_py = {(w.get("pinyin") or "").lower() for l in zh["lessons"] for w in l["words"] if w.get("pinyin")}

eng = [w["word"] for w in p.get("en_myWords", []) if w.get("needsDef") and norm(w["word"]) not in have_en]
chi = [w for w in p.get("customWords", [])
       if w.get("needsDef") and not (w.get("hanzi") and w["hanzi"] in have_hz)
       and not (w.get("pinyin") and w["pinyin"].lower() in have_py)]

print("ENGLISH words needing a definition (%d):" % len(eng))
for w in eng: print("  -", w)
print("\nCHINESE words needing pinyin/meaning (%d):" % len(chi))
for w in chi: print("  -", json.dumps({k: w.get(k, "") for k in ("en", "pinyin", "hanzi")}, ensure_ascii=False))
print("\nNotes: entries that are phrases or chat text (e.g. 'I will add those to the list')"
      " are probably typing accidents - ask Vin before adding them, or skip and mention them.")

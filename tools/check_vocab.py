#!/usr/bin/env python3
"""Sanity-check vocab.json (Chinese) and words-en.json (English) before any push.

Usage: python3 check_vocab.py [repo_dir]
Exits non-zero on a hard error. Prints warnings for things to eyeball.
"""
import json, os, re, sys
from collections import Counter

repo = sys.argv[1] if len(sys.argv) > 1 else "."
err, warn = [], []
TONE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]")

v = json.load(open(os.path.join(repo, "vocab.json"), encoding="utf-8"))
ids = [l["id"] for l in v["lessons"]]
for i, c in Counter(ids).items():
    if c > 1: err.append(f"duplicate lesson id {i}")
for l in v["lessons"]:
    for k in ("id", "title", "words"):
        if k not in l: err.append(f"lesson {l.get('id')} missing {k}")
    for w in l.get("words", []):
        for k in ("hanzi", "pinyin", "en", "emoji"):
            if not w.get(k): err.append(f"{l['id']}: word {w} missing {k}")
        if w.get("pinyin") and re.search(r"[1-5]", w["pinyin"]):
            err.append(f"{l['id']}: tone numbers in '{w['pinyin']}' (use tone marks)")
        elif w.get("pinyin") and not TONE.search(w["pinyin"]):
            warn.append(f"{l['id']}: no tone mark in '{w['pinyin']}' (ok only for neutral-tone words)")
hz = Counter(w.get("hanzi") for l in v["lessons"] for w in l["words"])
for h, c in hz.items():
    if c > 1: warn.append(f"'{h}' appears in {c} lessons (merge unless deliberate)")
for tag, lessons in v.get("tagMap", {}).items():
    for lid in lessons:
        if lid not in ids: err.append(f"tagMap '{tag}' points to missing lesson '{lid}'")
for s in v.get("sentences", []):
    for k in ("en", "pinyin", "hanzi", "tag"):
        if not s.get(k): err.append(f"sentence missing {k}: {s}")
    if s.get("tag") and s["tag"] not in v.get("tagMap", {}):
        err.append(f"sentence tag '{s['tag']}' not in tagMap: {s.get('en')}")

e = json.load(open(os.path.join(repo, "words-en.json"), encoding="utf-8"))
norm = lambda s: re.sub(r"[\s\-_]", "", (s or "").lower())
cnt = Counter(norm(w["word"]) for l in e["lists"] for w in l["words"])
for w, c in cnt.items():
    if c > 1: err.append(f"English word '{w}' appears {c} times")
for l in e["lists"]:
    for w in l["words"]:
        for k in ("word", "definition", "example", "emoji"):
            if not w.get(k): err.append(f"{l['id']}: '{w.get('word')}' missing {k}")

print(f"vocab.json v{v.get('version')}: {len(ids)} lessons, {sum(len(l['words']) for l in v['lessons'])} words, {len(v.get('sentences', []))} sentences")
print(f"words-en.json v{e.get('version')}: " + ", ".join(f"{l['id']}={len(l['words'])}" for l in e["lists"]))
for w in warn: print("WARN ", w)
for x in err: print("ERROR", x)
sys.exit(1 if err else 0)

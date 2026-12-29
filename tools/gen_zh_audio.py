#!/usr/bin/env python3
"""Generate natural neural Mandarin MP3 clips (zh-CN-XiaoxiaoNeural) for every
word, phrase, and sentence in vocab.json, and write audio/zh/manifest.json.

Idempotent: only generates missing files. Re-run after adding new lessons to
vocab.json.
"""
import asyncio
import hashlib
import json
import os
import sys
import edge_tts

VOICE = "zh-CN-XiaoxiaoNeural"
RATE = "-6%"
CONCURRENCY = 12


def text_id(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]


def collect_texts(vocab: dict) -> list[str]:
    seen = set()
    ordered = []

    def add(s):
        t = (s or "").strip()
        if t and t not in seen:
            seen.add(t)
            ordered.append(t)

    for lesson in vocab.get("lessons", []):
        for w in lesson.get("words", []) or []:
            add(w.get("hanzi"))
            for p in w.get("phrases", []) or []:
                add(p.get("hanzi"))
    for s in vocab.get("sentences", []) or []:
        add(s.get("hanzi"))
    return ordered


async def gen_one(sem: asyncio.Semaphore, text: str, out_path: str, retries: int = 3) -> bool:
    async with sem:
        for attempt in range(retries):
            try:
                comm = edge_tts.Communicate(text, VOICE, rate=RATE)
                tmp = out_path + ".tmp"
                await comm.save(tmp)
                if os.path.exists(tmp) and os.path.getsize(tmp) > 200:
                    os.replace(tmp, out_path)
                    return True
            except Exception as e:
                if attempt == retries - 1:
                    print(f"FAIL [{text}]: {e}", file=sys.stderr)
                await asyncio.sleep(0.8 * (attempt + 1))
        return False


async def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    vocab_path = os.path.join(root, "vocab.json")
    out_dir = os.path.join(root, "audio", "zh")
    os.makedirs(out_dir, exist_ok=True)

    with open(vocab_path, "r", encoding="utf-8") as f:
        vocab = json.load(f)

    texts = collect_texts(vocab)
    manifest = {}
    todo = []
    for t in texts:
        tid = text_id(t)
        manifest[t] = tid
        p = os.path.join(out_dir, f"{tid}.mp3")
        if not (os.path.exists(p) and os.path.getsize(p) > 200):
            todo.append((t, p))

    print(f"Total unique Mandarin texts: {len(texts)} | Missing to generate: {len(todo)}", flush=True)

    if todo:
        sem = asyncio.Semaphore(CONCURRENCY)
        done = 0
        ok = 0
        tasks = [asyncio.create_task(gen_one(sem, t, p)) for t, p in todo]
        for fut in asyncio.as_completed(tasks):
            res = await fut
            done += 1
            if res:
                ok += 1
            if done % 100 == 0 or done == len(todo):
                print(f"Progress: {done}/{len(todo)} (ok={ok})", flush=True)

    # Only include entries whose MP3 actually exists on disk
    final_manifest = {
        t: tid
        for t, tid in manifest.items()
        if os.path.exists(os.path.join(out_dir, f"{tid}.mp3"))
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(final_manifest, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {manifest_path} ({len(final_manifest)} entries)", flush=True)


if __name__ == "__main__":
    asyncio.run(main())

"""Render an "NN Refresher" MP3: easy, dictated word review for Sam (Vin, 2026-12-21).

Usage: python3 tools/render_refresher.py spec.json out.mp3 <kokoro-multi-lang-v1_0 dir>

spec.json:
{ "number": "09", "title": "Her Busy Day",
  "new":    [ {"en": "busy", "zh": "忙", "ex_zh": "她很忙。", "ex_en": "She is very busy."} ],
  "recent": [ {"en": "water", "zh": "水"} ],      # last 2-3 lessons
  "older":  [ {"en": "to drink", "zh": "喝"} ],   # a handful from older lessons
  "check":  [ "busy", "water" ] }                  # English keys for the quick-check round

Shape, per word: "The word for X is" (English voice) -> Chinese -> 1 s -> Chinese again,
slowed with atempo -> 1.8 s pause to say it out loud. New words also get an example
phrase (Chinese, then English). Then a short, easy quick-check (retrieval) round, then
the new words once more (spaced repetition) and a goodbye.
Single-syllable words come out garbled, so give those as a short phrase
(很忙 "very busy", 喝水 "drink water"); check every Chinese item with
tools/check_refresher_asr.py before sending.
Speakers: 3 = English (af_heart), 47 = Mandarin (zf_xiaoxiao). Mono 48 kbps MP3.
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, sherpa_onnx

spec_path, out_mp3, kdir = sys.argv[1:4]
spec = json.load(open(spec_path, encoding="utf-8"))
EN, ZH = 3, 47
extra_lex = os.path.join(kdir, "lexicon-extra.txt")  # plural/inflected words go here (see skill)
lex = ",".join(p for p in [extra_lex if os.path.exists(extra_lex) else None,
                            f"{kdir}/lexicon-us-en.txt", f"{kdir}/lexicon-zh.txt"] if p)
cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=f"{kdir}/model.onnx", voices=f"{kdir}/voices.bin", tokens=f"{kdir}/tokens.txt",
        data_dir=f"{kdir}/espeak-ng-data", dict_dir=f"{kdir}/dict", lexicon=lex),
    num_threads=os.cpu_count() or 2), rule_fsts=f"{kdir}/phone-zh.fst,{kdir}/date-zh.fst")
tts = sherpa_onnx.OfflineTts(cfg)
SR = tts.sample_rate
tmp = tempfile.mkdtemp()


def say(text, sid, speed=1.0):
    return np.array(tts.generate(text, sid=sid, speed=speed).samples, dtype=np.float32)


def sil(s):
    return np.zeros(int(SR * s), np.float32)


def chime():
    t = np.arange(int(SR * 0.25)) / SR
    return (0.25 * np.sin(2 * np.pi * 880 * t) * np.exp(-t * 12)).astype(np.float32)


def slow(a, tempo=0.75):
    i, o = f"{tmp}/i.wav", f"{tmp}/o.wav"
    sf.write(i, a, SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", i, "-af", f"atempo={tempo}", o], check=True)
    return sf.read(o, dtype="float32")[0]


def zh(text, speed=0.95):
    # A closing full stop makes Kokoro say short words much more clearly.
    return say(text if text[-1] in "。！？" else text + "。", ZH, speed)


def word(w, example=False):
    z = zh(w["zh"])
    p = [say(f"The word for {w['en']} is", EN), sil(0.25), z, sil(1.0), slow(z), sil(2.0)]
    if example and w.get("ex_zh"):
        p += [say(w["ex_zh"], ZH, 0.95), sil(0.4), say(w["ex_en"], EN), sil(1.6)]
    return p


n, title = spec["number"], spec["title"]
num_word = {"01": "one", "02": "two", "03": "three", "04": "four", "05": "five", "06": "six",
            "07": "seven", "08": "eight", "09": "nine", "10": "ten", "11": "eleven", "12": "twelve"}.get(n, n)
parts = [say(f"Hi Sam! It's refresher time for lesson {num_word}, {title}.", EN), sil(0.3),
         say("I'll say each word two times. Say it out loud with me in the pause. Ready? Let's go!", EN),
         sil(1.0), chime(), sil(0.6), say("First, our brand new words.", EN), sil(1.0)]
for w in spec["new"]:
    parts += word(w, example=True)
parts += [chime(), sil(0.6), say("Great! Now some words from the last few lessons.", EN), sil(1.0)]
for w in spec["recent"]:
    parts += word(w)
parts += [chime(), sil(0.6), say("Awesome! And now, some golden oldies.", EN), sil(1.0)]
for w in spec["older"]:
    parts += word(w)
allw = {w["en"]: w for k in ("new", "recent", "older") for w in spec[k]}
parts += [chime(), sil(0.6),
          say("Quick check! I say the English, you say the Chinese. Easy peasy.", EN), sil(1.0)]
for key in spec["check"]:
    w = allw[key]
    parts += [say(w["en"].capitalize() + ".", EN), sil(3.5), chime(), sil(0.3), zh(w["zh"]), sil(1.5)]
parts += [chime(), sil(0.6), say("One more time, our brand new words.", EN), sil(1.0)]
for w in spec["new"]:
    z = zh(w["zh"])
    parts += [say(w["en"].capitalize() + ".", EN), sil(0.25), z, sil(1.8)]
parts += [sil(0.5), say("Great job, Sam! See you next time.", EN), sil(0.4), say("再见！", ZH, 0.9), sil(1.0)]

audio = np.concatenate(parts)
wav = f"{tmp}/all.wav"
sf.write(wav, audio, SR)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16",
                "-ac", "1", "-b:a", "48k", out_mp3], check=True)
print(out_mp3, round(len(audio) / SR / 60, 2), "min")

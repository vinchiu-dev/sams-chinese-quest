"""Check every Chinese item of a refresher spec with a Mandarin recognizer.

Usage: python3 tools/check_refresher_asr.py spec.json <kokoro dir> <paraformer-zh-small dir>
Needs: pip install sherpa-onnx librosa. Prints MISMATCH lines; reword those items
(single syllables -> short phrase, add a word) and run again. Homophones/他-她 swaps are noise.
"""
import json, sys, numpy as np, sherpa_onnx, librosa
spec, K, A = sys.argv[1:4]
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=f"{K}/model.onnx", voices=f"{K}/voices.bin",
        tokens=f"{K}/tokens.txt", data_dir=f"{K}/espeak-ng-data", dict_dir=f"{K}/dict",
        lexicon=f"{K}/lexicon-us-en.txt,{K}/lexicon-zh.txt"), num_threads=4),
    rule_fsts=f"{K}/phone-zh.fst,{K}/date-zh.fst"))
rec = sherpa_onnx.OfflineRecognizer.from_paraformer(paraformer=f"{A}/model.int8.onnx", tokens=f"{A}/tokens.txt", num_threads=4)
s = json.load(open(spec, encoding="utf-8"))
items = [w["zh"] for k in ("new", "recent", "older") for w in s[k]] + [w["ex_zh"] for w in s["new"] if w.get("ex_zh")]
strip = lambda t: "".join(c for c in t if c not in "。！？，")
bad = 0
for t in items:
    a = np.array(tts.generate(t if t[-1] in "。！？" else t + "。", sid=47, speed=0.95).samples, np.float32)
    a = librosa.resample(a, orig_sr=tts.sample_rate, target_sr=16000)
    a = np.concatenate([np.zeros(4000, np.float32), a, np.zeros(4000, np.float32)])
    st = rec.create_stream(); st.accept_waveform(16000, a); rec.decode_stream(st)
    ok = strip(st.result.text) == strip(t)
    bad += not ok
    print(("ok        " if ok else "MISMATCH  ") + t + " -> " + st.result.text)
print(f"{len(items) - bad}/{len(items)} matched")

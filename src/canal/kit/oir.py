"""Oye un trozo de voice.wav alrededor de un momento: python src/canal/kit/oir.py slug cue [cue...]  (desde la carpeta del proyecto)"""
import json, sys, wave, numpy as np
from faster_whisper import WhisperModel
slug = sys.argv[1]
tj = json.load(open(f"src/canal/{slug}/tiempos.json", encoding="utf-8"))
with wave.open(f"public/{slug}/voice.wav") as f:
    sr = f.getframerate(); y = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
m = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
for k in sys.argv[2:]:
    a, b = max(0, tj[k]["s"] - 1.2), tj[k]["e"] + 1.8
    seg = y[int(a * sr):int(b * sr)]
    if sr != 16000:
        seg = np.interp(np.arange(0, len(seg), sr / 16000), np.arange(len(seg)), seg).astype(np.float32)
    txt = " ".join(s.text for s in m.transcribe(seg, language="es", beam_size=5)[0])
    print(f"{slug}:{k} [{a:.1f}-{b:.1f}] {txt.strip()}")

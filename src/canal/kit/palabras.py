"""Tiempos de cada palabra de la voz: public/<slug>/voice.wav -> src/canal/<slug>/words.json

python src/canal/kit/palabras.py <slug> [idioma]      (desde la carpeta del proyecto; idioma por defecto: es)
Usa faster-whisper (pip install faster-whisper). La voz puede ser tuya grabada o de cualquier TTS.
Revisa el texto que sale: si Whisper oye mal una palabra, corrígela en words.json a mano (los tiempos se quedan).
"""
import json, pathlib, sys
from faster_whisper import WhisperModel

if len(sys.argv) < 2:
    sys.exit(__doc__)
slug, idioma = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "es")
wav = pathlib.Path("public") / slug / "voice.wav"
if not wav.exists():
    sys.exit(f"falta {wav}")
modelo = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
segs, _ = modelo.transcribe(str(wav), language=idioma, word_timestamps=True)
words = []
for seg in segs:
    for w in seg.words:
        t = w.word.strip()
        nucleo = t.strip(".,;:?!¿¡")
        if nucleo:
            words.append({"w": nucleo, "s": round(w.start, 2), "e": round(w.end, 2), "p": t[len(t.rstrip(".,;:?!")):]})
out = pathlib.Path("src/canal") / slug / "words.json"
out.write_text(json.dumps(words, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{out}: {len(words)} palabras, {words[-1]['e']:.1f} s" if words else f"{out}: sin palabras")

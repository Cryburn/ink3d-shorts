"""Tiempos de cada palabra de la voz: public/<slug>/voice.wav -> src/canal/<slug>/words.json

python src/canal/kit/palabras.py <slug> [idioma]      (desde la carpeta del proyecto; idioma por defecto: es)
Usa faster-whisper (pip install -r requirements.txt). La voz puede ser tuya grabada o de cualquier TTS.

Si existe public/<slug>/guion.txt, las palabras salen escritas como en el guion (cifras en letra, nombres bien
escritos) con los tiempos de Whisper: así las frases de cues.py se copian tal cual del guion. Sin guion, salen como
las escribió Whisper (a veces con cifras: "1938"), y las frases de cues.py tienen que ir igual.
"""
import difflib, json, pathlib, re, sys, unicodedata

PUNT = ".,;:?!¿¡\"'«»()"


def norm(w):
    w = unicodedata.normalize("NFD", w.lower())
    return re.sub(r"[^a-z0-9ñ]", "", "".join(c for c in w if unicodedata.category(c) != "Mn"))


def oir(wav, idioma):
    from faster_whisper import WhisperModel
    modelo = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
    segs, _ = modelo.transcribe(str(wav), language=idioma, word_timestamps=True)
    out = []
    for seg in segs:
        for w in seg.words:
            t = w.word.strip()
            if t.strip(PUNT):
                out.append({"w": t.strip(PUNT), "s": round(w.start, 2), "e": round(w.end, 2), "p": t[len(t.rstrip(PUNT)):]})
    return out


def con_guion(oidas, guion):
    """Palabras del guion con los tiempos de las oídas. Lo que no casa se reparte en el tramo que le toca."""
    gs = [t for t in guion.split() if norm(t)]
    pal = [{"w": t.strip(PUNT), "p": t[len(t.rstrip(PUNT)):]} for t in gs]
    m = difflib.SequenceMatcher(None, [norm(t) for t in gs], [norm(o["w"]) for o in oidas], autojunk=False)
    for op, a0, a1, b0, b1 in m.get_opcodes():
        if op == "equal":
            for i, j in zip(range(a0, a1), range(b0, b1)):
                pal[i].update(s=oidas[j]["s"], e=oidas[j]["e"])
        elif a1 > a0:
            s = oidas[b0]["s"] if b1 > b0 else (oidas[b0 - 1]["e"] if b0 else 0.0)
            e = oidas[b1 - 1]["e"] if b1 > b0 else (oidas[b0]["s"] if b0 < len(oidas) else s)
            paso = (e - s) / (a1 - a0)
            for k, i in enumerate(range(a0, a1)):
                pal[i].update(s=round(s + k * paso, 2), e=round(s + (k + 1) * paso, 2))
    casan = sum(b.size for b in m.get_matching_blocks())
    return [{"w": p["w"], "s": p["s"], "e": p["e"], "p": p["p"]} for p in pal], casan / max(len(gs), 1)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    slug, idioma = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "es")
    pub = pathlib.Path("public") / slug
    wav, guion = pub / "voice.wav", pub / "guion.txt"
    if not wav.exists():
        sys.exit(f"falta {wav}")
    words = oir(wav, idioma)
    if not words:
        sys.exit(f"{wav}: Whisper no oyó ninguna palabra")
    if guion.exists():
        words, parecido = con_guion(words, guion.read_text(encoding="utf-8"))
        print(f"con el guion: {parecido:.0%} de sus palabras casan con lo oído" + ("  (OJO: ¿es el guion de esta voz?)" if parecido < 0.8 else ""))
    else:
        print("sin public/<slug>/guion.txt: las frases de cues.py deben ir como las escribió Whisper (mira words.json)")
    out = pathlib.Path("src/canal") / slug / "words.json"
    out.write_text(json.dumps(words, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{out}: {len(words)} palabras, {words[-1]['e']:.1f} s")


if __name__ == "__main__":
    main()

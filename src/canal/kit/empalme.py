"""Cambia frases de una toma por las de otra, cortando en el silencio.
python src/canal/kit/empalme.py larga.wav arreglo.wav salida.wav "inicio|fin" ["inicio|fin" ...]
Cada par son las primeras y las últimas palabras de una frase (o "inicio|fin larga|fin arreglo"); se busca en las dos tomas
y el trozo de la larga se sustituye por el del arreglo (igualado de volumen)."""
import sys, wave, unicodedata, re, numpy as np
from faster_whisper import WhisperModel

def leer(f):
    with wave.open(f) as w:
        assert w.getsampwidth() == 2 and w.getnchannels() == 1
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768

def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return re.sub(r"[^a-z0-9 ]", "", "".join(c for c in s if unicodedata.category(c) != "Mn")).split()

M = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
def palabras(sr, y):
    y16 = np.interp(np.arange(0, len(y), sr / 16000), np.arange(len(y)), y).astype(np.float32)
    segs = M.transcribe(y16, language="es", beam_size=5, word_timestamps=True)[0]
    out = []
    for s in segs:
        for w in s.words:
            for t in norm(w.word):
                out.append((t, w.start, w.end))
    return out

def buscar(ws, frase, desde=0, final=False):
    f = norm(frase); toks = [w[0] for w in ws]
    for i in range(desde, len(ws) - len(f) + 1):
        if toks[i:i + len(f)] == f:
            return i + len(f) - 1 if final else i
    sys.exit(f"no encuentro '{frase}' en: {' '.join(toks[desde:])}")

def rms10(sr, y):
    n = sr // 100
    return np.sqrt(np.mean(y[:len(y) // n * n].reshape(-1, n) ** 2, axis=1)), n

def corte(sr, y, t, atras):
    """punto en silencio antes (atras) o después de t: primer tramo de 60 ms callado"""
    e, n = rms10(sr, y)
    thr = max(np.percentile(e, 10) * 3, e.max() * 0.015)
    k = min(int(t * 100), len(e) - 1)
    paso = -1 if atras else 1
    while 0 < k < len(e) - 6:
        tramo = e[k - 5:k + 1] if atras else e[k:k + 6]
        if (tramo < thr).all():
            return (k - 2 if atras else k + 3) * n
        k += paso
    return 0 if atras else len(y)

def voz_rms(sr, y):
    e, _ = rms10(sr, y)
    return np.sqrt(np.mean(e[e > e.max() * 0.1] ** 2))

larga, arreglo, salida, pares = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
sr, A = leer(larga); sr2, B = leer(arreglo)
assert sr == sr2
wa, wb = palabras(sr, A), palabras(sr, B)
cortes = []
for par in pares:
    ini, fin, *finb = par.split("|")  # "inicio|fin" o "inicio|fin en la larga|fin en el arreglo"
    ia = buscar(wa, ini); ja = buscar(wa, fin, ia, True)
    ib = buscar(wb, ini); jb = buscar(wb, (finb or [fin])[0], ib, True)
    a0, a1 = corte(sr, A, wa[ia][1], True), corte(sr, A, wa[ja][2], False)
    b0, b1 = corte(sr, B, wb[ib][1], True), corte(sr, B, wb[jb][2], False)
    trozo = B[b0:b1] * (voz_rms(sr, A[a0:a1]) / voz_rms(sr, B[b0:b1]))
    print(f"{ini}…{fin}: larga {a0/sr:.2f}-{a1/sr:.2f} s  ->  arreglo {b0/sr:.2f}-{b1/sr:.2f} s")
    print("   arreglo dice:", " ".join(w[0] for w in wb[ib:jb + 1]))
    cortes.append((a0, a1, trozo))
out, k = [], 0
for a0, a1, trozo in sorted(cortes, key=lambda c: c[0]):
    out += [A[k:a0], trozo]; k = a1
out.append(A[k:])
y = np.clip(np.concatenate(out), -1, 1)
with wave.open(salida, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((y * 32767).astype(np.int16).tobytes())
print(f"{salida}: {len(A)/sr:.2f} s -> {len(y)/sr:.2f} s")

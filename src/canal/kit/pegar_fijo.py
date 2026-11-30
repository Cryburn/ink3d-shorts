"""Pega frases del arreglo en la voz larga con tiempos fijos, para cuando empalme.py se equivoca de silencio.
python src/canal/kit/pegar_fijo.py <slug> <larga.wav> <arreglo.wav> <salida.wav> "a0-a1:b0-b1" ...
a0-a1: tramo de la larga que se quita; b0-b1: tramo del arreglo que entra (segundos). Archivos dentro de public/<slug>/.
Usado en la engrapadora y la corcholata (2026-11-16)."""
import sys, wave, numpy as np


def leer(f):
    with wave.open(f) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def voz_rms(y, sr):  # igual que empalme.py
    n = sr // 100
    e = np.sqrt(np.mean(y[: len(y) // n * n].reshape(-1, n) ** 2, axis=1))
    return np.sqrt(np.mean(e[e > e.max() * 0.1] ** 2))


slug, larga, arreglo, salida, *pares = sys.argv[1:]
P = f"public/{slug}/"
sr, A = leer(P + larga)
sr2, B = leer(P + arreglo)
assert sr == sr2 and pares
out, k = [], 0
for par in pares:
    a, b = par.split(":")
    a0, a1, b0, b1 = (int(float(x) * sr) for x in a.split("-") + b.split("-"))
    assert a0 >= k, f"{par}: se pisa con el anterior"
    trozo = B[b0:b1] * (voz_rms(A[a0:a1], sr) / voz_rms(B[b0:b1], sr))
    out += [A[k:a0], trozo]
    k = a1
out.append(A[k:])
y = np.clip(np.concatenate(out), -1, 1)
with wave.open(P + salida, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((y * 32767).astype(np.int16).tobytes())
print(f"{len(A) / sr:.2f} s -> {len(y) / sr:.2f} s")

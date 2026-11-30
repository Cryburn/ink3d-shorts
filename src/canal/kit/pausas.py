"""Pausa pareja al final de cada frase (unos 0,6 s), sin tocar las de dentro de la frase.

SLUG=pluma python src/canal/kit/pausas.py [segundos]     (desde la carpeta del proyecto, después de palabras.py)
La voz en modo short deja ~0,12 s en todos los silencios, en un punto igual que en una coma: las frases se pisan.
Corta en el punto más callado entre la última palabra de la frase y la primera de la siguiente, mete silencio
y corre los tiempos de words.json. Si ya se hizo sobre esta voice.wav, no lo repite.
"""
import json, os, pathlib, sys, wave
import numpy as np

PAUSA = float(sys.argv[1]) if len(sys.argv) > 1 else 0.55
SLUG = os.environ["SLUG"]
pub, here = pathlib.Path("public") / SLUG, pathlib.Path("src/canal") / SLUG
wav, wj, marca = pub / "voice.wav", here / "words.json", pub / ".pausas"
if marca.exists() and marca.stat().st_mtime > wav.stat().st_mtime:
    sys.exit(f"{SLUG}: las pausas ya están puestas en esta voz")

with wave.open(str(wav)) as f:
    sr, prm = f.getframerate(), f.getparams()
    y = np.frombuffer(f.readframes(f.getnframes()), np.int16).copy()
words = json.loads(wj.read_text(encoding="utf-8"))

def corte(a, b):
    """muestra más callada (ventanas de 10 ms) entre a y b segundos, y su nivel en dB"""
    n = int(0.01 * sr)
    i0, i1 = max(0, int(a * sr)), min(len(y) - n, int(b * sr))
    if i1 <= i0:
        return int((a + b) / 2 * sr), 0.0
    e = [np.sqrt((y[i:i + n].astype(float) ** 2).mean()) / 32768 for i in range(i0, i1, n // 2)]
    db = 20 * np.log10(np.array(e) + 1e-9)
    # el centro del tramo callado más largo, no el mínimo suelto: si no, a veces cortaba justo tras un chasquido
    # o el arranque de la siguiente palabra y se oía un golpe antes del silencio (2026-11-15)
    # el primero que dure 30 ms o más gana al más largo: lo que suena tras un silencio así ya es la frase siguiente
    # (en lata, la «p» de «Pero» quedaba antes del silencio y el resto de la palabra después)
    mejor, ini = (0, 0), None
    for j, q in enumerate(np.r_[db <= SILENCIO, False]):
        if q and ini is None:
            ini = j
        elif not q and ini is not None:
            if j - ini >= 6 and mejor[0] < 6:
                mejor = (j - ini, ini)
            elif mejor[0] < 6:
                mejor = max(mejor, (j - ini, ini))
            ini = None
    if mejor[0] == 0:
        k = int(np.argmin(db))
    else:
        k = mejor[1] + mejor[0] // 2
    return i0 + k * (n // 2) + n // 2, float(db[k])


# Los tiempos de Whisper van adelantados: a veces el punto "más callado" de la ventana caía aún dentro de la última
# palabra (a -19 dB, 2026-11-15) y el silencio entraba de golpe: se oía la palabra cortada. Ahora solo se corta en
# silencio de verdad (bajo -42 dB), buscando más allá si hace falta, y con fundido de 15 ms; si no hay, no se pone pausa.
SILENCIO, F = -42.0, int(0.015 * sr)

trozos, ultimo, extra, puestas, saltadas = [], 0, 0.0, 0, []
for i, w in enumerate(words[:-1]):
    nxt = words[i + 1]
    nxt["s"], nxt["e"] = round(nxt["s"] + extra, 3), round(nxt["e"] + extra, 3)
    if not any(c in w["p"] for c in ".?!"):
        continue
    hueco = (nxt["s"] - extra) - (w["e"] - extra)
    falta = PAUSA - min(max(hueco, 0.0), 0.12)  # el silencio que ya hay no pasa de 0,12 s en modo short
    if falta <= 0.02:
        continue
    a = max(w["e"] - extra - 0.03, ultimo / sr + 0.05)
    for b in (0.10, 0.30):
        c, db = corte(a, nxt["s"] - extra + b)
        if db <= SILENCIO:
            break
    else:
        saltadas.append(f'{w["w"]} ({w["e"] - extra:.1f} s, {db:.0f} dB)')
        continue
    trozos += [y[ultimo:c], np.zeros(int(falta * sr), np.int16)]
    ultimo, extra, puestas = c, extra + falta, puestas + 1
    nxt["s"], nxt["e"] = round(nxt["s"] + falta, 3), round(nxt["e"] + falta, 3)
trozos.append(y[ultimo:])
# fundido de 15 ms a cada lado de cada silencio metido
rampa = np.sin(np.linspace(0, np.pi / 2, F)) ** 2
for j in range(0, len(trozos) - 1, 2):
    for t, r in ((j, rampa[::-1]), (j + 2, rampa)):
        p = trozos[t].astype(float)
        m = min(F, len(p))
        if t == j:
            p[-m:] *= r[-m:]
        else:
            p[:m] *= r[:m]
        trozos[t] = p.astype(np.int16)
out = np.concatenate(trozos)
with wave.open(str(wav), "wb") as f:
    f.setparams(prm)
    f.writeframes(out.tobytes())
wj.write_text(json.dumps(words, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
marca.write_text(f"{PAUSA}\n", encoding="utf-8")
total = len(out) / sr
print(f"{SLUG}: {puestas} pausas de {PAUSA} s, voz {total:.1f} s, {len(words) / total:.2f} palabras por segundo")
if saltadas:
    print(f"  sin silencio limpio, no se alarga la pausa tras: {', '.join(saltadas)}")

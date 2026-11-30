"""Motor de sonido de los shorts (todo sintetizado en kit/sintes.py, sin muestras de terceros).

Música suave sin batería (colchón, teclas en negras y un bajo largo) que se aparta cuando habla la voz; efectos discretos;
mezcla a -14 LUFS con lo que se sale del final doblado sobre el principio, porque el vídeo da la vuelta. Cada corto elige
su vuelta de cuatro acordes (grados de Re mayor, 0 = Re) y pone sus efectos:

    k = Corto(__file__, 'olla', grados=(5, 3, 0, 4), sin_bajo=[(a, z)])
    k.estallido(); k.piezas({...}); k.nombres([...]); k.fx(t, señal, db)
    k.mezclar()     (desde la carpeta del estudio) -> public/<slug>/mix.wav
"""
import json, pathlib, subprocess, sys
import numpy as np

import sintes as M

SR, FPS = M.SR, M.FPS
ESC = [2, 4, 6, 7, 9, 11, 13]  # Re mayor, en semitonos desde Do
NOMBRE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
nota = lambda m: f"{NOMBRE[m % 12]}{m // 12 - 1}"


def acorde(g):
    """Grado g de Re mayor: bajo entre Sol1 y Fa#2, colchón una octava arriba y arpegio (con la octava) dos arriba."""
    pc = [ESC[(g + k) % 7] + 12 * ((g + k) // 7) for k in (0, 2, 4)]
    b = 36 + pc[0] % 12 if 36 + pc[0] % 12 < 43 else 24 + pc[0] % 12
    i = [p - pc[0] for p in pc]
    return nota(b), [nota(b + 12 + d) for d in i], [nota(b + 24 + d) for d in i + [12]]


# ---------------------------------------------------------------- efectos sueltos
def silbido(dur, fc=3600, bw=0.5):
    """Vapor o aire que se escapa: banda de ruido que tiembla, con entrada y salida suaves."""
    dur = max(dur, 0.3)
    return M.ruido(dur, lambda t: fc * (1 + 0.06 * np.sin(t * 23) + 0.04 * np.sin(t * 7)), lambda t: np.minimum(t / 0.15, 1) * np.clip((dur - t) / 0.3, 0, 1), bw)


def burbujas(n=5, paso=0.13):
    """Glu glu: gotas de seno que suben de tono, afinadas en Re mayor."""
    s = np.zeros(int((n * paso + 0.2) * SR))
    for k in range(n):
        t = M.tt(0.09)
        f0 = M.hz(["D4", "E4", "F#4", "A4"][int(4 * M.rng.random())])
        b = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.5 * t / 0.09)) / SR) * np.sin(np.pi * t / 0.09) ** 2
        i = int(k * paso * (0.8 + 0.4 * M.rng.random()) * SR)
        s[i: i + len(b)] += b * (0.7 + 0.3 * M.rng.random())
    return s


def serie(golpe, n, paso, var=0.2):
    """El mismo golpe repetido n veces cada 'paso' s, con un poco de desorden: traqueteo, tic tic, gotas."""
    x0 = golpe()
    s = np.zeros(int((n * paso * (1 + var / 2) + 0.1) * SR) + len(x0))  # el desorden puede correr el último golpe
    for k in range(n):
        x = golpe()
        i = int(k * paso * (1 + var * (M.rng.random() - 0.5)) * SR)
        s[i: i + len(x)] += x * (0.65 + 0.35 * M.rng.random())
    return s


def zumbido(dur):
    """Motor prendido: 50 Hz y sus armónicos con un temblor lento, más un soplido grave."""
    t = M.tt(max(dur, 0.5))
    s = np.sin(2 * np.pi * 50 * t) + 0.7 * np.sin(2 * np.pi * 100 * t) + 0.35 * np.sin(2 * np.pi * 150 * t) + 0.15 * np.sin(2 * np.pi * 250 * t)
    s = s * (1 + 0.12 * np.sin(2 * np.pi * 3.1 * t)) + 0.25 * M.filt(M.blanco(len(t)), lo=80, hi=500)
    return s * np.minimum(t / 0.3, 1) * np.clip((t[-1] - t) / 0.3, 0, 1)


# ---------------------------------------------------------------- el corto
class Corto:
    def __init__(self, archivo, slug, grados=(0, 5, 3, 4), sin_bajo=()):
        self.C = json.loads((pathlib.Path(archivo).parent / "tiempos.json").read_text(encoding="utf-8"))
        self.pub = pathlib.Path("public") / slug
        self.grados, self.sin_bajo = grados, sin_bajo
        self.N = int(np.ceil((self.S("fin") + 0.5) * FPS)) * SR // FPS
        self.COLA = 4 * SR
        M.N = self.N + self.COLA  # los buses miden M.N: se mezcla con cola y al final se dobla sobre el principio
        self.b = M.Bus()

    def S(self, k):
        return self.C[k]["s"]

    def W(self, k, i):
        w = self.C[k]["w"]
        return w[i if i < 0 else min(i, len(w) - 1)]

    def fx(self, t, x, db, p=0.0, envio=0.15):
        M.fx(self.b, "", t, x, db, p, envio)

    # lo que comparten todos
    def estallido(self, t=0.5):
        """El objeto terminado revienta y las piezas salen volando."""
        self.fx(t, M.golpe(True), -7)
        self.fx(t, M.whoosh(0.08, 0.7, 500, 2600, 700), -15)
        self.fx(t, M.cristal(), -22, 0.2)

    def piezas(self, arma, chicas=()):
        """Cada pieza cae y encaja cuando la voz la nombra (la caída dura 0,36 s); las chicas hacen clic, las demás golpe."""
        for k, a in arma.items():
            cae = a + 0.36
            self.fx(a, M.whoosh(0.32, 0.08, 900, 2400, 1800, curva=2), -26, -0.2)
            if k in chicas:
                self.fx(cae, M.clic(), -13, 0.15)
            else:
                self.fx(cae, M.aterriza(), -13)
                self.fx(cae, M.toc(), -19)

    def nombres(self, ts):
        """Cada pieza que la voz bautiza se ilumina en lima: dos notas, La y Re."""
        for a in ts:
            self.fx(a - 0.05, M.notas_seguidas(["A5", "D6"], 0.075, 0.6, 0.2), -16, 0.2, 0.3)

    def velos(self, ventanas):
        """El plano azul entra y sale con un whoosh chico con el pico en el corte."""
        for a, z in ventanas:
            for c in (a, z):
                self.fx(c + 0.3, M.whoosh(0.3, 0.45, 300, 2200, 900), -21)

    # ---------------------------------------------------------------- música y mezcla
    def musica(self):
        vueltas = max(1, round(self.N / SR / 10))  # cada vuelta de cuatro acordes dura unos 10 s (96 BPM)
        compas = self.N / (4 * vueltas)
        pulso = compas / 4
        acordes = [acorde(g) for g in self.grados]
        pista = {"pad": np.zeros((M.N, 2)), "ep": np.zeros(M.N), "bajo": np.zeros(M.N)}
        memo = {}
        cache = lambda k, f: memo[k] if k in memo else memo.setdefault(k, f())

        def poner(k, i, x):
            i = int(i)
            n = min(len(x), M.N - i)
            pista[k][i: i + n] += x[:n]

        for b in range(4 * vueltas):
            raiz, pad, arp = acordes[b % 4]
            i0 = b * compas
            poner("pad", i0, cache(("pad", b % 4), lambda: M.pad(pad, compas / SR, 0.6, 1.2, 1000)))
            poner("bajo", i0, cache(("bajo", raiz), lambda: M.bajo(raiz, 0.9 * compas / SR, 0.3)))
            for j, n in enumerate([0, 2, 1, 3]):
                poner("ep", i0 + j * pulso, [0.9, 0.55, 0.7, 0.55][j] * cache(("ep", arp[n]), lambda: M.ep(arp[n], 1.1, 0.5)))
        # el bajo sale y vuelve en 0,4 s alrededor de cada plano azul: el cambio de textura marca la explicación
        t = np.arange(M.N) / SR
        hueco = np.ones(M.N)
        for a, z in self.sin_bajo:
            hueco *= 1 - np.clip(np.minimum(t - (a - 0.4), (z + 0.4) - t) / 0.4, 0, 1)
        m = M.nivelar(pista["pad"]) * 10 ** (-6 / 20)
        m = m + M.pan(M.nivelar(pista["ep"]) * 10 ** (-12 / 20), 0.15)
        return m + M.pan(M.nivelar(pista["bajo"]) * 10 ** (-10 / 20) * hueco, 0)

    def voz(self):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(self.pub / "voice.wav"), "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
        v = np.frombuffer(raw, np.float32).astype(float)
        out = np.zeros(M.N)
        out[: min(len(v), self.N)] = v[: self.N]
        return M.pan(out, 0)

    def mezclar(self):
        v, m = self.voz(), self.musica()
        lv = M.lufs(v[: self.N])
        m *= 10 ** ((lv - 18 - M.lufs(m[: self.N])) / 20)  # la música 18 LU por debajo de la voz
        env = M.media_movil(np.abs(v[:, 0]), int(0.03 * SR))  # y se aparta 6 dB cuando habla, sin bombeo
        habla = np.clip(env / np.percentile(env[env > 1e-4], 60), 0, 1)
        m *= (10 ** (-6.0 * M.media_movil(habla, int(0.35 * SR)) / 20))[:, None]
        g = 10 ** ((lv + 5) / 20)  # los efectos se nivelaron a ~0 dB; se ponen en la escala de la voz, por debajo
        x = v + m + g * (M.filt(self.b.x, hi=12000, orden=1) + 0.35 * M.convolver(self.b.envio, M.sala()))
        y = x[: self.N].copy()
        y[: self.COLA] += x[self.N:]  # lo que suena después del último fotograma vuelve a entrar al principio
        M.N = self.N
        for _ in range(4):
            y = M.limitar(y * 10 ** ((-14 - M.lufs(y)) / 20), -1.5)
        M.escribir(y, self.pub / "mix.wav")
        print(f"{self.pub.name}/mix.wav {self.N / SR:.2f} s, {M.lufs(y):.1f} LUFS, pico real {M.pico_real(y):.1f} dBTP")

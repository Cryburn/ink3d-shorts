"""Sintetizadores y mezcla de los shorts: todo se genera aquí con numpy (no hay muestras de audio de terceros).

Notas en Re mayor (hz() se niega a dar una nota fuera de la escala), efectos sueltos (golpe, whoosh, clic...),
bus de efectos, sala, volumen integrado BS.1770 (lufs) y limitador sobre el pico real. Lo usa kit/sonido.py.
"""
import wave
import numpy as np

SR, FPS = 48000, 60
N = 30 * SR  # lo fija Corto según la duración de cada short
rng = np.random.default_rng(7)

PC = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
ESCALA = {"D", "E", "F#", "G", "A", "B", "C#"}


def hz(n):
    nombre, octava = n[:-1], int(n[-1])
    assert nombre in ESCALA, f"{n} no está en Re mayor"
    return 440 * 2 ** ((PC[nombre] + 12 * (octava + 1) - 69) / 12)

# ---------------------------------------------------------------- herramientas
def tt(dur):
    return np.arange(int(dur * SR)) / SR


def filt(x, lo=None, hi=None, orden=2):
    """Paso alto en lo y paso bajo en hi, de fase cero por FFT (no retrasa el ataque)."""
    pad = 8192
    y = np.concatenate([x, np.zeros((pad,) + x.shape[1:])])
    f = np.fft.rfftfreq(len(y), 1 / SR)
    H = np.ones_like(f)
    if hi:
        H /= np.sqrt(1 + (f / hi) ** (2 * orden))
    if lo:
        H /= np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * orden))
    Y = np.fft.rfft(y, axis=0) * (H[:, None] if y.ndim == 2 else H)
    return np.fft.irfft(Y, len(y), axis=0)[: len(x)]


NFFT, HOP = 1024, 256
VENTANA = np.hanning(NFFT)


def ruido(dur, fc, amp, bw=0.8):
    """Ruido cuyo espectro cambia con el tiempo: banda en fc(t) Hz, bw octavas de ancho, volumen amp(t)."""
    nfr = int(dur * SR / HOP) + 2
    t = np.arange(nfr) * HOP / SR
    f = np.fft.rfftfreq(NFFT, 1 / SR)
    lf = np.log2(np.maximum(f, 20)[None] / np.asarray(fc(t), float)[:, None])
    mag = np.exp(-0.5 * (lf / bw) ** 2) * np.asarray(amp(t), float)[:, None]
    fr = np.fft.irfft(mag * np.exp(2j * np.pi * rng.random(mag.shape)), NFFT, axis=1) * VENTANA
    out = np.zeros(nfr * HOP + NFFT)
    for i in range(nfr):
        out[i * HOP : i * HOP + NFFT] += fr[i]
    return out[NFFT // 2 : NFFT // 2 + int(dur * SR)]


def blanco(n):
    return rng.standard_normal(n)


def pan(x, p):
    """Mono a estéreo de potencia constante; p de -1 (izquierda) a 1 (derecha), número o vector."""
    a = (np.asarray(p, float) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * np.sqrt(2)


def media_movil(x, w):
    c = np.cumsum(np.concatenate([[0.0], x]))
    i = np.arange(len(x))
    a, b = np.clip(i - w // 2, 0, len(x)), np.clip(i + w // 2 + 1, 0, len(x))
    return (c[b] - c[a]) / (b - a)


def nivelar(x):
    """Normaliza por volumen percibido aproximado (el tramo de 50 ms más fuerte, como la ponderación K: corta
    por debajo de 40 Hz y da más peso arriba de 2 kHz). Con un corte más alto, los subgraves salían enormes."""
    m = x if x.ndim == 1 else x.mean(1)
    k = filt(m, lo=40, orden=1)
    k = k + 0.7 * filt(k, lo=2000)
    return x / np.sqrt(media_movil(k**2, int(0.05 * SR)).max() + 1e-12)


def sala(rt=0.55, dur=1.3):
    """La reverb corta que comparte todo: ruido estéreo que decae, más oscuro al final, con 12 ms de predelay."""
    t = tt(dur)
    r = rng.standard_normal((len(t), 2))
    ir = 0.5 * filt(r, lo=1500) * np.exp(-6.9 * t / (rt * 0.45))[:, None] + filt(r, hi=3500) * np.exp(-6.9 * t / rt)[:, None]
    ir[: int(0.012 * SR)] = 0
    return ir / np.sqrt((ir**2).sum() / 2)


def convolver(x, ir):
    L = 1 << (len(x) + len(ir) - 1).bit_length()
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], L) * np.fft.rfft(ir[:, c], L), L)[: len(x)] for c in range(2)], 1)


# ---------------------------------------------------------------- timbres
def pluck(n, dur=0.7, dec=0.3, brillo=1.0):
    """El único timbre con nota de los efectos: pluck suave de ataque corto y cola corta."""
    f, t = hz(n), tt(dur)
    s = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1 + 0.9 * (k - 1)) / dec)
            for k, a in [(1, 1), (2, 0.45 * brillo), (3, 0.16 * brillo), (4, 0.07 * brillo)] if f * k < 16000)
    s = s * (1 - np.exp(-t / 0.0012))
    return s + 0.12 * brillo * filt(blanco(len(t)) * np.exp(-t / 0.0015), lo=2500)


def acorde_pluck(notas, dur=1.2, dec=0.5, brillo=1.0):
    return sum(pluck(n, dur, dec, brillo) for n in notas)


def saw(f, t):
    ph = rng.random() * 2 * np.pi
    return sum(np.sin(k * (2 * np.pi * f * t + ph)) / k for k in range(1, int(9000 / f) + 1))


def pad(notas, dur, ataque=0.2, suelta=0.6, brillo=1800):
    """Colchón de sierras desafinadas (4 voces por nota, abiertas en estéreo) y filtrado."""
    t = tt(dur + suelta)
    L, R = np.zeros(len(t)), np.zeros(len(t))
    for n in notas:
        f = hz(n)
        for j, c in enumerate((-12, -5, 5, 12)):
            v = saw(f * 2 ** (c / 1200), t)
            if j % 2:
                L, R = L + 0.35 * v, R + v
            else:
                L, R = L + v, R + 0.35 * v
    st = filt(filt(np.stack([L, R], 1), hi=brillo), lo=170, orden=1)  # el grave es del bajo: sin barro en 300-500 Hz
    # suelta / 3: el acorde que sale se funde con el que entra (con / 4 se cortaba en seco en cada cambio)
    e = (1 - np.exp(-t / (ataque / 3))) * np.where(t > dur, np.exp(-(t - dur) / (suelta / 3)), 1)
    return st * e[:, None]


def ep(n, dur=0.9, dec=0.45):
    """Piano eléctrico de FM 1:1 (armónicos enteros, en la tonalidad): las teclas de la música."""
    f, t = hz(n), tt(dur)
    s = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / 0.12) * np.sin(2 * np.pi * f * t)) * np.exp(-t / dec)
    s += 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-t / (dec * 0.3))
    return s * (1 - np.exp(-t / 0.002))


def bajo(n, dur, suelta=0.06):
    f, t = hz(n), tt(dur + suelta)
    s = np.tanh(1.5 * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.1 * np.sin(6 * np.pi * f * t)))
    e = (1 - np.exp(-t / 0.004)) * (0.75 + 0.25 * np.exp(-t / 0.12)) * np.where(t > dur, np.exp(-(t - dur) / (suelta / 4)), 1)
    return filt(s * e, hi=900)


def bombo(suave=False):
    t = tt(0.45)
    f = hz("F#1") + 115 * np.exp(-t / 0.028)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.2) * (1 - np.exp(-t / 0.0008))
    s = np.tanh(1.4 * s) + 0.25 * filt(blanco(len(t)) * np.exp(-t / 0.002), lo=1200)
    return filt(s, hi=220) if suave else s


def palmas():
    t = tt(0.35)
    e = sum(np.where(t >= d, np.exp(-(t - d) / 0.004), 0) for d in (0, 0.009, 0.018))
    e += np.where(t >= 0.02, 0.6 * np.exp(-(t - 0.02) / 0.09), 0)
    return filt(blanco(len(t)) * e, lo=1100, hi=5000)


def charles(abierto=False):
    t = tt(0.4 if abierto else 0.08)
    return filt(blanco(len(t)) * np.exp(-t / (0.11 if abierto else 0.016)), lo=7000)


def caja():
    t = tt(0.25)
    return filt(blanco(len(t)) * np.exp(-t / 0.07), lo=900, hi=7000) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04)


def platillo(dur=2.2, dec=0.75):
    t = tt(dur)
    return filt(rng.standard_normal((len(t), 2)), lo=4500, hi=15000) * np.exp(-t / dec)[:, None]


def platillo_inverso(dur):
    """Platillo al revés que crece hasta la entrada de un tramo: prepara el cambio. Se pone en (entrada - dur)."""
    x = platillo(dur + 0.4, 0.5)[::-1][-int(dur * SR):].copy()
    x[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))[:, None]
    return x


# ---------------------------------------------------------------- efectos
def toc():
    t = tt(0.35)
    s = filt(pluck("B2", 0.35, 0.07, 0.4) + 0.5 * pluck("B3", 0.35, 0.04, 0.2), hi=900)
    return s + 0.4 * filt(blanco(len(t)) * np.exp(-t / 0.008), hi=500)


def papel(dur=0.16, fc=4200):
    return ruido(dur, lambda t: fc * (1 + 0.3 * t / dur), lambda t: np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2, 0.9)


def aterriza():
    t = tt(0.25)
    s = 0.8 * filt(blanco(len(t)) * np.exp(-t / 0.02), hi=1800) + 0.6 * np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.05)
    return s * (1 - np.exp(-t / 0.001))


def clic():
    t = tt(0.14)
    def uno(t):
        return filt(blanco(len(t)) * np.exp(-t / 0.0012), lo=1800, hi=9000) + 0.5 * np.sin(2 * np.pi * hz("F#7") * t) * np.exp(-t / 0.003)
    s, r = uno(t), int(0.055 * SR)
    s[r:] += 0.35 * uno(t[: len(t) - r])
    return s


def tecla():
    t = tt(0.05)
    return filt(blanco(len(t)) * np.exp(-t / 0.004), lo=1200, hi=6000) * (0.7 + 0.3 * rng.random())


def tic(fuerte=1.0):
    t = tt(0.03)
    return fuerte * filt(blanco(len(t)) * np.exp(-t / 0.0015), lo=3000, hi=9000)


def cristal(iman=False):
    t, f = tt(0.5), hz("D7")
    s = 0.6 * filt(blanco(len(t)) * np.exp(-t / 0.0008), lo=3000)
    s += (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.09) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.04)) * (1 - np.exp(-t / 0.0008))
    if iman:
        s += 0.9 * np.sin(2 * np.pi * 160 * t) * np.exp(-t / 0.03) + 0.4 * filt(blanco(len(t)) * np.exp(-t / 0.01), hi=900)
    return s


def whoosh(antes, despues, f0, f1, f2, bw=0.7, curva=3.0, p0=0.0, p1=0.0, p2=None):
    """Sube con potencia 'curva' hasta su pico (en 'antes' s) y cae; el ancla es el pico. Panorama p0 a p1 a p2."""
    dur = antes + despues
    amp = lambda t: np.where(t < antes, (t / antes) ** curva, np.exp(-(t - antes) / max(despues / 3, 1e-3)))
    fc = lambda t: np.where(t < antes, f0 * (f1 / f0) ** (t / antes), f1 * (f2 / f1) ** ((t - antes) / despues))
    x = ruido(dur, fc, amp, bw)
    t = tt(dur)[: len(x)]
    p2 = p1 if p2 is None else p2
    p = np.where(t < antes, p0 + (p1 - p0) * t / antes, p1 + (p2 - p1) * (t - antes) / despues)
    return pan(x, p), int(antes * SR)


def subida_inversa(dur):
    """Cola de reverb de un acorde de Re al revés, más aire: crece y muere seca en el corte (ancla al final)."""
    c = acorde_pluck(["D4", "F#4", "A4", "D5"], 2.0, 0.4)
    t = tt(2.0)
    cola = c * np.exp(-t / 0.9) + 0.3 * filt(blanco(len(t)) * np.exp(-t / 0.5), lo=2000)
    x = cola[::-1][-int(dur * SR):].copy()
    x[-int(0.003 * SR):] *= np.linspace(1, 0, int(0.003 * SR))
    return x, len(x) - 1


def subida_hasta(dur, nota_baja="A2"):
    """Subida que acelera hasta el corte: ruido que abre más una sierra en La que se aclara. Ancla al final."""
    x = ruido(dur, lambda t: 300 * (7000 / 300) ** (t / dur), lambda t: (t / dur) ** 2.2, 0.9)
    t = tt(dur)[: len(x)]
    tono = filt(saw(hz(nota_baja), t) + 0.6 * saw(hz("A3"), t), hi=2500) * (t / dur) ** 2.5
    x = nivelar(x) + 0.5 * nivelar(tono)
    x[-int(0.003 * SR):] *= np.linspace(1, 0, int(0.003 * SR))
    return x, len(x) - 1


def golpe(grande=False):
    """Impacto cálido: subgrave que cae hasta Re1 y un golpe de ruido apagado."""
    t = tt(1.6 if grande else 1.1)
    f = hz("D1") + 45 * np.exp(-t / 0.07)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.7 if grande else 0.45)) * (1 - np.exp(-t / 0.001))
    s = np.tanh(1.3 * s) + (0.7 if grande else 0.5) * filt(blanco(len(t)) * np.exp(-t / 0.03), hi=1400)
    return s


def sello():
    t = tt(0.4)
    f = 55 + 60 * np.exp(-t / 0.03)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) + 0.9 * filt(blanco(len(t)) * np.exp(-t / 0.015), hi=2500)
    return s * (1 - np.exp(-t / 0.0006))


def marca(tam="normal"):
    """Sonido de marca de Paid: La que sube a Re (5 a 8) y se queda. 'grande' lo pone en acorde, 'chico' es breve."""
    dec = {"chico": 0.25, "normal": 0.6, "grande": 1.1}[tam]
    a = pluck("A5", 1.0, 0.3, 0.8)
    d = pluck("D6", 2.4, dec, 0.8) + 0.25 * pluck("D7", 2.4, dec * 0.5, 0.5)
    if tam == "grande":
        d = d + 0.8 * acorde_pluck(["D5", "F#5", "A5"], 2.4, dec, 0.7) + 0.6 * pluck("D4", 2.4, dec, 0.5)
    g = int(0.075 * SR)
    s = np.zeros(g + len(d))
    s[: len(a)] += 0.8 * a
    s[g:] += d
    return s


def notas_seguidas(notas, paso, dur=0.5, dec=0.18):
    g = int(paso * SR)
    s = np.zeros(g * (len(notas) - 1) + int(dur * SR))
    for i, n in enumerate(notas):
        s[i * g : i * g + int(dur * SR)] += pluck(n, dur, dec)
    return s


def ticks(dur, n, final=True):
    """Contador que frena: n tics con la curva de entrada de la cifra (p3out), el último un poco más fuerte."""
    s = np.zeros(int(dur * SR) + 2000)
    for k in range(1, n + 1):
        u = 1 - (1 - k / n) ** (1 / 3)
        x = tic(1.6 if (final and k == n) else 1.0)
        i = int(u * dur * SR)
        s[i : i + len(x)] += x
    return s


def rodillo(dur=0.4):
    s = np.zeros(int(dur * SR) + 12000)
    for k in range(10):
        i = int(dur * SR * (k / 10) ** 1.4)
        x = filt(tic(1.0), lo=1500, hi=6000) + 0.3 * tic(0.6)
        s[i : i + len(x)] += x
    t = tt(0.25)
    golpecito = filt(blanco(len(t)) * np.exp(-t / 0.012), hi=1500) + 0.5 * np.sin(2 * np.pi * 220 * t) * np.exp(-t / 0.03)
    i = int(dur * SR)
    s[i : i + len(t)] += 0.8 * golpecito
    return s


# ---------------------------------------------------------------- montaje
def fotograma(f):
    return f / FPS


class Bus:
    def __init__(self):
        self.x = np.zeros((N, 2))
        self.envio = np.zeros((N, 2))

    def poner(self, t, x, db, p=0.0, envio=0.15, ancla=0, nivel=True):
        x = nivelar(x) if nivel else x
        st = (pan(x, p) if x.ndim == 1 else x) * 10 ** (db / 20)
        i0 = int(round(t * SR)) - ancla
        a, b = max(i0, 0), min(i0 + len(st), N)
        if b > a:
            self.x[a:b] += st[a - i0 : b - i0]
            self.envio[a:b] += envio * st[a - i0 : b - i0]
        return i0, st


def fx(bus, cue, t, señal, db, p=0.0, envio=0.15, modo="ataque"):
    x, ancla = señal if isinstance(señal, tuple) else (señal, 0)
    x = nivelar(x)
    # un clic o un tic tiene el pico hasta 18 dB sobre su cuerpo: se baja entero hasta 9,5 dB de margen, sin recortarlo
    x = x / max(1.0, np.abs(x).max() / 3.0)
    bus.poner(t, x, db, p, envio, ancla, nivel=False)

# ---------------------------------------------------------------- volumen y pico
K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
K2 = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def lufs(x):
    """Volumen integrado de BS.1770 (ponderación K, bloques de 400 ms y doble puerta)."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    z = np.exp(-2j * np.pi * f / SR)
    H = lambda b, a: (b[0] + b[1] * z + b[2] * z**2) / (a[0] + a[1] * z + a[2] * z**2)
    y = np.fft.irfft(np.fft.rfft(x, axis=0) * (H(*K1) * H(*K2))[:, None], len(x), axis=0)
    w, h = int(0.4 * SR), int(0.1 * SR)
    e = np.array([(y[i : i + w] ** 2).mean(0).sum() for i in range(0, len(y) - w + 1, h)])
    l = -0.691 + 10 * np.log10(e + 1e-20)
    e1 = e[l > -70]
    rel = -0.691 + 10 * np.log10(e1.mean()) - 10
    return -0.691 + 10 * np.log10(e[(l > -70) & (l > rel)].mean())


def sobremuestrear(x, k=4):
    X = np.fft.rfft(x, axis=0)
    Y = np.zeros((len(x) * k // 2 + 1, 2), complex)
    Y[: len(X)] = X
    return np.fft.irfft(Y, len(x) * k, axis=0) * k


def pico_real(x):
    return 20 * np.log10(np.abs(sobremuestrear(x)).max())


def limitar(x, techo_db=-1.6, ataque=0.003, suelta=0.05):
    """Limitador con anticipación sobre el pico real (4x): en cada tramo que pasa del techo, baja la ganancia
    antes del pico ('ataque') y la devuelve despacio ('suelta')."""
    techo = 10 ** (techo_db / 20)
    pk = np.abs(sobremuestrear(x)).reshape(len(x), 4, 2).max((1, 2))
    nec = np.minimum(1, techo / np.maximum(pk, 1e-12))
    g = np.ones(len(x))
    malo = np.flatnonzero(nec < 1)
    if len(malo):
        cortes = np.flatnonzero(np.diff(malo) > 1)
        a, z = int(ataque * SR), int(suelta * SR)
        for ini, fin in zip(np.r_[malo[0], malo[cortes + 1]], np.r_[malo[cortes], malo[-1]]):
            m = nec[ini : fin + 1].min()
            i0, i1 = max(ini - a, 0), min(fin + z, len(x) - 1)
            forma = np.ones(i1 - i0 + 1)
            forma[: ini - i0] = 1 - (1 - m) * 0.5 * (1 - np.cos(np.pi * np.arange(ini - i0) / max(ini - i0, 1)))
            forma[ini - i0 : fin - i0 + 1] = m
            r = i1 - fin
            forma[fin - i0 + 1 :] = m + (1 - m) * 0.5 * (1 - np.cos(np.pi * np.arange(1, r + 1) / max(r, 1)))
            g[i0 : i1 + 1] = np.minimum(g[i0 : i1 + 1], forma)
    return x * g[:, None]


def escribir(x, ruta):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    v = np.clip(np.round(x * 8388607), -8388608, 8388607).astype("<i4")
    with wave.open(str(ruta), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(v.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())



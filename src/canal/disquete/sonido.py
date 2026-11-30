"""Música y efectos del disquete: python src/canal/disquete/sonido.py (desde la carpeta del estudio) -> public/disquete/mix.wav"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "kit"))
from sonido import Corto, M, serie, silbido, zumbido

k = Corto(__file__, "disquete", grados=(0, 5, 3, 4))
S, W, fx = k.S, k.W, k.fx

# caen el CD y el disquete al empezar, y el llavero cuando lo nombra
for t in (0.25, 0.7, S("no_saco") + 0.9):
    fx(t + 0.4, M.aterriza(), -14)
    fx(t + 0.4, M.toc(), -20)
# cada vuelta de presentación lleva su whoosh
for c in ("disco_luz", "cabia_menos", "ano2000"):
    fx(S(c) - 0.1, M.whoosh(0.3, 0.5, 400, 2400, 900), -22)
fx(S("disco_luz") + 0.6, M.cristal(), -20, 0.2)  # el disco sale de la caja y brilla
# la torre de disquetes sube con ticks y se derrumba con el truco
fx(S("trescientos"), M.ticks(1.6, 16), -20, -0.1)
fx(S("truco") - 0.1, M.golpe(), -15)
# el problema: grabado de fábrica, no se puede guardar
fx(S("fabrica"), M.golpe(), -18)
fx(S("no_guardar"), serie(M.toc, 3, 0.07, 0.1), -18)
# se borra y se vuelve a escribir
fx(S("se_borraba") + 0.3, silbido(0.8, 3000, 0.3), -24)
fx(S("volvias"), serie(M.tecla, 6, 0.08, 0.2), -20)
# la persiana metálica, el disco que gira, la disquetera que mastica
fx(S("persiana") + 0.1, M.clic(), -14, 0.2)
fx(S("magnetico"), zumbido(1.2), -28)
fx(S("metias"), M.whoosh(0.2, 0.15, 600, 1800, 1200), -20)
fx(S("masticara"), serie(M.tic, 14, 0.07, 0.3), -15)
fx(S("archivo"), M.notas_seguidas(["A5", "D6"], 0.075, 0.6, 0.2), -17, 0.2, 0.3)
# tareas, partidas, documento: cada salto lleva su nota
for i, c in enumerate(("tareas", "partidas", "documento")):
    fx(S(c), M.notas_seguidas([["D5", "F#5", "A5"][i]], 0.07, 0.5, 0.2), -18, 0.1)
# el llavero: los cinco disquetes salen, la luz parpadea, se cuelga de las llaves
fx(S("cinco"), serie(M.clic, 5, 0.12, 0.1), -17)
fx(S("tambien"), serie(M.tic, 10, 0.125, 0.05), -24, 0.2)
fx(S("llaves"), serie(M.cristal, 3, 0.18, 0.3), -22, -0.1)
# lo más raro: plano general y el disquete viaja saltando a 2011
fx(S("raro") - 0.3, M.whoosh(0.4, 0.8, 300, 2000, 800), -20)
fx(S("sony") + 0.1, serie(M.toc, 4, (S("ano2011") - S("sony")) / 4, 0.1), -18)
fx(S("boton"), M.clic(), -14)
fx(W("pregunta", -1), M.marca("normal"), -15, 0, 0.3)
k.mezclar()

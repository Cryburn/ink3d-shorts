"""Música y efectos de la pluma: python src/canal/pluma/sonido.py (desde la carpeta del estudio) -> public/pluma/mix.wav"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "kit"))
from sonido import Corto, M, serie, silbido

k = Corto(__file__, "pluma", grados=(0, 5, 3, 4))
S, W, fx = k.S, k.W, k.fx

# cada pieza nueva cae y encaja; las chicas hacen clic
k.piezas({"bolita": S("bolita"), "hoyito": S("hoyito"), "tapa": S("tapa"), "seis": S("seis") - 0.2, "clip": S("pestana"),
          "agujerito": S("agujerito"), "tapa_fin": S("permiso")}, chicas=("bolita", "hoyito", "clip", "agujerito"))
k.nombres([W(c, -1) for c in ("n_punta", "n_resp", "n_clip", "n_agujero")])
# la tinta entra al popote y luego escurre en gotas
fx(S("tinta0"), silbido(0.9, 900, 0.6), -26)
for c in ("escurre", "alrededor"):
    fx(S(c) + 0.2, serie(M.tic, 4, 0.45, 0.1), -20)
# escribe sobre el papel
fx(S("abajo") - 0.2, serie(M.tecla, 14, 0.09, 0.4), -24)
# atorada, y el aire que entra por el respiradero
fx(S("atora"), M.golpe(), -20)
fx(S("aire"), M.whoosh(0.3, 0.5, 400, 2400, 900), -22)
# se rueda y se cae de la mesa
fx(S("rueda") + 0.3, M.rodillo(1.2), -20)
fx(S("se_cae") + 0.2, M.golpe(), -16)
# la tapa se pierde, la muerden y se atora
fx(S("sale"), M.whoosh(0.2, 0.3, 700, 2000, 1200), -22)
fx(S("muerde"), M.clic(), -14)
fx(S("muerde") + 0.3, M.whoosh(0.4, 0.8, 300, 2000, 800), -20)
fx(S("paso"), M.golpe(), -18)
fx(S("deja_pasar"), silbido(1.4, 2600, 0.3), -24)
# las tres tapas caen en fila
for c in ("un_hoyo", "varios", "ninguno"):
    fx(S(c) + 0.4, M.toc(), -18)
fx(W("no_baja", -1), M.marca("normal"), -15, 0, 0.3)
k.mezclar()

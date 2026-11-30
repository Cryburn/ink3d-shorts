"""Fotogramas en los momentos pedidos y una hoja de contactos: python src/canal/kit/hoja.py Comp slug cue[+seg] ...  (desde la carpeta del proyecto)"""
import json, re, subprocess, sys, pathlib

comp, slug, pedidos = sys.argv[1], sys.argv[2], sys.argv[3:]
tj = json.load(open(f"src/canal/{slug}/tiempos.json", encoding="utf-8"))
frames = []
for p in pedidos:
    m = re.match(r"([a-z_0-9]+)([+-][0-9.]+)?$", p)
    frames.append(int(round((tj[m[1]]["s"] + float(m[2] or 0)) * 60)))
env = {**__import__("os").environ, "COMP": comp}
out = subprocess.run(["node", "fotogramas.mjs", *map(str, frames)], env=env, capture_output=True, text=True, shell=True)
donde = out.stdout.strip().splitlines()[-1].removeprefix("en ").strip()
if out.returncode:
    sys.exit(out.stderr[-1500:])
fotos = [f"{donde}/{comp.lower()}-{f:04d}.jpg" for f in frames]
cols = 6
filas = -(-len(fotos) // cols)
ins = sum((["-i", f] for f in fotos), [])
pads = "".join(f"[{i}:v]scale=270:480[v{i}];" for i in range(len(fotos)))
xs = "|".join(f"{(i % cols) * 270}_{(i // cols) * 480}" for i in range(len(fotos)))
hoja = f"{donde}/{comp.lower()}-hoja.jpg"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex", pads + "".join(f"[v{i}]" for i in range(len(fotos))) + f"xstack=inputs={len(fotos)}:layout={xs}:fill=white", "-frames:v", "1", hoja], check=True)
print(hoja)
print(" ".join(f"{i + 1}:{p}={f}" for i, (p, f) in enumerate(zip(pedidos, frames))))

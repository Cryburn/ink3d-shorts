"""Textura de papel de acuarela para poner encima de todo el cuadro (se multiplica): manchas grandes y suaves,
moteado, grano fino y unas fibras. Casi blanca: oscurece como mucho un 9 %.

python src/canal/kit/papel.py      (desde la carpeta del estudio) -> public/kit/papel.png
"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920
rng = np.random.default_rng(7)


def nube(sigma, amp):
    """Ruido suavizado a la escala 'sigma' (px), centrado en 0 y con desviación 'amp'."""
    im = Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))
    a = np.asarray(im, np.float32)
    return (a - a.mean()) / (a.std() + 1e-6) * amp


v = 1 - 0.035 + nube(90, 0.02) + nube(22, 0.012) + nube(3, 0.008) + rng.normal(0, 0.012, (H, W))
fib = Image.new("L", (W, H), 0)
d = ImageDraw.Draw(fib)
for _ in range(420):
    x, y, a, L = rng.random() * W, rng.random() * H, rng.random() * np.pi, 8 + rng.random() * 26
    q = [(x + L * k / 4 * np.cos(a + 0.3 * np.sin(k)), y + L * k / 4 * np.sin(a + 0.3 * np.sin(k))) for k in range(5)]
    d.line(q, fill=int(90 + rng.random() * 120), width=1)
v -= np.asarray(fib.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255 * 0.035
v = np.clip(v, 0.9, 1.0)
rgb = np.stack([v, v * 0.992, v * 0.975], -1)   # papel un poco cálido
out = pathlib.Path("public/kit")
out.mkdir(parents=True, exist_ok=True)
Image.fromarray((rgb * 255).round().astype(np.uint8)).save(out / "papel.png", optimize=True)
print(f"papel.png: media {rgb.mean():.3f}, mínimo {rgb.min():.3f}")

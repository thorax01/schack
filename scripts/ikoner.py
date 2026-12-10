"""Ritar appikonerna icon-192.png och icon-512.png (kör: python scripts/ikoner.py).

Ikonen: en springare i elfenben framför ett schackbräde i trä.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

MAPP = Path(__file__).resolve().parent.parent
S = 1024


def rita():
    img = Image.new("RGB", (S, S), (42, 29, 20))
    d = ImageDraw.Draw(img)
    rutor = 6
    sz = S / rutor
    for r in range(rutor):
        for f in range(rutor):
            d.rectangle([f * sz, r * sz, (f + 1) * sz, (r + 1) * sz], fill=(232, 207, 166) if (r + f) % 2 == 0 else (154, 106, 65))
    # mörk vinjett så att pjäsen syns
    v = Image.new("L", (S, S), 0)
    ImageDraw.Draw(v).ellipse([120, 120, 904, 904], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(120))
    mork = Image.new("RGB", (S, S), (30, 20, 12))
    img = Image.composite(img, mork, v)
    d = ImageDraw.Draw(img)
    skala = 1.9
    profil = [(0.24, 0.26), (0.27, 0.48), (0.23, 0.7), (0.13, 0.88), (0.05, 0.98), (0.0, 0.92), (-0.08, 0.93),
              (-0.17, 0.85), (-0.3, 0.68), (-0.33, 0.59), (-0.27, 0.53), (-0.13, 0.56), (-0.05, 0.5), (-0.15, 0.38), (-0.22, 0.26)]
    pts = [(S / 2 + x * S * 0.55 * skala / 1.9 * 1.6, S * 0.92 - y * S * 0.62) for x, y in profil]
    skugga = Image.new("L", (S, S), 0)
    ImageDraw.Draw(skugga).polygon([(x + 18, y + 18) for x, y in pts], fill=170)
    skugga = skugga.filter(ImageFilter.GaussianBlur(18))
    img.paste((0, 0, 0), (0, 0), skugga)
    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=(244, 234, 216))
    d.rounded_rectangle([S * 0.28, S * 0.74, S * 0.72, S * 0.84], 30, fill=(244, 234, 216))
    d.ellipse([S * 0.41, S * 0.39, S * 0.45, S * 0.43], fill=(42, 29, 20))
    return img


stor = rita()
for st in (192, 512):
    stor.resize((st, st), Image.LANCZOS).save(MAPP / f"icon-{st}.png")
print("Klart")

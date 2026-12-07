"""Draws the app icons: the letter か in its KanjiVG strokes, ink blue on a warm paper square, with a red seal dot.
Run: python tools/make-icons.py   (needs Pillow)"""
import os, json, re
from PIL import Image, ImageDraw
HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "app", "icons"); os.makedirs(OUT, exist_ok=True)
src = open(os.path.join(HERE, "..", "app", "js", "core", "strokes-data.js"), encoding="utf8").read()
STROKES = json.loads(re.search(r"const STROKES = (\{.*\});", src).group(1))
PAPER, PAPER2, INK, SEAL = (255, 246, 232), (255, 226, 186), (47, 72, 170), (232, 72, 85)

def art(maskable):
    S = 1024
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S; d.line([(0, y), (S, y)], fill=tuple(int(PAPER[i] * (1 - t) + PAPER2[i] * t) for i in range(3)) + (255,))
    if not maskable:
        m = Image.new("L", (S, S), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=255); im.putalpha(m)
    k = 0.62 if maskable else 0.8
    off = S / 2 - 54.5 * S / 109 * k
    def P(p): return (off + p[0] * S / 109 * k, off + p[1] * S / 109 * k)
    w = int(10 * S / 109 * k)
    for pts in STROKES["か"]["pts"]:
        xy = [P(p) for p in pts]
        d.line(xy, fill=INK + (255,), width=w, joint="curve")
        for q in (xy[0], xy[-1]): d.ellipse([q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2], fill=INK + (255,))
    r = 60 * k; cx, cy = S / 2 + 330 * k, S / 2 + 330 * k
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=SEAL + (255,))
    return im

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True), ("apple-touch-icon.png", 180, True), ("favicon-32.png", 32, False)]:
    art(mask).resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name))
print("icons written")

"""App icons for the installable page (manifest.webmanifest): python3 tools/make_icons.py -> icons/*.png
The same four squares as the favicon. The maskable one fills the whole square and keeps the picture in the safe middle."""
import pathlib
from PIL import Image, ImageDraw
out = pathlib.Path(__file__).resolve().parent.parent / 'icons'
out.mkdir(exist_ok=True)
BG, COL = '#0f0f10', ['#dfe8ff', '#fbefc8', '#fbefc8', '#fff27a']
def icon(size, maskable):
    S = size * 4  # drawn large, scaled down for smooth edges
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle([0, 0, S, S], fill=BG)
    else: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 12 // 64, fill=BG)
    k = (0.62 if maskable else 1) * S / 64  # 64-unit favicon grid, shrunk into the safe zone when maskable
    o = (S - 64 * k) / 2
    for i, c in enumerate(COL):
        x, y = o + (10 + 23 * (i % 2)) * k, o + (10 + 23 * (i // 2)) * k
        d.rectangle([x, y, x + 21 * k, y + 21 * k], fill=c)
    return im.resize((size, size), Image.LANCZOS)
icon(192, False).save(out / 'icon-192.png')
icon(512, False).save(out / 'icon-512.png')
icon(512, True).save(out / 'icon-maskable-512.png')
icon(180, True).convert('RGB').save(out / 'apple-touch-icon.png')
print('icons:', sorted(p.name for p in out.glob('*.png')))

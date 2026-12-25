# Builds the app icons used when the site is added to a phone's home screen (PWA):
# public/icons/icon-192.png, icon-512.png, icon-maskable-512.png and apple-touch-icon.png.
# Same gavel mark as the favicon in index.html, drawn on its 32x32 grid. Needs Pillow:
#   python scripts/make-icons.py
from pathlib import Path
import math

from PIL import Image, ImageDraw

INK, PAPER = '#151513', '#f6f5f1'
out = Path(__file__).resolve().parent.parent / 'public' / 'icons'
out.mkdir(exist_ok=True)


def mark(size, padding=0.0):
    """The gavel from the favicon in index.html, drawn on its 32x32 grid, scaled to `size` and
    inset by `padding` (a fraction) for maskable icons. Drawn 4x larger, then reduced, for smooth edges."""
    big = size * 4
    img = Image.new('RGB', (big, big), INK)
    d = ImageDraw.Draw(img)
    inner = big * (1 - 2 * padding)
    k = inner / 32
    o = big * padding
    p = lambda x, y: (o + x * k, o + y * k)
    # The head: a 16x8 block centred on (13, 11), turned 40 degrees anticlockwise.
    a = math.radians(-40)
    corners = [(-8, -4), (8, -4), (8, 4), (-8, 4)]
    d.polygon([p(13 + x * math.cos(a) - y * math.sin(a), 11 + x * math.sin(a) + y * math.cos(a)) for x, y in corners], fill=PAPER)
    d.line([p(15.5, 13.5), p(24, 23)], fill=PAPER, width=round(3.6 * k))
    r = 1.8 * k
    d.ellipse([p(24, 23)[0] - r, p(24, 23)[1] - r, p(24, 23)[0] + r, p(24, 23)[1] + r], fill=PAPER)
    d.rounded_rectangle([p(4, 25), p(17, 28.5)], radius=round(1.2 * k), fill=PAPER)
    return img.resize((size, size), Image.LANCZOS)


mark(192).save(out / 'icon-192.png', optimize=True)
mark(512).save(out / 'icon-512.png', optimize=True)
mark(512, padding=0.1).save(out / 'icon-maskable-512.png', optimize=True)  # safe zone for round icons
mark(180).save(out / 'apple-touch-icon.png', optimize=True)
print('icons written to', out)

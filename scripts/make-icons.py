# Builds the app icons used when the site is added to a phone's home screen (PWA):
# public/icons/icon-192.png, icon-512.png, icon-maskable-512.png and apple-touch-icon.png.
# Same "IPL" mark as the favicon in index.html, drawn on its 32x32 grid. Needs Pillow:
#   python scripts/make-icons.py
from pathlib import Path
from PIL import Image, ImageDraw

INK, PAPER = '#151513', '#f6f5f1'
out = Path(__file__).resolve().parent.parent / 'public' / 'icons'
out.mkdir(exist_ok=True)


def mark(size, padding=0.0):
    """The favicon's strokes, scaled to `size`, inset by `padding` (a fraction) for maskable icons."""
    img = Image.new('RGB', (size, size), INK)
    d = ImageDraw.Draw(img)
    inner = size * (1 - 2 * padding)
    k = inner / 32
    o = size * padding
    p = lambda x, y: (o + x * k, o + y * k)
    w = round(4 * k)
    d.line([p(5, 8), p(5, 24)], fill=PAPER, width=w)
    d.line([p(12, 24), p(12, 10), p(15, 10)], fill=PAPER, width=w, joint='curve')
    d.arc([p(11.5, 10), p(18.5, 17)], start=-90, end=90, fill=PAPER, width=w)
    d.line([p(15, 17), p(12, 17)], fill=PAPER, width=w)
    d.line([p(24, 8), p(24, 22), p(30, 22)], fill=PAPER, width=w, joint='curve')
    return img


mark(192).save(out / 'icon-192.png', optimize=True)
mark(512).save(out / 'icon-512.png', optimize=True)
mark(512, padding=0.1).save(out / 'icon-maskable-512.png', optimize=True)  # safe zone for round icons
mark(180).save(out / 'apple-touch-icon.png', optimize=True)
print('icons written to', out)

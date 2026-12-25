# Builds public/og-image.png, the 1200x630 picture shown when the site link is shared
# (WhatsApp, X, LinkedIn...). Needs Pillow and Windows fonts: python scripts/make-og-image.py public/og-image.png
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
W, H = 1200, 630
img = Image.new('RGB', (W, H), '#151513')
d = ImageDraw.Draw(img)
F = 'C:/Windows/Fonts/'
def font(name, size):
    return ImageFont.truetype(F + name, size)
# Team-colour stripes across the top, like the app's masthead.
colors = ['#f9cd05', '#004ba0', '#d71920', '#3a225d', '#ff822a', '#17479e', '#ec1c24', '#1b2133', '#a72056', '#2a3990']
w = W / len(colors)
for i, c in enumerate(colors):
    d.rectangle([i * w, 0, (i + 1) * w, 18], fill=c)
title = font('bahnschrift.ttf', 120)
title.set_variation_by_name('Bold')
d.text((70, 120), 'Auction Room', font=title, fill='#f6f5f1')
d.text((74, 268), 'The IPL-style cricket auction game for friends', font=font('segoeuib.ttf', 40), fill='#f9cd05')
y = 360
for line in ['Bid live from your phones, with RTM and a server clock', 'Build your Playing 12 as you buy', 'ChatGPT, Claude and Gemini rank the teams and crown the winner']:
    d.ellipse([78, y + 14, 92, y + 28], fill='#f9cd05')
    d.text((112, y), line, font=font('segoeui.ttf', 32), fill='#e6e4dc')
    y += 56
d.text((70, 560), 'auction.siftainahmad.com  ·  free, no sign-up', font=font('segoeuib.ttf', 28), fill='#9a988f')
img.save(out, optimize=True)
print(out)

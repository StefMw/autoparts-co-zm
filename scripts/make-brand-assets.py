#!/usr/bin/env python3
"""Generate branded share/placeholder assets for production:
- og-cover.jpg (1200x630): Open Graph default + store/garage banner
- placeholder-part.png (800x800): neutral fallback for listings without photos
"""
from PIL import Image, ImageDraw, ImageFilter
import os

INK = (15, 23, 42)      # #0f172a
BRAND = (209, 15, 21)   # #d20f15
ORANGE = (249, 115, 22) # #f97316

logo = Image.open("public/logo.png").convert("RGBA")

def paste_dark(img: Image.Image, box, alpha=55) -> Image.Image:
    """Paste a darkened copy of img into box (cover-fit)."""
    tw, th = box
    src = img.copy()
    ratio = max(tw / src.width, th / src.height)
    src = src.resize((int(src.width * ratio) + 1, int(src.height * ratio) + 1), Image.LANCZOS)
    left = (src.width - tw) // 2
    top = (src.height - th) // 2
    src = src.crop((left, top, left + tw, top + th)).convert("RGBA")
    src.putalpha(alpha)
    img.alpha_composite(src, (0, 0))
    return img

# ---------- OG cover 1200x630 ----------
W, H = 1200, 630
og = Image.new("RGBA", (W, H), INK + (255,))
d = ImageDraw.Draw(og)
# subtle diagonal brand glow
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([-200, 100, 500, 700], fill=BRAND + (38,))
gd.ellipse([850, -150, 1500, 450], fill=ORANGE + (30,))
og.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))

# right-side part-photo strip, faded towards left
collage = Image.new("RGBA", (W, H), (0, 0, 0, 0))
sources = ["public/demo/parts/turbo-1.jpg", "public/demo/parts/gearbox-1.jpg",
           "public/demo/parts/brake-pads-1.jpg", "public/demo/parts/tyres-1.jpg"]
tiles = [(760, 0, 440, 315), (760, 315, 440, 315), (980, 0, 220, 315), (980, 315, 220, 315)]
for (x, y, tw, th), s in zip(tiles, sources):
    im = Image.open(s).convert("RGBA")
    ratio = max(tw / im.width, th / im.height)
    im = im.resize((int(im.width * ratio) + 1, int(im.height * ratio) + 1), Image.LANCZOS)
    im = im.crop(((im.width - tw) // 2, (im.height - th) // 2, (im.width - tw) // 2 + tw, (im.height - th) // 2 + th))
    im.putalpha(95)
    collage.alpha_composite(im, (x, y))
og.alpha_composite(collage.filter(ImageFilter.GaussianBlur(0.6)))
# left-to-right dark veil over strip
veil = Image.new("RGBA", (W, H), (0, 0, 0, 0))
vd = ImageDraw.Draw(veil)
for x in range(600, W):
    a = int(200 * (1 - (x - 600) / (W - 600)) ** 1.2)
    vd.line([(x, 0), (x, H)], fill=INK + (a,))
og.alpha_composite(veil)

# logo + tagline
lw = 560
lh = int(lw * logo.height / logo.width)
lg = logo.resize((lw, lh), Image.LANCZOS)
og.alpha_composite(lg, (80, 170))
d = ImageDraw.Draw(og)
d.rounded_rectangle([84, 470, 1000, 530], 12, fill=(255, 255, 255, 18))
try:
    from PIL import ImageFont
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
except Exception:
    font = None
d.text((104, 486), "Spare parts - Breaking yards - Mechanics - All 10 provinces", fill=(226, 232, 240, 255), font=font)
d.rectangle([84, 560, 148, 566], fill=BRAND + (255,))

og.convert("RGB").save("public/og-cover.jpg", "JPEG", quality=88, optimize=True)
print("og-cover.jpg", os.path.getsize("public/og-cover.jpg") // 1024, "KB")

# ---------- placeholder-part 800x800 ----------
S = 800
ph = Image.new("RGBA", (S, S), (241, 245, 249, 255))
pd = ImageDraw.Draw(ph)
pd.ellipse([80, 80, 720, 720], fill=(226, 232, 240, 255))
lw2 = 420
lh2 = int(lw2 * logo.height / logo.width)
lg2 = logo.resize((lw2, lh2), Image.LANCZOS)
ph.alpha_composite(lg2, ((S - lw2) // 2, (S - lh2) // 2))
ph.convert("RGB").save("public/placeholder-part.png", "PNG", optimize=True)
print("placeholder-part.png", os.path.getsize("public/placeholder-part.png") // 1024, "KB")

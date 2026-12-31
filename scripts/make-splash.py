#!/usr/bin/env python3
"""Generate iOS launch (splash) screens for the Autoparts PWA.
Dark brand background with the logo centered - the native app launch feel.
"""
from PIL import Image
import os

LOGO = "public/logo.png"
OUT = "public/splash"
BG = (15, 23, 42, 255)  # #0f172a ink-950

os.makedirs(OUT, exist_ok=True)
logo = Image.open(LOGO).convert("RGBA")

# (width, height, CSS media query for apple-touch-startup-image)
SIZES = [
    (1290, 2796, "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"),
    (1179, 2556, "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"),
    (1170, 2532, "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"),
    (828, 1792, "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)"),
    (750, 1334, "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)"),
    (2048, 2732, "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)"),
]

links = []
for w, h, media in SIZES:
    canvas = Image.new("RGBA", (w, h), BG)
    # logo width = 40% of splash width, keep aspect
    lw = int(w * 0.40)
    lh = int(lw * logo.height / logo.width)
    im = logo.resize((lw, lh), Image.LANCZOS)
    canvas.alpha_composite(im, ((w - lw) // 2, (h - lh) // 2))
    rgb = canvas.convert("RGB")
    path = f"{OUT}/splash-{w}x{h}.png"
    rgb.save(path, "PNG", optimize=True)
    print(f"wrote {path} ({os.path.getsize(path)//1024} KB)")
    links.append(f'<link rel="apple-touch-startup-image" media="{media}" href="/splash/splash-{w}x{h}.png"/>')

with open(f"{OUT}/links.html", "w") as f:
    f.write("\n      ".join(links))
print("links written to", f"{OUT}/links.html")

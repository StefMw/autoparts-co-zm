#!/usr/bin/env python3
"""Generate branded demo images for Autoparts.co.zm (placeholders that
look intentional - replaced by real photography when available)."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = "/home/z/my-project/autoparts/public/demo"
os.makedirs(OUT, exist_ok=True)

NAVY = (15, 23, 42)
ORANGE = (249, 115, 22)
AMBER = (245, 158, 11)
SLATE = (51, 65, 85)
GREY = (148, 163, 184)
LIGHT = (241, 245, 249)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

def font(size, bold=True):
    try:
        return ImageFont.truetype(FONT_BOLD if bold else FONT, size)
    except Exception:
        return ImageFont.load_default()

def gear_icon(d, cx, cy, r, color, teeth=10):
    import math
    import math
    d.ellipse([int(cx-r), int(cy-r), int(cx+r), int(cy+r)], outline=color, width=max(3, int(r//5)))
    for i in range(teeth):
        a = i * (360/teeth) * math.pi / 180
        x1 = cx + (r) * math.cos(a); y1 = cy + (r) * math.sin(a)
        x2 = cx + (r*1.35) * math.cos(a); y2 = cy + (r*1.35) * math.sin(a)
        d.line([x1, y1, x2, y2], fill=color, width=max(4, int(r//4)))
    d.ellipse([int(cx-r*0.35), int(cy-r*0.35), int(cx+r*0.35), int(cy+r*0.35)], outline=color, width=max(3, int(r//6)))

def wrench_icon(d, cx, cy, r, color):
    import math
    d.line([int(cx-r*0.5), int(cy+r*0.6), int(cx+r*0.5), int(cy-r*0.6)], fill=color, width=max(6, int(r//3)))
    d.ellipse([int(cx+r*0.2-r*0.45), int(cy-r*1.0), int(cx+r*0.2+r*0.45), int(cy-r*0.3)], outline=color, width=max(5, int(r//4)))

IMAGES = {
    # name: (label, sublabel, style)
    "engine": ("ENGINE PARTS", "Complete engines, heads, turbos"),
    "gearbox": ("GEARBOX", "Transmissions & drivetrain"),
    "brake-pads": ("BRAKE PADS", "Pads, discs & calipers"),
    "alternator": ("ALTERNATOR", "Charging & starting system"),
    "headlight": ("HEADLIGHTS", "Lighting & electrical"),
    "water-pump": ("WATER PUMP", "Cooling system"),
    "tail-light": ("TAIL LIGHTS", "Lighting & electrical"),
    "turbo": ("TURBOCHARGER", "Forced induction"),
    "shocks": ("SHOCK ABSORBERS", "Suspension & steering"),
    "mirror": ("DOOR MIRROR", "Body parts"),
    "bearing": ("WHEEL BEARINGS", "Suspension & steering"),
    "starter": ("STARTER MOTOR", "Charging & starting system"),
    "tyres": ("NEW TYRES", "Wheels, rims & tyres"),
    "used-tyres": ("USED TYRES", "70%+ tread remaining"),
    "rims": ("ALLOY RIMS", "Wheels, rims & tyres"),
    "bumper": ("REAR BUMPER", "Body parts"),
    "radio": ("AUDIO SYSTEM", "Accessories"),
    "battery": ("CAR BATTERY", "12V 65Ah with warranty"),
    "oil": ("ENGINE OIL", "Filters & lubricants"),
    "oil-filter": ("OIL FILTER", "Filters & lubricants"),
    "brake-chamber": ("BRAKE CHAMBER", "Truck & bus parts"),
    "hydraulic-filter": ("HYDRAULIC FILTER", "Plant machinery parts"),
    "snorkel": ("SNORKEL KIT", "4x4 & off-road"),
    "donor-yard": ("DONOR VEHICLE", "Breaking yard inventory"),
    "ad-tyres": ("ZAM TYRES", "Advertisement - sponsored"),
    "hero-parts": ("EVERY PART HAS A PLACE", "Zambia's automotive marketplace"),
    "workshop": ("WORKSHOP", "Book trusted mechanics"),
}

def make_image(name, label, sublabel, w=960, h=720):
    img = Image.new("RGB", (w, h), NAVY)
    d = ImageDraw.Draw(img)
    # subtle diagonal texture
    for i in range(-h, w, 46):
        d.line([i, h, i + h, 0], fill=(20, 30, 52), width=14)
    # accent bar
    d.rectangle([0, h-10, w, h], fill=ORANGE)
    # vignette circle
    cx, cy = w//2, int(h*0.42)
    r = int(min(w, h) * 0.30)
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=(22, 33, 58))
    # icon by keyword
    kw = name.split("-")[0]
    if kw in ("tyres", "used-tyres", "rims", "ad-tyres"):
        d.ellipse([cx-r*0.6, cy-r*0.6, cx+r*0.6, cy+r*0.6], outline=ORANGE, width=int(r*0.14))
        d.ellipse([cx-r*0.3, cy-r*0.3, cx+r*0.3, cy+r*0.3], outline=AMBER, width=int(r*0.08))
        for a in range(0, 360, 30):
            import math
            ang = a*math.pi/180
            d.line([cx+ (r*0.6)*math.cos(ang), cy+(r*0.6)*math.sin(ang), cx+(r*0.9)*math.cos(ang), cy+(r*0.9)*math.sin(ang)], fill=GREY, width=6)
    elif kw in ("engine", "gearbox", "turbo", "water-pump", "bearing", "hydraulic-filter"):
        gear_icon(d, cx, cy, r*0.5, ORANGE)
        gear_icon(d, cx+r*0.55, cy-r*0.45, r*0.28, GREY)
    elif kw in ("brake-pads", "brake-chamber"):
        d.arc([cx-r*0.5, cy-r*0.5, cx+r*0.5, cy+r*0.5], 20, 340, fill=ORANGE, width=int(r*0.12))
        d.ellipse([cx-r*0.14, cy-r*0.14, cx+r*0.14, cy+r*0.14], fill=AMBER)
    elif kw in ("battery",):
        d.rounded_rectangle([cx-r*0.6, cy-r*0.35, cx+r*0.6, cy+r*0.35], radius=18, outline=ORANGE, width=8)
        d.rectangle([cx-r*0.12, cy-r*0.48, cx+r*0.12, cy-r*0.32], fill=ORANGE)
        d.line([cx-r*0.25, cy, cx-r*0.05, cy], fill=AMBER, width=8)
        d.line([cx+r*0.05, cy, cx+r*0.25, cy], fill=AMBER, width=8)
    elif kw in ("oil", "oil-filter", "donor-yard", "snorkel", "mirror", "bumper", "radio", "headlight", "tail-light", "shocks", "alternator", "starter", "water-pump", "workshop"):
        wrench_icon(d, cx, cy, r*0.6, ORANGE)
    else:
        gear_icon(d, cx, cy, r*0.5, ORANGE)
    # label
    f1 = font(44 if w >= 900 else 34)
    f2 = font(22 if w >= 900 else 18, bold=False)
    tw = d.textlength(label, font=f1)
    d.text(((w-tw)//2, h*0.68), label, fill=(255, 255, 255), font=f1)
    tw2 = d.textlength(sublabel, font=f2)
    d.text(((w-tw2)//2, h*0.68+62), sublabel, fill=GREY, font=f2)
    img.save(os.path.join(OUT, f"{name}.jpg"), quality=82)

for name, (label, sub) in IMAGES.items():
    size = (1600, 900) if name.startswith("hero") else (960, 720)
    make_image(name, label, sub, *size)

# favicon / PWA icons
def make_icon(size, path):
    img = Image.new("RGB", (size, size), NAVY)
    d = ImageDraw.Draw(img)
    cx, cy = size//2, size//2
    gear_icon(d, cx, cy, int(size*0.28), ORANGE, teeth=9)
    d.rectangle([0, size-int(size*0.09), size, size], fill=ORANGE)
    img.save(path, quality=90)

os.makedirs("/home/z/my-project/autoparts/public/icons", exist_ok=True)
make_icon(512, "/home/z/my-project/autoparts/public/icons/icon-512.png")
make_icon(192, "/home/z/my-project/autoparts/public/icons/icon-192.png")
make_icon(180, "/home/z/my-project/autoparts/public/icons/apple-touch-icon.png")

print(f"Generated {len(IMAGES)} demo images + icons in {OUT}")

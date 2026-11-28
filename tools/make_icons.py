"""App icon and splash for the Android project, from the lab's icon scene (docs/img/icon_scene.jpg).
    python tools/make_icons.py
Writes the launcher icons (square, round, adaptive foreground) and every splash.png in android/app/src/main/res."""
import glob
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
src = Image.open(os.path.join(ROOT, "docs", "img", "icon_scene.jpg")).convert("RGB")
# the kitten in its basket: a square around the face
s = min(src.width, 360)
cx, cy = src.width // 2, 400
art = src.crop((cx - s // 2, cy - s // 2 - 10, cx + s // 2, cy + s // 2 - 10)).resize((512, 512), Image.LANCZOS)
CREAM = (246, 220, 196)


def rounded(img: Image.Image, r: float) -> Image.Image:
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, img.width - 1, img.height - 1), radius=int(img.width * r), fill=255)
    out = Image.new("RGBA", img.size)
    out.paste(img, (0, 0), m)
    return out


for d, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    folder = os.path.join(RES, f"mipmap-{d}")
    a = art.resize((px, px), Image.LANCZOS)
    rounded(a, 0.22).save(os.path.join(folder, "ic_launcher.png"))
    rounded(a, 0.5).save(os.path.join(folder, "ic_launcher_round.png"))
    # adaptive foreground: 108 dp canvas, the art fills it (the launcher mask keeps the middle 72 dp)
    fg = art.resize((px * 108 // 48, px * 108 // 48), Image.LANCZOS)
    fg.save(os.path.join(folder, "ic_launcher_foreground.png"))

# splash: cream with the icon in the middle, at the size of each existing splash file
for f in glob.glob(os.path.join(RES, "drawable*", "splash.png")):
    w, h = Image.open(f).size
    img = Image.new("RGB", (w, h), CREAM)
    side = int(min(w, h) * 0.42)
    icon = rounded(art.resize((side, side), Image.LANCZOS), 0.24)
    img.paste(icon, ((w - side) // 2, (h - side) // 2), icon)
    img.save(f)

# the adaptive icon's background colour
bg = os.path.join(RES, "values", "ic_launcher_background.xml")
open(bg, "w", encoding="utf-8").write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F6DCC4</color>\n</resources>\n')
print("icons and splash written")

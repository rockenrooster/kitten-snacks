"""Icons of the web app (home-screen launch), from the lab's icon scene.
    python tools/make_web_icons.py   ->   public/icons/icon-192.png, icon-512.png, apple-touch-icon.png"""
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(os.path.join(ROOT, "docs", "img", "icon_scene.jpg")).convert("RGB")
s = min(src.width, 360)
cx, cy = src.width // 2, 400
art = src.crop((cx - s // 2, cy - s // 2 - 10, cx + s // 2, cy + s // 2 - 10)).resize((512, 512), Image.LANCZOS)
out = os.path.join(ROOT, "public", "icons")
os.makedirs(out, exist_ok=True)
for px in (192, 512):
    art.resize((px, px), Image.LANCZOS).save(os.path.join(out, f"icon-{px}.png"))
art.resize((180, 180), Image.LANCZOS).save(os.path.join(out, "apple-touch-icon.png"))
print("web icons written")

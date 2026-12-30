"""
Turns the rendered PNG files into the WebP images of the website.

    python web/render/pack.py <renders> site/assets [only names containing this]
"""

import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
only = sys.argv[3] if len(sys.argv) > 3 else ""


def pack(file):
    name = file.stem
    size = (1600, 1500)
    if "-turn-" in name or "-scroll-" in name:
        device, frame = name.split("-", 1)
        out, size = dst / "spin" / device / f"{frame}.webp", (1200, 750) if "scroll" in frame else (960, 720)
    elif name in ("wall", "boards", "knoll") or "-step-" in name or "-board-" in name:
        out = dst / f"{name}.webp"
    else:
        return 0
    image = Image.open(file)
    if name == "wall":
        size = (2000, 1125)
        image = image.convert("RGB")
        image.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652)).save(dst / "og.jpg", quality=86)
    image.thumbnail(size, Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    image.save(out, quality=82, method=4)
    return out.stat().st_size


with ThreadPoolExecutor(6) as pool:  # Pillow releases the GIL while it encodes
    sizes = list(pool.map(pack, [f for f in sorted(src.glob("*.png")) if only in f.name]))
print(f"{sum(sizes) / 1e6:.1f} MB")

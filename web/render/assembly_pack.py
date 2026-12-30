"""
Empaqueta los PNG RGBA completos como secuencias WebP transparentes.

    python web/render/assembly_pack.py <frames> site/assets/assembly [ids...]

Sólo publica una secuencia cuando existen sus 24 cuadros de 1200 x 900. El
manifiesto se actualiza de forma progresiva y nunca anuncia una secuencia parcial.
"""
import json
import sys
from pathlib import Path

from PIL import Image

FRAMES = 24
WIDTH, HEIGHT = 1200, 900
QUALITY = 78


def complete(folder):
    return all((folder / f"{i:02d}.png").is_file() for i in range(FRAMES))


def main():
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    wanted = set(sys.argv[3:])
    dst.mkdir(parents=True, exist_ok=True)
    manifest_path = dst / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    for folder in sorted(src.iterdir()):
        if not folder.is_dir() or (wanted and folder.name not in wanted):
            continue
        if not complete(folder):
            print("incompleta:", folder.name)
            continue
        out = dst / folder.name
        out.mkdir(parents=True, exist_ok=True)
        for i in range(FRAMES):
            image = Image.open(folder / f"{i:02d}.png").convert("RGBA")
            if image.size != (WIDTH, HEIGHT):
                raise SystemExit(f"{folder.name}/{i:02d}: tamaño {image.size}")
            image.save(out / f"{i:02d}.webp", "WEBP", quality=QUALITY, method=6)
        manifest[folder.name] = {"frames": FRAMES, "width": WIDTH, "height": HEIGHT}
        print("publicada:", folder.name)
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(p.stat().st_size for p in dst.glob("*/*.webp"))
    print(f"{len(manifest)} secuencias, {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main()

"""
Empaqueta los PNG RGBA completos como secuencias WebP transparentes.

    python web/render/assembly_pack.py <frames> site/assets/assembly [ids...]

Sólo publica una secuencia cuando existen sus 24 cuadros de 1200 x 900. El
manifiesto se actualiza de forma progresiva y nunca anuncia una secuencia parcial.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

FRAMES = 24
WIDTH, HEIGHT = 1200, 900
QUALITY = 78


def complete(folder):
    return all((folder / f"{i:02d}.png").is_file() for i in range(FRAMES))


def encode(job):
    source, target = job
    image = Image.open(source).convert("RGBA")
    if image.size != (WIDTH, HEIGHT):
        raise ValueError(f"{source}: tamaño {image.size}")
    image.save(target, "WEBP", quality=QUALITY, method=6)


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
        jobs = [(folder / f"{i:02d}.png", out / f"{i:02d}.webp") for i in range(FRAMES)]
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(encode, jobs))
        manifest[folder.name] = {"frames": FRAMES, "width": WIDTH, "height": HEIGHT}
        print("publicada:", folder.name)
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(p.stat().st_size for p in dst.glob("*/*.webp"))
    print(f"{len(manifest)} secuencias, {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main()

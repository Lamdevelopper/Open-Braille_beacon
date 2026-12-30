"""
Gathers the finished images and the board files in one folder, `recursos/`.

    python web/render/collect.py <renders>
"""

import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = Path(sys.argv[1]), ROOT / "recursos"
NAMES = {"receiver": "clip", "tag": "tag"}
STILLS = {
    "wall": "tag-en-la-pared", "boards": "las-dos-placas", "knoll": "todas-las-piezas", "clip": None, "pair": None, "button": None,
    "receiver-clip": "clip-por-detras",
}

for folder in ("renders", "ensamble", "secuencias", "pcb"):
    shutil.rmtree(OUT / folder, ignore_errors=True)


def copy(src, *dst):
    target = OUT.joinpath(*dst)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, target)


for name, title in STILLS.items():
    if title and (SRC / f"{name}.png").exists():
        copy(SRC / f"{name}.png", "renders", f"{title}.png")
for old, new in NAMES.items():
    copy(SRC / f"{old}-scroll-00.png", "renders", f"{new}-cerrado.png")
    copy(SRC / f"{old}-scroll-39.png", "renders", f"{new}-desarmado.png")
    for file in sorted(SRC.glob(f"{old}-step-*.png")):
        copy(file, "ensamble", f"{new}-paso-{file.stem[-1]}.png")
    for kind, title in (("turn", "girar"), ("scroll", "desarmar")):
        for file in sorted((ROOT / "site/assets/spin" / old).glob(f"{kind}-*.webp")):
            copy(file, "secuencias", f"{new}-{title}", f"{file.stem[-2:]}.webp")
    board = ROOT / "hardware" / old
    copy(SRC / f"{old}-board-front.png", "pcb", new, "frente.png")
    copy(SRC / f"{old}-board-back.png", "pcb", new, "atras.png")
    copy(board / f"obb-{old}-schematic.pdf", "pcb", new, "esquema.pdf")
    copy(board / f"obb-{old}.step", "pcb", new, "modelo-3d.step")
    copy(SRC.parent / "glb" / f"{old}-board.glb", "pcb", new, "modelo-3d.glb")
    for ext in ("kicad_pcb", "kicad_sch", "kicad_pro"):
        copy(board / f"obb-{old}.{ext}", "pcb", new, "kicad", f"obb-{old}.{ext}")
    for file in ("bom.csv", "positions.csv", "assembly-top.pdf"):
        copy(board / "fabrication" / file, "pcb", new, "fabricacion", file)
    for file in sorted((board / "fabrication").glob("*.zip")):
        copy(file, "pcb", new, "fabricacion", file.name)
size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
print(f"{sum(1 for f in OUT.rglob('*') if f.is_file())} files, {size / 1e6:.0f} MB")

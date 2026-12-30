"""Vistas frontales ortotráficas de la PCB de la baliza para las tres rutas de compra.

    python web/render/board_stills.py <models> <work> <site/assets> [smd bare]

Conserva el encuadre de tag-board-front.webp: 675 x 1500 RGBA, cámara frontal
ortográfica a escala 9,6 y el estudio de shots.py. SMD lleva los 10 componentes
superficiales; bare parte del GLB sin componentes exportado con --no-components.
"""
import argparse
import sys
from pathlib import Path

import bpy
from mathutils import Matrix
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import assembly as a  # noqa: E402
import scene as sc  # noqa: E402


def old_studio():
    sc.world((0.95, 0.97, 1), 0.42)
    sc.area("top", (-3, -6, 22), (0, 0, 0), 12, 1900)
    sc.area("left", (-20, -9, 5), (0, 0, 0), 5, 2100, size_y=18)
    sc.area("edge", (16, 5, 7), (0, 0, 0), 3, 2300, (1, 0.97, 0.93), size_y=18)
    sc.area("front", (7, -24, 4), (0, 0, 0), 14, 1500)


def render(name, models, work, out):
    scene = sc.reset()
    m = sc.mats()
    if name == "smd":
        board = a.tag_board_smd(m)
    else:
        board = sc.group("bare-board", [o for g in sc.dress_board(sc.glb(models / "glb" / "tag-board-bare.glb", Matrix.Translation((0, 0, 4.5 * a.MM))), m).values() for o in g])
    sc.assembly("tag", {"board": board}, (0, 0, 0), (90, 0, 0), (15, 41, 5.3))
    old_studio()
    cam = sc.camera((0, -60, 0), (0, 0, 0), 100)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 9.6
    scene.render.resolution_x, scene.render.resolution_y = 675, 1500
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.cycles.samples = 96
    png = work / f"tag-board-{name}.png"
    scene.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    image = Image.open(png).convert("RGBA")
    dest = out / f"tag-board-{name}.webp"
    image.save(dest, "WEBP", quality=82, method=4)
    print("BOARD", dest, dest.stat().st_size, flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("models", type=Path)
    parser.add_argument("work", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("names", nargs="*")
    ns = parser.parse_args()
    a.MODELS = ns.models.resolve()
    a.PARTS, a.GLB = a.MODELS / "parts", a.MODELS / "glb"
    ns.work.mkdir(parents=True, exist_ok=True)
    ns.out.mkdir(parents=True, exist_ok=True)
    for name in ns.names or ("smd", "bare"):
        render(name, a.MODELS, ns.work, ns.out)


if __name__ == "__main__":
    main()

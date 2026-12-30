"""
Foto de producto horizontal de las dos PCB reales sobre estudio gris claro.

    python web/render/open_hardware.py <models> <work> <site/assets/open-hardware.webp>

Renderiza las placas sin fondo, una pasada de sombra de contacto sobre la mesa
y las compone sobre un degradado analítico #e3e3e5 -> #f5f5f7 con bordes #f5f5f7.
"""
import argparse
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import assembly as a  # noqa: E402
import scene as sc  # noqa: E402


def render_scene(models, work, out, preview, quality):
    a.MODELS = models.resolve()
    a.PARTS, a.GLB = a.MODELS / "parts", a.MODELS / "glb"
    work.mkdir(parents=True, exist_ok=True)
    scene = sc.reset()
    m = a.tag_materials()
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    width, height = (1200, 600) if preview else (2400, 1200)
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 3

    # La PCB descansa sobre su cara inferior; el portapilas sobresale por debajo
    # del plano de apoyo y queda oculto por la mesa, como en una foto de estudio.
    tag = [a.tag_board_smd(m), a.tag_sw1(m), a.tag_bt1(m)]
    sc.assembly("HardwareTag", dict(zip(("board", "reed", "holder"), tag)),
                location=(-8.0, -1.2, 0.0), rotation=(0, 0, -90), pivot=(15, 41, 4.42))
    board, xiao = a.receiver_board(m), sc.load_xiao(a.MODELS, m, 7.9)
    sc.assembly("HardwareReceiver", {"board": board, "xiao": xiao},
                location=(55.0, 12.0, 0.0), rotation=(0, 0, -18), pivot=(0.6, -11.15, 3.59))

    sc.world((0.94, 0.96, 1.0), 0.30)
    aim = (1.1, 0.15, 0.35)
    sc.area("window-key", (-5, -5, 19), aim, 15, 1150, (1.0, 0.985, 0.97), 12)
    sc.area("strip-fill", (11, -12, 10), aim, 7, 190, (0.93, 0.97, 1.0), 16)
    sc.area("back-softbox", (4, 11, 13), aim, 9, 520, (1.0, 0.98, 0.95), 7)
    sc.area("front-bounce", (-7, -16, 5), aim, 9, 130, (0.96, 0.98, 1.0), 9)

    target = (1.15, 0.22, 0.52)
    direction = sc.Vector((0.06, -0.882, 0.468)).normalized()
    distance = 38.5
    location = sc.Vector(target) + direction * distance
    focus = (2.05, -0.72, 0.80)
    cam = sc.camera(tuple(location), target, 100, fstop=5.6, focus=focus)
    cam.data.dof.aperture_blades = 9
    scene.cycles.samples = 36 if preview else 144
    beauty_path = work / "hardware-beauty.png"
    scene.render.filepath = str(beauty_path)
    bpy.ops.render.render(write_still=True)

    # Pasada de sombra: la mesa solo existe aquí. La referencia sin objetos
    # elimina el gradiente de iluminación y deja únicamente la oclusión.
    bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -0.003))
    table = bpy.context.object
    table.name = "studio-table"
    matte = sc.material("studio-matte", (0.78, 0.78, 0.78), 1.0, 0.0, 0.0)
    table.data.materials.append(matte)
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.cycles.samples = 24 if preview else 48
    for obj in scene.objects:
        if obj.type == "MESH" and obj != table:
            obj.visible_camera = False
    shadow_path, reference_path = work / "hardware-shadow.png", work / "hardware-reference.png"
    scene.render.filepath = str(shadow_path)
    bpy.ops.render.render(write_still=True)
    for obj in scene.objects:
        if obj.type == "MESH" and obj != table:
            obj.hide_render = True
    scene.render.filepath = str(reference_path)
    bpy.ops.render.render(write_still=True)

    beauty = np.asarray(Image.open(beauty_path).convert("RGBA"), dtype=np.float32)
    shadow = np.asarray(Image.open(shadow_path).convert("RGB"), dtype=np.float32)
    reference = np.asarray(Image.open(reference_path).convert("RGB"), dtype=np.float32)
    weights = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    shade = np.clip((shadow @ weights) / np.maximum(reference @ weights, 8.0), 0.48, 1.0)
    shade = np.clip((shade - 0.48) / 0.52, 0, 1) ** 1.18 * 0.52 + 0.48
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    u, v = xx / (width - 1), yy / (height - 1)
    amount = (np.clip(np.sin(np.pi * u), 0, 1) ** 0.55) * (np.clip(np.sin(np.pi * v), 0, 1) ** 0.42)
    dark = np.array([227, 227, 229], dtype=np.float32)
    light = np.array([245, 245, 247], dtype=np.float32)
    background = light + (dark - light) * amount[..., None]
    background *= shade[..., None]
    alpha = beauty[..., 3:4] / 255.0
    photo = beauty[..., :3] * alpha + background * (1 - alpha)
    image = Image.fromarray(np.clip(photo + 0.5, 0, 255).astype(np.uint8), "RGB")
    out.parent.mkdir(parents=True, exist_ok=True)
    path = work / "open-preview.webp" if preview else out
    for q in range(quality, 60, -1):
        image.save(path, "WEBP", quality=q, method=6)
        if path.stat().st_size <= 350_000:
            break
    print("OPEN", path, path.stat().st_size, "quality", q, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("models", type=Path)
    parser.add_argument("work", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--quality", type=int, default=98)
    args = parser.parse_args()
    render_scene(args.models, args.work, args.out, args.preview, args.quality)

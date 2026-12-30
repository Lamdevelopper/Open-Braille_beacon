"""
Miniaturas transparentes de piezas individuales para las bandejas del tutorial.

    python web/render/assembly_icons.py <models> <renders> <site/assets/tutorial/parts> [ids...]

Se renderizan a 512 px con el estudio claro de assembly.py, se reducen a
128 px RGBA y conservan margen transparente uniforme.
"""
import argparse
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
import assembly as a  # noqa: E402
import scene as sc  # noqa: E402

ICONS = ("sw1", "holder", "screw10", "aaa", "cover", "tag-board", "tag-base", "xiao", "rxboard", "motor", "lipo", "rxcase", "clip", "braille-button")


def drop_except(objects, prefix):
    for obj in objects:
        if not obj.name.startswith(prefix):
            bpy.data.objects.remove(obj, do_unlink=True)


def make_icon(name, m):
    if name == "sw1":
        a.tag_sw1(m)
        return (0.5, -0.78, 0.68)
    if name == "holder":
        a.tag_bt1(m)
        return (0.5, -0.78, 0.68)
    if name == "screw10":
        group = a.tag_screws(m)
        drop_except(group.children, "tag-screws")
        keep = sorted(group.children, key=lambda o: o.location.x)[0]
        for obj in list(group.children):
            if obj != keep:
                bpy.data.objects.remove(obj, do_unlink=True)
        return (0.55, -0.75, 0.70)
    if name == "aaa":
        group = a.tag_cells(m)
        drop_except(group.children, "tag-cell0")
        return (0.75, -0.55, 0.52)
    if name == "cover":
        a.tag_case_part(m, "cover", "white")
        return (0.72, -0.92, 0.50)
    if name == "tag-board":
        a.tag_board_smd(m)
        return (0.50, -0.78, 0.68)
    if name == "tag-base":
        a.tag_case_part(m, "backplate", "white")
        return (0.55, -0.78, 0.62)
    if name == "xiao":
        xiao = sc.load_xiao(a.MODELS, m, 7.9)
        sc.assembly("icon", {"xiao": xiao}, rotation=(0, 180, 0), pivot=(0, 0, 7.5))
        return (0.55, -0.72, 0.62)
    if name == "rxboard":
        a.receiver_board(m)
        return (0.55, -0.72, 0.62)
    if name == "motor":
        sc.group("motor", [sc.stl(a.PARTS, "receiver-motor", m["steel"])])
        return (0.55, -0.72, 0.62)
    if name == "lipo":
        sc.group("lipo", [sc.stl(a.PARTS, "receiver-battery", m["foil"]), sc.stl(a.PARTS, "receiver-battery-tape", m["kapton"])])
        return (0.55, -0.72, 0.62)
    if name == "rxcase":
        sc.group("case", [sc.stl(a.PARTS, "receiver-front", m["case"]), sc.stl(a.PARTS, "receiver-back", m["case"])])
        return (0.55, -0.72, 0.62)
    if name == "clip":
        sc.group("clip", [sc.stl(a.PARTS, "receiver-clip", m["clip"])])
        return (0.75, -0.55, 0.48)
    if name == "braille-button":
        sc.group("button", [sc.stl(a.PARTS, "receiver-button", m["button"])])
        return (0.55, -0.72, 0.62)
    raise KeyError(name)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("models", type=Path)
    parser.add_argument("renders", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("ids", nargs="*")
    ns = parser.parse_args()
    a.MODELS = ns.models.resolve()
    a.PARTS, a.GLB = a.MODELS / "parts", a.MODELS / "glb"
    ns.renders.mkdir(parents=True, exist_ok=True)
    for name in ns.ids or ICONS:
        if not (a.PARTS / "receiver-motor.stl").exists() and name in ICONS[8:]:
            continue
        scene = sc.reset()
        scene.render.film_transparent = True
        scene.cycles.samples = 20
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 4
        scene.render.resolution_x = scene.render.resolution_y = 512
        scene.render.resolution_percentage = 100
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        m = a.tag_materials() if name in ICONS[:7] else sc.mats()
        direction = make_icon(name, m)
        cam, centre = a.fit_camera(direction, a.scene_points(), margin=1.18, aspect=1.0)
        a.bright_studio(direction, target=centre)
        path = ns.renders / (name + ".png")
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        print("ICON", name, flush=True)


if __name__ == "__main__":
    main()

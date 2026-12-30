"""
Render ortográfico de reensamblaje paso a paso para las dos placas.

    python web/render/assembly.py <models> <frames> [ids...] [--samples N] [--frames a,b]

<models>/parts contiene los STL de export_parts.py. <models>/glb contiene los GLB
de KiCad, incluidos tag-board-smds, tag-sw1 y tag-bt1 exportados con filtros de
referencia. Cada secuencia usa una cámara fija y mueve sólo la pieza nueva.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
import scene as sc  # noqa: E402

MM = sc.MM
FRAMES = 24
WIDTH, HEIGHT = 1200, 900
DEFAULT_MODELS = HERE.parents[1] / "work" / "render" / "models"
MODELS = PARTS = GLB = None
TAG_IDS = ("tag-reed", "tag-holder", "tag-board", "tag-cells", "tag-cover", "tag-screws")
RECEIVER_IDS = ("receiver-xiao", "receiver-motor", "receiver-battery", "receiver-board", "receiver-cover", "receiver-clip")
ALL_IDS = TAG_IDS + RECEIVER_IDS


def outward(t):
    """Curva de salida cúbica: avanza pronto y frena al asentarse."""
    return 1 - (1 - t) ** 3


def clamp01(v):
    return max(0.0, min(1.0, v))


def tag_materials():
    m = sc.mats()
    # El PETG negro y el portapilas necesitan un gris grafito mínimo para que
    # las aristas sigan leyéndose cuando la página los pone sobre #f5f5f7.
    m["holder"] = sc.material("holder", (0.024, 0.027, 0.031), 0.34, coat=0.18)
    # Blanco grisáceo de estudio: conserva el PETG blanco del CAD pero mantiene
    # el contorno legible cuando la página compone sobre #f5f5f7.
    white = m["white"]
    white.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.60, 0.63, 0.67, 1)
    white.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.46
    white.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.08
    return m


def clear_groups(groups, keep):
    for name, objs in groups.items():
        if name != keep:
            for obj in objs:
                if obj.name in bpy.data.objects:
                    bpy.data.objects.remove(obj, do_unlink=True)
    return groups[keep]


def tag_board_smd(m):
    """PCB con los 10 SMD: los 9 del GLB filtrado y el módulo de la escena."""
    lift = Matrix.Translation((0, 0, 4.5 * MM))
    groups = sc.glb(GLB / "tag-board-smds.glb", lift)
    sc.dress_board(groups, m)
    objs = [obj for items in groups.values() for obj in items]
    module_at = (15, 74, 6.1)
    objs += [
        sc.stl(PARTS, "raytac-board", m["mask"], module_at),
        sc.stl(PARTS, "raytac-shield", m["steel"], module_at),
        sc.stl(PARTS, "raytac-antenna", m["ceramic"], module_at),
    ]
    return sc.group("smd-board", objs)


def component_glb(filename, reference, m, material=None):
    lift = Matrix.Translation((0, 0, 4.5 * MM))
    groups = sc.glb(GLB / filename, lift)
    sc.dress_board(groups, m)
    objs = clear_groups(groups, reference)
    if material is not None:
        for obj in objs:
            for slot in obj.material_slots:
                if slot.material == m["plastic"]:
                    slot.material = material
    return sc.group(reference.lower(), objs)


def tag_sw1(m):
    return component_glb("tag-sw1.glb", "SW1", m)


def tag_bt1(m):
    return component_glb("tag-bt1.glb", "BT1", m, m["holder"])


def tag_cells(m):
    return sc.load_tag_cells(MODELS, m)


def tag_case_part(m, name, material):
    return sc.group(name, [sc.stl(PARTS, "tag-" + name, m[material])])


def loose_parts(obj):
    """Separa los dos tornillos soldados en un solo STL y fija su propio eje Z."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    pieces = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    for piece in pieces:
        corners = [piece.matrix_world @ Vector(c) for c in piece.bound_box]
        cx = (min(p.x for p in corners) + max(p.x for p in corners)) / 2
        cy = (min(p.y for p in corners) + max(p.y for p in corners)) / 2
        pivot = Vector((cx, cy, 0))
        piece.data.transform(Matrix.Translation(-pivot))
        piece.matrix_world = Matrix.Identity(4)
        piece.location = pivot
    return sorted(pieces, key=lambda o: o.location.x)


def tag_screws(m):
    raw = sc.stl(PARTS, "tag-screws", m["steel"])
    return sc.group("screws", loose_parts(raw))


def receiver_board(m):
    raw = sc.dress_board(sc.glb(GLB / "receiver-board.glb", Matrix.Translation((0, 0, 8.0 * MM))), m)
    for obj in raw.pop("U1", []):
        bpy.data.objects.remove(obj, do_unlink=True)
    return sc.group("board", [obj for items in raw.values() for obj in items])


def receiver_parts(m):
    p = PARTS
    return {
        "front": sc.stl(p, "receiver-front", m["case"]),
        "button": sc.stl(p, "receiver-button", m["button"]),
        "back": sc.stl(p, "receiver-back", m["case"]),
        "clip": sc.stl(p, "receiver-clip", m["clip"]),
        "battery": [sc.stl(p, "receiver-battery", m["foil"]), sc.stl(p, "receiver-battery-tape", m["kapton"])],
        "motor": [sc.stl(p, "receiver-motor", m["steel"])],
        "screws": loose_parts(sc.stl(p, "receiver-screws", m["steel"])),
    }


def bright_studio(direction, up=(0, 0, 1), target=None):
    """Estudio claro y homogéneo; las luces siguen a la cámara, no al objeto."""
    scene = bpy.context.scene
    d = Vector(direction).normalized()
    hint = Vector(up)
    right = hint.cross(d).normalized()
    screen_up = d.cross(right).normalized()
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.96, 0.97, 0.99, 1)
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.82
    center = Vector(target or (0, 0, 0))

    def at(front, side, high):
        return tuple(center + d * front + right * side + screen_up * high)

    sc.area("softbox-key", at(25, -14, 12), tuple(center), 17, 1500, (1.0, 0.985, 0.965), 22)
    sc.area("softbox-fill", at(21, 18, 2), tuple(center), 18, 850, (0.94, 0.97, 1.0), 20)
    sc.area("softbox-top", at(8, 2, 24), tuple(center), 15, 1150, (1.0, 0.995, 0.98), 15)
    sc.area("rim", at(-10, 7, 13), tuple(center), 9, 1250, (1.0, 0.98, 0.96), 16)


def scene_points():
    bpy.context.view_layer.update()
    points = []
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            points += [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    return points


def fit_camera(direction, points, up=(0, 0, 1), margin=1.12, aspect=WIDTH / HEIGHT):
    """Centra la unión de todos los fotogramas con una cámara ortográfica fija."""
    d = Vector(direction).normalized()
    hint = Vector(up)
    right = hint.cross(d).normalized()
    screen_up = d.cross(right).normalized()
    sx = [p.dot(right) for p in points]
    sy = [p.dot(screen_up) for p in points]
    lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    target = right * ((min(sx) + max(sx)) / 2) + screen_up * ((min(sy) + max(sy)) / 2)
    cam = sc.camera(tuple(target + d * 120), tuple(target), 50, up=tuple(hint))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(max(sx) - min(sx), (max(sy) - min(sy)) * aspect) * margin
    return cam, (lo + hi) / 2


def tag_scene(seq, m):
    if seq == "tag-reed":
        board, sw1 = tag_board_smd(m), tag_sw1(m)
        root = sc.assembly(seq, {"board": board, "sw1": sw1}, pivot=(15, 41, 7))
        gap = 28.0

        def pose(t):
            sw1.location = Vector((0, 0, gap * (1 - outward(t)) * MM))

        return root, pose, (0.50, -0.78, 0.68)

    if seq == "tag-holder":
        board, sw1, bt1 = tag_board_smd(m), tag_sw1(m), tag_bt1(m)
        root = sc.assembly(seq, {"board": board, "sw1": sw1, "bt1": bt1}, pivot=(15, 41, 11))
        gap = 31.0

        def pose(t):
            bt1.location = Vector((0, 0, gap * (1 - outward(t)) * MM))

        return root, pose, (0.50, -0.78, 0.68)

    if seq == "tag-board":
        back = tag_case_part(m, "backplate", "white")
        board, sw1, bt1 = tag_board_smd(m), tag_sw1(m), tag_bt1(m)
        root = sc.assembly(seq, {"back": back, "board": board, "sw1": sw1, "bt1": bt1}, pivot=(15, 41, 8))
        gap = 33.0

        def pose(t):
            dz = gap * (1 - outward(t)) * MM
            for part in (board, sw1, bt1):
                part.location = Vector((0, 0, dz))

        return root, pose, (0.55, -0.78, 0.62)

    if seq == "tag-cells":
        parts = [tag_case_part(m, "backplate", "white"), tag_board_smd(m), tag_sw1(m), tag_bt1(m), tag_cells(m)]
        root = sc.assembly(seq, dict(zip(("back", "board", "sw1", "bt1", "cells"), parts)), pivot=(15, 41, 12))
        cells = parts[-1]
        gap = 27.0

        def pose(t):
            cells.location = Vector((0, 0, gap * (1 - outward(t)) * MM))

        return root, pose, (0.50, -0.76, 0.66)

    if seq in ("tag-cover", "tag-screws"):
        parts = [tag_case_part(m, "backplate", "white"), tag_board_smd(m), tag_sw1(m), tag_bt1(m), tag_cells(m), tag_case_part(m, "cover", "white")]
        names = ("back", "board", "sw1", "bt1", "cells", "cover")
        data = dict(zip(names, parts))
        if seq == "tag-cover":
            root = sc.assembly(seq, data, pivot=(15, 41, 10))
            cover, gap, tilt = data["cover"], 25.0, math.radians(-9.0)
            hinge = Vector((0, 82, 3.4)) * MM
            split = 10 / (FRAMES - 1)

            def pose(t):
                if t <= split:
                    dz, angle = gap * (1 - outward(t / split)), tilt
                else:
                    dz, angle = 0.0, tilt * (1 - outward((t - split) / (1 - split)))
                cover.matrix_basis = Matrix.Translation(Vector((0, 0, dz * MM))) @ Matrix.Translation(hinge) @ Matrix.Rotation(angle, 4, "X") @ Matrix.Translation(-hinge)

            return root, pose, (0.72, -0.92, 0.50)
        screws = tag_screws(m)
        data["screws"] = screws
        root = sc.assembly(seq, data, pivot=(15, 41, 12))
        # 34 mm deja ver claramente el vástago y la ranura antes de que la
        # cabeza entre en el pozo profundo de la tapa.
        gap, turns = 34.0, 3.0

        def pose(t):
            e = outward(t)
            screws.location = Vector((0, 0, gap * (1 - e) * MM))
            for obj in screws.children:
                obj.rotation_euler.z = -2 * math.pi * turns * e

        return root, pose, (0.38, -0.60, 0.70)
    raise KeyError(seq)


def receiver_scene(seq, m):
    if seq == "receiver-xiao":
        board, xiao = receiver_board(m), sc.load_xiao(MODELS, m, 7.9)
        root = sc.assembly(seq, {"board": board, "xiao": xiao}, rotation=(0, 180, 0), pivot=(0, 0, 7.5))
        gap = 25.0

        def pose(t):
            xiao.location = Vector((0, 0, -gap * (1 - outward(t)) * MM))

        return root, pose, (0.55, -0.72, 0.62)

    if seq == "receiver-motor":
        front = sc.group("front", [sc.stl(PARTS, "receiver-front", m["case"])])
        motor = sc.group("motor", [sc.stl(PARTS, "receiver-motor", m["steel"])])
        root = sc.assembly(seq, {"front": front, "motor": motor}, rotation=(0, 180, 0), pivot=(0, 0, 11.5))
        gap = 20.0

        def pose(t):
            motor.location = Vector((0, 0, -gap * (1 - outward(t)) * MM))

        return root, pose, (0.55, -0.72, 0.62)

    if seq == "receiver-battery":
        rear = sc.group("rear", [sc.stl(PARTS, "receiver-back", m["case"])])
        battery = sc.group("battery", [sc.stl(PARTS, "receiver-battery", m["foil"]), sc.stl(PARTS, "receiver-battery-tape", m["kapton"])])
        root = sc.assembly(seq, {"rear": rear, "battery": battery}, pivot=(0, 0, 6))
        gap = 24.0

        def pose(t):
            battery.location = Vector((0, 0, gap * (1 - outward(t)) * MM))

        return root, pose, (0.55, -0.72, 0.62)

    if seq == "receiver-board":
        rear = sc.group("rear", [sc.stl(PARTS, "receiver-back", m["case"]), sc.stl(PARTS, "receiver-battery", m["foil"]), sc.stl(PARTS, "receiver-battery-tape", m["kapton"])])
        board, xiao = receiver_board(m), sc.load_xiao(MODELS, m, 7.9)
        root = sc.assembly(seq, {"rear": rear, "board": board, "xiao": xiao}, pivot=(0, 0, 7))
        gap = 25.0

        def pose(t):
            dz = gap * (1 - outward(t)) * MM
            board.location = Vector((0, 0, dz))
            xiao.location = Vector((0, 0, dz))

        return root, pose, (0.55, -0.72, 0.62)

    if seq == "receiver-cover":
        p = receiver_parts(m)
        for unused in (p["clip"], *p["screws"]):
            bpy.data.objects.remove(unused, do_unlink=True)
        rear = sc.group("rear", [p["back"], *p["battery"], receiver_board(m), sc.load_xiao(MODELS, m, 7.9)])
        cover = sc.group("front-unit", [p["front"], p["button"], *p["motor"]])
        root = sc.assembly(seq, {"rear": rear, "cover": cover}, pivot=(0, 0, 8))
        gap, tilt = 23.0, math.radians(-9.0)
        hinge = Vector((0, 30, 8)) * MM
        split = 10 / (FRAMES - 1)

        def pose(t):
            if t <= split:
                dz, angle = gap * (1 - outward(t / split)), tilt
            else:
                dz, angle = 0.0, tilt * (1 - outward((t - split) / (1 - split)))
            cover.matrix_basis = Matrix.Translation(Vector((0, 0, dz * MM))) @ Matrix.Translation(hinge) @ Matrix.Rotation(angle, 4, "X") @ Matrix.Translation(-hinge)

        return root, pose, (0.60, -0.80, 0.56)

    if seq == "receiver-clip":
        p = receiver_parts(m)
        rear = sc.group("rear", [p["back"], p["front"], p["button"], *p["motor"], *p["battery"], receiver_board(m), sc.load_xiao(MODELS, m, 7.9)])
        clip = sc.group("clip", [p["clip"]])
        screws = sc.group("screws", p["screws"])
        root = sc.assembly(seq, {"rear": rear, "clip": clip, "screws": screws}, rotation=(0, 180, 0), pivot=(0, 0, 8))
        gap, turns = 22.0, 2.0
        split_clip = 12 / (FRAMES - 1)

        def pose(t):
            if t <= split_clip:
                u = outward(t / split_clip)
                clip_z, screw_z, spin = -gap * (1 - u), -gap * (2 - u), 0.0
            else:
                v = outward((t - split_clip) / (1 - split_clip))
                clip_z, screw_z, spin = 0.0, -gap * (1 - v), -2 * math.pi * turns * v
            clip.location = Vector((0, 0, clip_z * MM))
            screws.location = Vector((0, 0, screw_z * MM))
            for obj in screws.children:
                obj.rotation_euler.z = spin

        return root, pose, (0.55, -0.72, 0.62)
    raise KeyError(seq)


def prepare(seq, samples):
    scene = sc.reset()
    scene.render.film_transparent = True
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.resolution_percentage = 100
    m = tag_materials() if seq.startswith("tag-") else sc.mats()
    factory = tag_scene if seq.startswith("tag-") else receiver_scene
    root, pose, direction = factory(seq, m)
    pose(0)
    points = scene_points()
    pose(1)
    points += scene_points()
    cam, center = fit_camera(direction, points)
    pose(0)
    bright_studio(direction, target=center)
    return pose


def main():
    global MODELS, PARTS, GLB
    parser = argparse.ArgumentParser()
    parser.add_argument("models", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--frames", default="")
    parser.add_argument("--samples", type=int, default=32)
    ns = parser.parse_args()
    MODELS, PARTS, GLB = ns.models.resolve(), ns.models.resolve() / "parts", ns.models.resolve() / "glb"
    chosen = [int(x) for x in ns.frames.split(",") if x] or list(range(FRAMES))
    for seq in ns.ids or ALL_IDS:
        pose = prepare(seq, ns.samples)
        folder = ns.out / seq
        folder.mkdir(parents=True, exist_ok=True)
        for frame in chosen:
            pose(frame / (FRAMES - 1))
            bpy.context.view_layer.update()
            bpy.context.scene.render.filepath = str(folder / f"{frame:02d}.png")
            bpy.ops.render.render(write_still=True)
            print("FRAME", seq, frame, flush=True)


if __name__ == "__main__":
    main()

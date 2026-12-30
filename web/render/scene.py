"""
Loads the real parts of both devices into Blender (bpy) with materials.
1 Blender unit = 1 cm. Part coordinates come from the CAD, in millimeters.
"""

import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

MM = 0.1
MINT = (0.491, 0.913, 0.571, 1)  # linear value of #BAF5C7


# --- Materials ---------------------------------------------------------------

def material(name, color, rough=0.5, metal=0.0, bevel=0.12, layers=None, coat=0.0, grain=0.0, alpha=1.0):
    """Principled material. `layers` draws faint 0.2 mm print lines along an axis."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color[:3], 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Alpha"].default_value = alpha
    normal = None
    if bevel:
        node = n.new("ShaderNodeBevel")
        node.samples = 6
        node.inputs["Radius"].default_value = bevel * MM
        normal = node.outputs["Normal"]
    if layers is not None or grain:
        coords = n.new("ShaderNodeTexCoord")
        bump = n.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = 0.004
        if layers is not None:
            wave = n.new("ShaderNodeTexWave")
            wave.bands_direction = layers
            wave.inputs["Scale"].default_value = 0.314 / (0.2 * MM)
            wave.inputs["Distortion"].default_value = 0.0
            link(coords.outputs["Object"], wave.inputs["Vector"])
            link(wave.outputs["Fac"], bump.inputs["Height"])
            bump.inputs["Strength"].default_value = 0.10
        else:
            noise = n.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value = grain
            noise.inputs["Detail"].default_value = 6
            link(coords.outputs["Object"], noise.inputs["Vector"])
            link(noise.outputs["Fac"], bump.inputs["Height"])
            bump.inputs["Strength"].default_value = 0.25
        if normal:
            link(normal, bump.inputs["Normal"])
        normal = bump.outputs["Normal"]
    if normal:
        link(normal, b.inputs["Normal"])
    return m


def mats():
    return {
        "case": material("case", (0.042, 0.042, 0.044), 0.5, layers="Z"),
        "clip": material("clip", (0.042, 0.042, 0.044), 0.5, layers="X"),
        "button": material("button", MINT, 0.45, layers="Z"),
        "white": material("white", (0.86, 0.855, 0.84), 0.5, layers="Z"),
        "steel": material("steel", (0.62, 0.62, 0.64), 0.28, 1.0, 0.05),
        "foil": material("foil", (0.72, 0.72, 0.74), 0.32, 0.9, 0.3, grain=9),
        "kapton": material("kapton", (0.75, 0.33, 0.02), 0.25, 0.0, 0.2, coat=0.6),
        "cell": material("cell", (0.02, 0.02, 0.022), 0.3, 0.0, 0.1, coat=0.7),
        "band": material("band", (0.72, 0.36, 0.08), 0.25, 0.9, 0.05),
        "mask": material("mask", (0.004, 0.05, 0.026), 0.32, 0.0, 0, coat=0.5, alpha=0.8),
        "core": material("core", (0.16, 0.16, 0.07), 0.7, 0.0, 0),
        "silk": material("silk", (0.85, 0.85, 0.83), 0.6, 0.0, 0),
        "gold": material("gold", (0.83, 0.56, 0.2), 0.24, 1.0, 0),
        "trace": material("trace", (0.95, 0.62, 0.3), 0.35, 0.6, 0),
        "tin": material("tin", (0.72, 0.72, 0.73), 0.3, 1.0, 0.04),
        "plastic": material("plastic", (0.012, 0.012, 0.013), 0.45, 0.0, 0.05),
        "ceramic": material("ceramic", (0.8, 0.78, 0.72), 0.4, 0.0, 0.05),
        "blue": material("blue", (0.008, 0.02, 0.05), 0.35, 0.0, 0, coat=0.5),
        "sign": material("sign", (0.02, 0.02, 0.021), 0.42, 0.0, 0.3),
        "paint": material("paint", MINT, 0.5, 0.0, 0.1),
        "wall": material("wall", (0.045, 0.045, 0.046), 0.8, 0.0, 0, grain=2.2),
    }


# --- Loading -----------------------------------------------------------------

def smooth(obj, degrees=32):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.00005)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(degrees))


def stl(folder, name, mat, offset=(0, 0, 0), rotate=None):
    bpy.ops.wm.stl_import(filepath=str(Path(folder) / f"{name}.stl"), global_scale=MM)
    obj = bpy.context.selected_objects[0]
    obj.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    move = Matrix.Translation(Vector(offset) * MM)
    # the importer keeps its scale on the object: bake it before moving the part
    obj.data.transform(move @ (rotate or Matrix.Identity(4)) @ obj.matrix_world)
    obj.matrix_world = Matrix.Identity(4)
    smooth(obj)
    return obj


def box(name, center, size, mat, bevel=0.08):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name = name
    obj.data.transform(Matrix.Translation(Vector(center) * MM) @ Matrix.Diagonal((*(Vector(size) * MM), 1)))
    obj.data.materials.append(mat)
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments = bevel * MM, 3
    smooth(obj)
    return obj


def glb(path, transform=Matrix.Identity(4)):
    """Import a KiCad board. Returns {reference or 'board': [objects]}."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    scale = Matrix.Scale(1000 * MM, 4)
    groups = {}
    for o in new:
        if o.type != "MESH":
            continue
        top = o
        while top.parent and not top.parent.name.startswith("Node_0"):
            top = top.parent
        name = o.parent.name if o.parent and not o.parent.name.startswith("=>") else top.name
        if o.parent and o.parent.name.startswith("=>"):
            name = o.parent.parent.name if o.parent.parent else name
        name = name.split(".")[0]
        o.data = o.data.copy()
        o.data.transform(transform @ scale @ o.matrix_world)
        groups.setdefault("board" if name.startswith("Node_0") else name, []).append(o)
    for objs in groups.values():
        for o in objs:
            o.parent = None
            o.matrix_world = Matrix.Identity(4)
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    return groups


def base_color(mat):
    node = mat.node_tree.nodes.get("Principled BSDF") if mat and mat.node_tree else None
    return tuple(round(c, 2) for c in node.inputs["Base Color"].default_value[:3]) if node else (0.5, 0.5, 0.5)


def dress_board(groups, m, mask="mask", trace="trace"):
    """Swap KiCad's flat colors for real board materials."""
    lookup = {(0.7, 0.61, 0.0): trace, (0.5, 0.5, 0.5): "gold", (1.0, 1.0, 1.0): "silk", (0.08, 0.2, 0.14): mask, (0.42, 0.45, 0.29): "core"}
    for o in groups["board"]:
        name = lookup.get(base_color(o.data.materials[0]), "core")
        o.data.materials.clear()
        o.data.materials.append(m[name])
        o["layer"] = name
    for ref, objs in groups.items():
        if ref == "board":
            continue
        for o in objs:
            for slot in o.material_slots:
                if not slot.material:
                    slot.material = m["plastic"]
                    continue
                r, g, b = base_color(slot.material)
                if min(r, g, b) > 0.4:
                    slot.material = m["tin"]
                elif max(r, g, b) < 0.26 and max(r, g, b) - min(r, g, b) < 0.06:
                    slot.material = m["plastic"]
                else:
                    slot.material = material(f"{slot.material.name}-{ref}", (r, g, b), 0.4, 0, 0.04)
            smooth(o, 30)
    return groups


# --- Devices -----------------------------------------------------------------

def group(name, objs):
    """Empty that moves a set of objects as one part."""
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    for o in objs:
        o.parent = e
    return e


def load_xiao(src, m, z_top):
    """XIAO nRF52840 soldered under the board: parts face down, USB to +X."""
    flip = Matrix.Translation(Vector((2.42, -16.0, z_top)) * MM) @ Matrix.Rotation(math.pi, 4, "X") @ Matrix.Diagonal((1, 1, 1 / 1.6, 1)) @ Matrix.Translation(Vector((-148.48, 105.01, 0)) * MM)
    board = dress_board(glb(Path(src) / "glb" / "xiao.glb", flip), m, "blue", "blue")
    objs = [o for g in board.values() for o in g]

    def at(x, y, z=0):  # XIAO drawing coordinates, origin top left, z from its top face
        return (2.42 + x - 10.48, -16.0 + (y - 8.89), z_top - 1.0 - z)

    down = Matrix.Rotation(math.pi, 4, "X")
    objs.append(stl(Path(src) / "parts", "xiao-shield", m["steel"], at(8.6, 9.0), down))
    objs.append(stl(Path(src) / "parts", "usb-c", m["steel"], at(18.6, 8.89), down @ Matrix.Rotation(math.pi / 2, 4, "Z")))
    for name, x, y, w, h, t, mat in (("ant", 1.07, 7.09, 1.6, 3.2, 1.0, "ceramic"), ("mic", 1.4, 13.6, 2.6, 3.5, 0.9, "steel"), ("rst", 19.05, 3.18, 2.6, 1.6, 0.5, "steel"), ("rgb", 18.2, 14.6, 1.0, 1.0, 0.4, "ceramic"), ("chg", 20.3, 14.6, 0.5, 1.0, 0.4, "ceramic")):
        objs.append(box(f"xiao-{name}", at(x, y, t / 2), (w, h, t), m[mat], 0.05))
    return group("xiao", objs)


def load_receiver(src, m):
    p = Path(src) / "parts"
    pcb_z = 8.0
    board = dress_board(glb(Path(src) / "glb" / "receiver-board.glb", Matrix.Translation((0, 0, pcb_z * MM))), m)
    for o in board.pop("U1", []):
        bpy.data.objects.remove(o)
    parts = {
        "front": group("front", [stl(p, "receiver-front", m["case"])]),
        "button": group("button", [stl(p, "receiver-button", m["button"])]),
        "back": group("back", [stl(p, "receiver-back", m["case"])]),
        "clip": group("clip", [stl(p, "receiver-clip", m["clip"])]),
        "battery": group("battery", [stl(p, "receiver-battery", m["foil"]), stl(p, "receiver-battery-tape", m["kapton"])]),
        "motor": group("motor", [stl(p, "receiver-motor", m["steel"])]),
        "screws": group("screws", [stl(p, "receiver-screws", m["steel"])]),
        "board": group("board", [o for g in board.values() for o in g]),
        "xiao": load_xiao(src, m, pcb_z - 0.1),
    }
    return parts


def load_tag_cells(src, m):
    """Dos AAA en su orientación eléctrica real, opuestas entre sí.

    Silkscreen y footprints de BT1 en la PCB: la bahía izquierda (x=9.05) es
    GND y lleva el signo menos junto a la antena; su positivo va abajo. La
    derecha (x=21.75) es /VBAT, con el signo más junto a la antena. Los STL se
    exportan con la tapa positiva hacia +Y, así que sólo giramos la izquierda.
    """
    p = Path(src) / "parts"
    cells = []
    for i, x in enumerate((9.05, 21.75)):
        turn = Matrix.Identity(4)
        if i == 0:
            centre = Vector((x, 34.3, 0)) * MM
            turn = Matrix.Translation(centre) @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Translation(-centre)
        cells += [
            stl(p, f"tag-cell{i}", m["cell"], rotate=turn),
            stl(p, f"tag-cell{i}-cap", m["steel"], rotate=turn),
            stl(p, f"tag-cell{i}-band", m["band"], rotate=turn),
        ]
    return group("cells", cells)


def load_tag(src, m):
    p = Path(src) / "parts"
    pcb_z = 4.5
    lift = Matrix.Translation((0, 0, pcb_z * MM))
    board = dress_board(glb(Path(src) / "glb" / "tag-board.glb", lift), m)
    for o in board.pop("U1", []):
        bpy.data.objects.remove(o)
    at = (15, 74, pcb_z + 1.6)
    module = [stl(p, "raytac-board", m["mask"], at), stl(p, "raytac-shield", m["steel"], at), stl(p, "raytac-antenna", m["ceramic"], at)]
    return {
        "cover": group("cover", [stl(p, "tag-cover", m["white"])]),
        "backplate": group("backplate", [stl(p, "tag-backplate", m["white"])]),
        "board": group("board", [o for g in board.values() for o in g] + module),
        "cells": load_tag_cells(src, m),
        "screws": group("screws", [stl(p, "tag-screws", m["steel"])]),
    }


def shift(part, x=0, y=0, z=0):
    part.location = Vector((x, y, z)) * MM


def assembly(name, parts, location=(0, 0, 0), rotation=(0, 0, 0), pivot=(0, 0, 0)):
    """Parent all parts to one empty placed with its pivot at `location` (mm)."""
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    for e in parts.values():
        e.parent = root
        e.matrix_parent_inverse = Matrix.Translation(-Vector(pivot) * MM)
    root.location = Vector(location) * MM
    root.rotation_euler = [math.radians(a) for a in rotation]
    return root


# --- Stage -------------------------------------------------------------------

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    # CUDA before OPTIX: OptiX has to compile the bevel shader and can stall for minutes
    for kind in ("CUDA", "HIP", "METAL", "ONEAPI", "OPTIX"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        if any(dev.type == kind for dev in prefs.devices):
            for dev in prefs.devices:
                dev.use = dev.type == kind
            scene.cycles.device = "GPU"
            break
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.look = "None"
    world = bpy.data.worlds.new("world")
    scene.world = world
    world.use_nodes = True
    return scene


def world(color=(1, 1, 1), strength=0.35):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*color, 1)
    bg.inputs["Strength"].default_value = strength


def area(name, location, target, size, power, color=(1, 1, 1), size_y=None):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.color = power, color
    light.shape = "RECTANGLE"
    light.size, light.size_y = size, size_y or size
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    obj.visible_camera = False
    return obj


def camera(location, target, lens=70, fstop=None, focus=None, up=(0, 0, 1)):
    cam = bpy.data.cameras.new("cam")
    obj = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    back = (Vector(location) - Vector(target)).normalized()
    right = Vector(up).cross(back).normalized()
    obj.rotation_euler = Matrix((right, back.cross(right), back)).transposed().to_euler()
    cam.lens = lens
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - Vector(location)).length
    bpy.context.scene.camera = obj
    return obj


def floor(z=0, bounce=None):
    """Invisible floor that only receives shadows, plus an optional colored bounce."""
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, z))
    plane = bpy.context.object
    plane.is_shadow_catcher = True
    if bounce:
        bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, z - 0.02))
        color = bpy.context.object
        color.data.materials.append(material("bounce", bounce, 1.0, 0, 0))
        color.visible_camera = False
        color.visible_shadow = False
    return plane


def render(path, width, height, samples=192):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print("rendered", path)

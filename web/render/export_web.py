"""
Exports the closed devices as small GLB files for the live 3D view of the home page.

    python web/render/export_web.py <work folder> site/assets/models

Only what can be seen from outside is kept. Units are centimeters, the center of
the device is the origin, +Y is up and +Z is the front, as three.js expects.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from scene import *  # noqa: E402,F403

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
PIVOT = {"receiver": (0, 0, 7), "tag": (15, 41, 10)}  # same as shots.py
OUTSIDE = {
    "receiver": ["front", "button", "back", "clip", "screws"],
    "tag": ["cover", "backplate", "screws"],
}


def tree(obj):
    return [obj] + [c for child in obj.children for c in tree(child)]


for device, outside in OUTSIDE.items():
    reset()
    m = mats()
    parts = {"receiver": load_receiver, "tag": load_tag}[device](SRC, m)
    keep = [o for name in outside for o in tree(parts[name]) if o.type == "MESH"]
    if device == "receiver":  # the port and the switch show through the slots
        keep += [o for o in tree(parts["xiao"]) if o.name.startswith("usb-c")]
        keep += [o for o in tree(parts["board"]) if o.type == "MESH" and o.name.startswith("SW1")]
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    for o in keep:
        o.parent = None
        o.matrix_world = Matrix.Translation(-Vector(PIVOT[device]) * MM)
        # glTF has no bevel, wave or noise nodes: leave the plain color, roughness and metal
        for slot in o.material_slots:
            node = slot.material.node_tree.nodes["Principled BSDF"]
            for link in list(node.inputs["Normal"].links):
                slot.material.node_tree.links.remove(link)
        # Merge coplanar triangles left by the STL export
        mod = o.modifiers.new("flat", "DECIMATE")
        mod.decimate_type, mod.angle_limit = "DISSOLVE", math.radians(0.6)
        o.select_set(True)
    path = OUT / f"{device}.glb"
    # The parts already lie with +Y up and +Z to the front, so no axis swap
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_apply=True, export_yup=False, export_texcoords=False, export_materials="EXPORT")
    print(device, len(keep), "meshes", path.stat().st_size // 1024, "KB", [o.name for o in keep])


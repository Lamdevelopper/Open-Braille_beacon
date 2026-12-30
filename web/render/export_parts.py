"""
Exports every part of both devices as fine meshes, in assembly position and
millimeters, for the renders and the 3D viewer.

Run with the CadQuery environment, from the repository root:
    python web/render/export_parts.py <output folder>
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad" / "cadquery"))
sys.dont_write_bytecode = True

import cadquery as cq  # noqa: E402

import dimensions as d  # noqa: E402
import receiver as r  # noqa: E402
from backplate import build_backplate  # noqa: E402
from top_cover import build_top_cover  # noqa: E402

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)


def save(name, part, tolerance=0.008):
    cq.exporters.export(part, str(OUT / f"{name}.stl"), tolerance=tolerance, angularTolerance=0.06)
    print(name)


def screw(x, y, head_z, length, up):
    """Countersunk M2 screw. `up` is +1 when the head faces +Z."""
    body = d.cylinder(cq, x, y, 0, length, 2.0)
    head = d.cone(cq, x, y, length - 1.2, length, 2.0, 3.8)
    slot = cq.Workplane("XY", origin=(x, y, length - 0.7)).polygon(4, 1.5).extrude(2)
    cross = cq.Workplane("XY", origin=(x, y, length - 0.7)).rect(2.2, 0.55).extrude(2).union(
        cq.Workplane("XY", origin=(x, y, length - 0.7)).rect(0.55, 2.2).extrude(2))
    part = body.union(head).cut(cross).cut(slot.intersect(cross))
    if up > 0:
        return part.translate((0, 0, head_z - length))
    return part.rotate((x, y, 0), (x + 1, y, 0), 180).translate((0, 0, head_z + length))


def receiver_parts():
    save("receiver-front", r.build_front())
    save("receiver-back", r.build_back())
    save("receiver-button", r.build_button())
    save("receiver-clip", r.build_clip())
    bx, by, bz = r.BATTERY
    pouch = r.block(-bx / 2, bx / 2, r.BATTERY_Y0, r.BATTERY_Y0 + by - 3, r.WALL + 0.1, r.WALL + 0.1 + bz).edges("|Y").fillet(1.6)
    cap = r.block(-bx / 2 + 0.6, bx / 2 - 0.6, r.BATTERY_Y0 + by - 3.2, r.BATTERY_Y0 + by, r.WALL + 0.5, r.WALL + bz - 0.4).edges("|Y").fillet(1.0)
    save("receiver-battery", pouch)
    save("receiver-battery-tape", cap)
    motor = d.cylinder(cq, *r.MOTOR, r.FRONT_IN - r.MOTOR_T, r.FRONT_IN, r.MOTOR_D).edges().fillet(0.35)
    save("receiver-motor", motor)
    screws = [screw(x, y, -r.CLIP_T + 0.05, 16, -1) for x, y in r.SCREWS]
    save("receiver-screws", screws[0].union(screws[1]))


def tag_parts():
    save("tag-backplate", build_backplate())
    save("tag-cover", build_top_cover())
    z = d.PCB_TOP + d.PARTS_H - 5.25
    # Geometría canónica de ambas celdas: la tapa positiva mira a +Y (antena).
    # La polaridad de cada bahía se aplica al montar en scene.load_tag_cells.
    for i, x in enumerate((9.05, 21.75)):
        # 44.5 mm cell with its positive cap
        cell = cq.Workplane("XZ", origin=(0, 0, 0)).circle(5.2).extrude(43.4).edges().fillet(0.5)
        cap = cq.Workplane("XZ", origin=(0, 0.8, 0)).circle(1.9).extrude(1.2).edges(">Y").fillet(0.3)
        ring = cq.Workplane("XZ", origin=(0, 0.02, 0)).circle(5.23).extrude(9)
        for name, part in ((f"tag-cell{i}", cell), (f"tag-cell{i}-cap", cap), (f"tag-cell{i}-band", ring.cut(cq.Workplane("XZ", origin=(0, 1, 0)).circle(5.19).extrude(12)))):
            part = part.translate((0, 43.4 / 2, 0))
            save(name, part.translate((x, 56.55 - 22.25, z)))
    screws = [screw(x, y, d.HEAD_Z, d.SCREW_LEN, 1) for x, y in d.SCREWS]
    save("tag-screws", screws[0].union(screws[1]))


def modules():
    """Details for the two radio modules, on top of their board."""
    shield = cq.Workplane("XY").box(8.6, 11.3, 1.4, centered=(True, True, False)).edges("|Z or >Z").fillet(0.35)
    save("raytac-shield", shield.translate((0, -1.35, 0.8)))
    save("raytac-antenna", cq.Workplane("XY").box(8.0, 1.0, 0.9, centered=(True, True, False)).edges("|Z or >Z").fillet(0.12).translate((0, 6.8, 0.8)))
    pcb = cq.Workplane("XY").box(10, 16, 0.8, centered=(True, True, False))
    for i in range(10):
        for x in (-5, 5):
            pcb = pcb.cut(d.cylinder(cq, x, 0.8 - 0.7 * i, -1, 2, 0.4))
    save("raytac-board", pcb)
    can = cq.Workplane("XY").box(10.6, 9.6, 1.2, centered=(True, True, False)).edges("|Z or >Z").fillet(0.4)
    save("xiao-shield", can)
    save("coin", d.cylinder(cq, 0, 0, 0, 1, 1))


def sign():
    """A plain tactile sign, 150 x 100 mm, to show where the tag goes."""
    plate = cq.Workplane("XY").box(150, 100, 3.2, centered=(True, True, False)).edges("|Z").fillet(7).faces(">Z").edges().fillet(0.8)
    save("sign-plate", plate, 0.02)
    # "exit" in uncontracted Braille: e=15 x=1346 i=24 t=2345
    cells = {"e": (1, 5), "x": (1, 3, 4, 6), "i": (2, 4), "t": (2, 3, 4, 5)}
    spots = {1: (0, 0), 2: (0, -1), 3: (0, -2), 4: (1, 0), 5: (1, -1), 6: (1, -2)}
    dots = None
    for i, letter in enumerate("exit"):
        for n in cells[letter]:
            cx, cy = spots[n]
            dome = cq.Workplane("XY").sphere(1.0).intersect(cq.Workplane("XY").box(3, 3, 0.9, centered=(True, True, False)))
            dome = dome.translate((-58 + i * 6.1 + cx * 2.5, -26 + cy * 2.5, 3.2 - 0.1))
            dots = dome if dots is None else dots.add(dome)
    save("sign-braille", cq.Workplane(obj=cq.Compound.makeCompound(dots.vals())), 0.02)


for job in (receiver_parts, tag_parts, modules, sign):
    job()

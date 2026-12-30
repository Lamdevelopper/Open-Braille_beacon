"""
Open Braille Beacon - shared wall tag dimensions, in millimeters.

Origin: bottom-left corner of the PCB, z = 0 on the wall. This matches the
origin of hardware/tag/obb-tag.step, so the real board drops straight in.

Change values here only. Both printed parts are derived from this file.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PCB_STEP = ROOT / "hardware" / "tag" / "obb-tag.step"
EXPORTS = ROOT / "cad" / "exports"

# --- Printer (0.4 mm nozzle, 0.2 mm layers) ---------------------------------
FIT = 0.3  # gap per side between base rim and cover; tune with fit_coupon.py
PILOT = 1.7  # M2 screw threads directly into plastic; tune with fit_coupon.py
BED_CHAMFER = 0.4  # absorbs elephant foot on the base

# --- PCB, from hardware/tag -------------------------------------------------
PCB_X, PCB_Y, PCB_T, PCB_R = 30.0, 82.0, 1.6, 3.0
SCREWS = [(2.6, 2.6), (27.4, 2.6)]
LED = (17.3, 63.1)
REED_Y = 63.97  # middle of the glass
REED_PINS = [(1.4, 75.4), (1.4, 52.54)]
BATTERY_PINS = [(9.05, 58.2), (21.75, 58.2)]
PARTS_H = 13.0  # tallest part above the PCB (AAA cells in their holder)
CX, CY = PCB_X / 2, PCB_Y / 2

# --- Enclosure --------------------------------------------------------------
PCB_GAP = 0.5  # around the PCB
WALL = 2.0
ROOF = 2.0
BASE_T = 2.5
STANDOFF = 2.0  # room for J1 solder joints under the PCB

IN_X, IN_Y, IN_R = PCB_X + 2 * PCB_GAP, PCB_Y + 2 * PCB_GAP, PCB_R + PCB_GAP
OUT_X, OUT_Y, OUT_R = IN_X + 2 * WALL, IN_Y + 2 * WALL, IN_R + WALL
PCB_Z = BASE_T + STANDOFF
PCB_TOP = PCB_Z + PCB_T
ROOF_Z = PCB_TOP + PARTS_H + 0.5
TOTAL_H = ROOF_Z + ROOF

# Hook along the top edge: 45 degree ridge on the base, groove in the cover.
HOOK_LEN = 20.0
HOOK_Z = BASE_T + 0.9
HOOK_OUT = 0.6  # overlap past the cover's inner wall

# M2x10 countersunk screw. The head sits at the bottom of a deep bore, so a
# common short screw is enough.
SCREW_LEN = 10.0
HEAD_D = 4.4
SCREW_TIP_Z = 1.2
HEAD_Z = SCREW_TIP_Z + SCREW_LEN


def rounded(cq, x, y, z0, z1, r):
    """Rounded rectangle centered on the PCB, from z0 to z1."""
    return (
        cq.Workplane("XY", origin=(CX, CY, z0))
        .rect(x, y)
        .extrude(z1 - z0)
        .edges("|Z")
        .fillet(r)
    )


def cylinder(cq, x, y, z0, z1, d):
    return cq.Workplane("XY", origin=(x, y, z0)).circle(d / 2).extrude(z1 - z0)


def cone(cq, x, y, z0, z1, d0, d1):
    solid = cq.Solid.makeCone(d0 / 2, d1 / 2, z1 - z0, cq.Vector(x, y, z0))
    return cq.Workplane(obj=solid)


def ridge(cq, depth, y_face, length):
    """45 degree V ridge pointing towards +Y from y_face."""
    return (
        cq.Workplane("YZ", origin=(CX - length / 2, 0, 0))
        .polyline(
            [
                (y_face - 0.4, HOOK_Z - depth),
                (y_face, HOOK_Z - depth),
                (y_face + depth, HOOK_Z),
                (y_face, HOOK_Z + depth),
                (y_face - 0.4, HOOK_Z + depth),
            ]
        )
        .close()
        .extrude(length)
    )


def export(cq, part, name):
    """Write the STEP in assembly position and the STL ready to print."""
    for kind in ("step", "stl"):
        (EXPORTS / kind).mkdir(parents=True, exist_ok=True)
    cq.exporters.export(part, str(EXPORTS / "step" / f"{name}.step"))
    flat = part
    if name == "top_cover":  # printed with the outer face on the bed
        flat = part.rotate((0, 0, 0), (1, 0, 0), 180)
    box = flat.val().BoundingBox()
    flat = flat.translate((-box.center.x, -box.center.y, -box.zmin))
    cq.exporters.export(
        flat, str(EXPORTS / "stl" / f"{name}.stl"), tolerance=0.02, angularTolerance=0.1
    )
    print(f"{name}: {box.xlen:.2f} x {box.ylen:.2f} x {box.zlen:.2f} mm")

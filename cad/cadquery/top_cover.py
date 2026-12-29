"""
Open Braille Beacon - wall tag top cover.

Prints with the outer face on the bed, without supports. Run: python top_cover.py
"""

import cadquery as cq

import dimensions as d

EDGE_CHAMFER = 1.5  # a rounded edge would overhang on the bed; 45 degrees does not
POST_D = 5.0
SCREW_POST_D = 6.2  # leaves 0.9 mm around the screw head bore
HOLE_D = 2.4
PRESS_GAP = 0.1  # posts stop just above the PCB
LED_SKIN = 0.4  # two layers: the LED glows through light-colored filament
LED_TUBE_ID, LED_TUBE_OD, LED_TUBE_Z = 2.6, 4.2, d.PCB_TOP + 1.3
HOLD_DOWN = [(3.0, 79.0), (27.0, 79.0)]


def build_top_cover():
    part = d.rounded(cq, d.OUT_X, d.OUT_Y, d.BASE_T, d.TOTAL_H, d.OUT_R)
    part = part.faces(">Z").edges().chamfer(EDGE_CHAMFER)
    cavity = d.rounded(cq, d.IN_X, d.IN_Y, d.BASE_T - 1, d.ROOF_Z, d.IN_R)
    part = part.cut(cavity)

    # Posts reach from the roof to the PCB; the ribs tie them to the side walls
    bottom = d.PCB_TOP + PRESS_GAP
    inside = part.union(cavity)
    for x, y in d.SCREWS + HOLD_DOWN:
        side = -d.PCB_GAP if x < d.CX else d.PCB_X + d.PCB_GAP
        rib = cq.Workplane("XY").box(abs(side - x) + 0.5, 3.0, d.ROOF_Z - bottom + 0.2, centered=(True, True, False))
        rib = rib.translate(((x + side) / 2, y, bottom))
        post = d.cylinder(cq, x, y, bottom, d.ROOF_Z + 0.2, SCREW_POST_D if (x, y) in d.SCREWS else POST_D)
        part = part.union(post.union(rib).intersect(inside))

    # Light tube over the LED, closed by a thin skin
    x, y = d.LED
    part = part.union(d.cylinder(cq, x, y, LED_TUBE_Z, d.ROOF_Z + 0.2, LED_TUBE_OD))
    part = part.cut(d.cylinder(cq, x, y, LED_TUBE_Z - 1, d.TOTAL_H - LED_SKIN, LED_TUBE_ID))

    # M2 countersunk holes: straight bore, then 45 degrees
    slope = (d.HEAD_D - HOLE_D) / 2
    for x, y in d.SCREWS:
        part = part.cut(d.cylinder(cq, x, y, d.HEAD_Z, d.TOTAL_H + 1, d.HEAD_D))
        part = part.cut(d.cone(cq, x, y, d.HEAD_Z - slope, d.HEAD_Z, HOLE_D, d.HEAD_D))
        part = part.cut(d.cylinder(cq, x, y, d.BASE_T, d.HEAD_Z, HOLE_D))

    # Groove for the backplate hook, 0.3 mm looser than the ridge
    part = part.cut(d.ridge(cq, d.HOOK_OUT + 0.3, d.CY + d.IN_Y / 2, d.HOOK_LEN + 1.0))

    # Dimple that marks and centers the setup magnet over the reed switch
    dimple = cq.Workplane("YZ", origin=(-d.PCB_GAP - d.WALL - 1, d.REED_Y, d.PCB_TOP + 1.2))
    return part.cut(dimple.circle(2.6).extrude(1.8))


if __name__ == "__main__":
    d.export(cq, build_top_cover(), "top_cover")

"""
Open Braille Beacon - wall tag backplate.

Prints flat on its wall side, without supports. Run: python backplate.py
"""

import cadquery as cq

import dimensions as d

RIM_T = 1.2  # three 0.4 mm lines
RIM_H = 1.8  # stays below the PCB
POST_D = 5.0
SUPPORTS = [(x, y) for y in (28.0, 47.0, 79.0) for x in (3.0, 27.0)]
WALL_SCREWS = [(15.0, 12.0), (15.0, 48.0)]  # optional M3, away from the antenna
TAPE_X, TAPE_Y = 25.0, 60.0


def build_backplate():
    part = d.rounded(cq, d.OUT_X, d.OUT_Y, 0, d.BASE_T, d.OUT_R)
    part = part.faces("<Z").edges().chamfer(d.BED_CHAMFER)

    # Rim that locates the cover
    x, y, r = d.IN_X - 2 * d.FIT, d.IN_Y - 2 * d.FIT, d.IN_R - d.FIT
    top = d.BASE_T + RIM_H
    rim = d.rounded(cq, x, y, d.BASE_T - 0.2, top, r).cut(
        d.rounded(cq, x - 2 * RIM_T, y - 2 * RIM_T, d.BASE_T - 1, top + 1, r - RIM_T)
    )
    part = part.union(rim)

    # Hook ridge on the top edge
    part = part.union(d.ridge(cq, d.HOOK_OUT + d.FIT, d.CY + y / 2, d.HOOK_LEN))

    # PCB posts
    for px, py in d.SCREWS + SUPPORTS:
        part = part.union(d.cylinder(cq, px, py, d.BASE_T - 0.2, d.PCB_Z, POST_D))
    for px, py in d.SCREWS:
        part = part.cut(d.cylinder(cq, px, py, d.SCREW_TIP_Z - 0.4, d.PCB_Z + 1, d.PILOT))

    # Optional M3 wall screws; the countersink opens upwards, so no supports
    for px, py in WALL_SCREWS:
        part = part.cut(d.cylinder(cq, px, py, -1, d.BASE_T + 1, 3.4))
        part = part.cut(d.cone(cq, px, py, d.BASE_T - 1.5, d.BASE_T + 0.01, 3.4, 6.42))

    # Pockets for the soldered pins of the battery holder and the reed switch
    for px, py in d.BATTERY_PINS + d.REED_PINS:
        part = part.cut(d.cylinder(cq, px, py, d.BASE_T - 1.6, d.PCB_Z + 1, 4.0))

    # Shallow outline that shows where the 25 x 60 mm tape goes. A full recess
    # would leave the first layers hanging in the air.
    outline = d.rounded(cq, TAPE_X + 0.8, TAPE_Y + 0.8, -1, 0.3, 1.4).cut(
        d.rounded(cq, TAPE_X, TAPE_Y, -2, 1, 1.0)
    )
    return part.cut(outline)


if __name__ == "__main__":
    d.export(cq, build_backplate(), "backplate")

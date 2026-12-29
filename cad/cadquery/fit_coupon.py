"""
Open Braille Beacon - printer calibration coupon.

Print this first (a few minutes). Drive an M2 screw into the 1.6, 1.7 and
1.8 mm holes (marked by 1, 2 and 3 notches) and push the loose tab into the
0.2, 0.3 and 0.4 mm slots. Copy the best values to PILOT and FIT in
dimensions.py. Run: python fit_coupon.py
"""

import cadquery as cq

import dimensions as d


def build_fit_coupon():
    block = cq.Workplane("XY").box(36, 16, 4, centered=(True, True, False))
    for i, (pilot, gap) in enumerate(((1.6, 0.2), (1.7, 0.3), (1.8, 0.4))):
        x = (i - 1) * 11
        block = block.cut(d.cylinder(cq, x, 4, 0.6, 5, pilot))
        slot = cq.Workplane("XY").box(8 + 2 * gap, 1.2 + 2 * gap, 5, centered=(True, True, False))
        block = block.cut(slot.translate((x, -3, 1)))
        for n in range(i + 1):
            notch = cq.Workplane("XY").box(0.8, 1.6, 5, centered=(True, True, False))
            block = block.cut(notch.translate((x + (n - i / 2) * 1.8, 8, 1)))
    tab = cq.Workplane("XY").box(8, 6, 1.2, centered=(True, True, False)).translate((0, -14, 0))
    return cq.Workplane(obj=cq.Compound.makeCompound([block.val(), tab.val()]))


if __name__ == "__main__":
    d.export(cq, build_fit_coupon(), "fit_coupon")

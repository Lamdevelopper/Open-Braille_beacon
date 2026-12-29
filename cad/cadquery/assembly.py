"""
Open Braille Beacon - wall tag assembly and fit check.

Puts the printed parts around the real PCB (hardware/tag/obb-tag.step), stops
with an error if anything collides, and exports the assembly.
Run: python assembly.py
"""

import cadquery as cq

import dimensions as d
from backplate import build_backplate
from top_cover import build_top_cover


def overlap(a, b):
    """Volume shared by two shapes, in cubic millimeters."""
    return sum(s.Volume() for s in a.intersect(b).solids().vals())


def cells():
    """Two AAA cells in the holder, 44.5 mm long and 10.5 mm thick."""
    z = d.PCB_TOP + d.PARTS_H - 5.25
    one = cq.Workplane("XZ", origin=(0, 56.55, z)).circle(5.25).extrude(44.5)
    return one.translate((8.65, 0, 0)).union(one.translate((21.35, 0, 0)))


def check(base, cover, pcb):
    results = {
        "base / cover": overlap(base, cover),
        "base / PCB": sum(overlap(base, cq.Workplane(obj=s)) for s in pcb),
        "cover / PCB": sum(overlap(cover, cq.Workplane(obj=s)) for s in pcb),
        "cover / AAA cells": overlap(cover, cells()),
    }
    # Lifting the cover must be stopped by the hook
    lifted = overlap(base, cover.translate((0, 0, 0.8)))
    # Assembly motion: tilted 3 degrees, the cover must reach under the hook
    edge = d.CY + d.IN_Y / 2
    tilted = cover.rotate((0, edge, d.BASE_T), (1, edge, d.BASE_T), -3)
    for shift in (0.9, 0.0):
        moved = tilted.translate((0, shift, 0.15))
        results[f"tilted cover, {shift} mm before the hook"] = overlap(moved, base) + sum(
            overlap(moved, cq.Workplane(obj=s)) for s in pcb
        )
    for name, volume in results.items():
        print(f"{'OK  ' if volume < 0.01 else 'FAIL'} {name}: {volume:.3f} mm3 overlap")
    print(f"{'OK  ' if lifted > 0.5 else 'FAIL'} hook blocks a 0.8 mm lift: {lifted:.2f} mm3")
    print(f"screw thread in plastic: {d.PCB_Z - d.SCREW_TIP_Z:.1f} mm")
    if any(v >= 0.01 for v in results.values()) or lifted <= 0.5:
        raise SystemExit("Fit check failed")


if __name__ == "__main__":
    base, cover = build_backplate(), build_top_cover()
    for name, part in (("backplate", base), ("top_cover", cover)):
        if len(part.solids().vals()) != 1 or not part.val().isValid():
            raise SystemExit(f"{name} is not one valid solid")
    pcb = cq.importers.importStep(str(d.PCB_STEP)).translate((0, 0, d.PCB_Z))
    check(base, cover, pcb.solids().vals())

    assembly = (
        cq.Assembly(name="obb_wall_tag")
        .add(base, name="backplate", color=cq.Color(0.85, 0.83, 0.78))
        .add(cover, name="top_cover", color=cq.Color(0.95, 0.94, 0.9, 0.5))
        .add(pcb, name="pcb", color=cq.Color(0.05, 0.3, 0.15))
        .add(cells(), name="aaa_cells", color=cq.Color(0.7, 0.7, 0.72))
    )
    (d.EXPORTS / "step").mkdir(parents=True, exist_ok=True)
    assembly.save(str(d.EXPORTS / "step" / "wall_tag_assembly.step"))
    print(f"Assembly: {d.OUT_X:.1f} x {d.OUT_Y:.1f} x {d.TOTAL_H:.1f} mm")

"""
Open Braille Beacon - wearable haptic receiver, in millimeters.

Four printed parts: front, back, braille button and belt clip. All print
without supports on a 0.4 mm nozzle. Running this file checks the fit against
the real board (hardware/receiver/obb-receiver.step), then exports STEP and STL.
Run: python receiver.py

Origin: center of the back face. +Y is up, +Z points to the front button.
"""

import cadquery as cq

import dimensions as d
from dimensions import cone, cylinder

FIT = d.FIT
WALL = 2.0
OUT_X, OUT_Y, OUT_R = 30.0, 64.0, 7.0
IN_X, IN_Y, IN_R = OUT_X - 2 * WALL, OUT_Y - 2 * WALL, OUT_R - WALL

# --- Electronics ------------------------------------------------------------
PCB_STEP = d.ROOT / "hardware" / "receiver" / "obb-receiver.step"
PCB_T = 1.6
PCB_Y0, PCB_Y1 = -29.8, 7.5
XIAO_T = 1.0  # Seeed XIAO nRF52840, soldered under the board, parts facing back
XIAO_CY = -16.0
XIAO_X0, XIAO_X1 = -8.1, 12.9
XIAO_HALF_Y = 9.6  # including its solder joints
USB_W, USB_H = 9.0, 3.2
USB_GAP = 1.8  # USB port to back wall; also gives the battery room to swell
BATTERY = (20.5, 30.5, 5.3)  # 502030 protected LiPo, 250 mAh
BATTERY_Y0 = -2.4
TACT_H = 4.3  # PTS645SM43
MOTOR_D, MOTOR_T, MOTOR = 10.0, 3.0, (-5.0, 14.5)
SWITCH_CY = 0.5  # PCM12 slide switch, on a tab of the board
SWITCH_TAB = (5.6, -4.6)

# --- Stack-up ---------------------------------------------------------------
USB_Z = WALL + USB_GAP + USB_H / 2
PCB_Z = WALL + USB_GAP + USB_H + XIAO_T
PCB_TOP = PCB_Z + PCB_T
SPLIT_Z = PCB_Z  # the board rests on the back part, the front closes over it
CAP_Z = PCB_TOP + TACT_H + 0.1
CAP_FLANGE = 1.0
FRONT_IN = CAP_Z + CAP_FLANGE + 0.2
FRONT_Z = FRONT_IN + WALL

BUTTON = (0.0, -15.8)
BUTTON_D, BUTTON_HOLE, BUTTON_FLANGE, BUTTON_RISE = 18.0, 18.7, 20.2, 1.0
DOT_PITCH = 2.5  # standard braille cell

SCREWS = [(-10.1, -27.2), (10.1, -27.2)]  # M2x16 countersunk, through clip and board
CLIP_X, CLIP_T, ARM_T, BELT_GAP = 26.0, 3.0, 2.8, 5.0
HOOK_LEN, HOOK_OUT = 16.0, 0.6


def body(x, y, r, z0, z1):
    return cq.Workplane("XY", origin=(0, 0, z0)).rect(x, y).extrude(z1 - z0).edges("|Z").fillet(r)


def block(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def prism(points, width):
    """Extrude a YZ profile symmetrically along X."""
    return cq.Workplane("YZ", origin=(-width / 2, 0, 0)).polyline(points).close().extrude(width)


def ridge(y, z, depth, length, direction=1):
    s = direction
    return prism([(y - 0.4 * s, z - depth), (y, z - depth), (y + depth * s, z), (y, z + depth), (y - 0.4 * s, z + depth)], length)


def braille_cell(x, y):
    return [(x + i * DOT_PITCH / 2, y + j * DOT_PITCH) for i in (-1, 1) for j in (-1, 0, 1)]


def usb_cut():
    """Slot open towards the front, so the board with the USB port drops in."""
    slot = block(IN_X / 2 - 1, OUT_X, XIAO_CY - USB_W / 2 - 0.4, XIAO_CY + USB_W / 2 + 0.4, USB_Z - USB_H / 2 - 0.4, SPLIT_Z + 1)
    recess = cq.Workplane("YZ", origin=(OUT_X / 2 - 1, XIAO_CY, USB_Z)).rect(13, 7).extrude(3).edges("|X").fillet(3)
    return slot.union(recess)


def switch_cut():
    """Room for the switch tab, and a finger pocket around the lever."""
    y0, y1 = SWITCH_TAB[1] - 0.3, SWITCH_TAB[0] + 0.3
    tab = block(IN_X / 2 - 1, IN_X / 2 + 1.15, y0, y1, SPLIT_Z - 0.1, PCB_TOP + 1.9)
    lever = block(IN_X / 2, OUT_X, SWITCH_CY - 2.6, SWITCH_CY + 2.6, SPLIT_Z - 0.1, PCB_TOP + 1.9)  # open below: the front slides over it
    z = PCB_TOP + 0.8
    pocket = cq.Workplane("YZ", origin=(OUT_X / 2 - 0.8, SWITCH_CY, z)).rect(10, 5.5).workplane(offset=0.9).rect(12, 7.5).loft()
    return tab.union(lever).union(pocket)


def build_back():
    part = body(OUT_X, OUT_Y, OUT_R, 0, SPLIT_Z).faces("<Z").edges().chamfer(1.0)
    part = part.cut(body(IN_X, IN_Y, IN_R, WALL, SPLIT_Z + 1))

    # Inner ring: a shelf under the board, and above it a rim that locates the
    # front, with the hook on the top edge
    x, y, r, t = IN_X - 2 * FIT, IN_Y - 2 * FIT, IN_R - FIT, 1.2
    hole = body(x - 2 * t, y - 2 * t, r - t, 0, 20)
    ring = body(IN_X + 0.2, IN_Y + 0.2, IN_R, WALL - 0.2, SPLIT_Z).cut(hole)
    ring = ring.union(body(x, y, r, SPLIT_Z - 0.2, SPLIT_Z + 1.8).cut(hole).cut(block(-20, 20, -40, PCB_Y1 + 0.4, 0, 20)))
    ring = ring.cut(block(-20, 20, -40, XIAO_CY + XIAO_HALF_Y + 0.3, 0, 20))
    bx, by, bz = BATTERY
    ring = ring.cut(block(-bx / 2 - 0.3, bx / 2 + 0.3, 0, BATTERY_Y0 + by + 0.2, 0, WALL + bz + 0.8))
    part = part.union(ring).union(ridge(y / 2, SPLIT_Z + 0.9, HOOK_OUT + FIT, HOOK_LEN))

    # Screw posts, trimmed to clear the solder joints of the XIAO
    for sx, sy in SCREWS:
        part = part.union(cylinder(cq, sx, sy, WALL - 0.2, SPLIT_Z, 5.0).cut(block(-20, 20, XIAO_CY - XIAO_HALF_Y - 0.2, 0, 0, 20)))
    # A post beside the antenna end takes the push of the button
    part = part.union(block(-IN_X / 2 - 0.2, XIAO_X0 - 1.2, XIAO_CY - 3, XIAO_CY + 3, WALL - 0.2, SPLIT_Z))

    for sx, sy in SCREWS:
        part = part.cut(cylinder(cq, sx, sy, -1, SPLIT_Z + 1, 2.4))
    # Groove in the top wall for the clip
    part = part.cut(ridge(OUT_Y / 2, 3.0, HOOK_OUT + 0.3, CLIP_X + 1, -1))
    return part.cut(usb_cut())


def build_front():
    part = body(OUT_X, OUT_Y, OUT_R, SPLIT_Z, FRONT_Z).faces(">Z").edges().chamfer(WALL)
    cavity = body(IN_X, IN_Y, IN_R, SPLIT_Z - 1, FRONT_IN)
    part = part.cut(cavity)
    inside = part.union(cavity)
    top = FRONT_IN + 0.2

    add = cylinder(cq, *SCREWS[0], PCB_TOP + 0.05, top, 5.0).union(cylinder(cq, *SCREWS[1], PCB_TOP + 0.05, top, 5.0))
    # Fingers that press the upper corners of the board, tied to the walls
    for x in (-IN_X / 2, IN_X / 2 - 1.6):
        add = add.union(block(x - 0.2, x + 1.8, 6.2, 7.4, PCB_TOP + 0.1, top))
    # Motor ring: glued against the front wall so the vibration reaches the hand
    ring = cylinder(cq, *MOTOR, FRONT_IN - 2, top, MOTOR_D + 2.3).cut(cylinder(cq, *MOTOR, 0, 40, MOTOR_D + 0.3))
    add = add.union(ring.cut(block(MOTOR[0] - 1.5, MOTOR[0] + 1.5, MOTOR[1] - 8, MOTOR[1], 0, 40)))
    part = part.union(add.intersect(inside))

    for sx, sy in SCREWS:
        part = part.cut(cylinder(cq, sx, sy, SPLIT_Z - 1, FRONT_IN - 0.4, d.PILOT))
    part = part.cut(cylinder(cq, *BUTTON, 0, 40, BUTTON_HOLE))
    # Six sunk dots: the project mark
    for x, y in braille_cell(0, 21):
        part = part.cut(cone(cq, x, y, FRONT_Z - 0.6, FRONT_Z + 0.01, 0.8, 1.8))
    part = part.cut(ridge(IN_Y / 2, SPLIT_Z + 0.9, HOOK_OUT + 0.3, HOOK_LEN + 1))
    part = part.cut(usb_cut().cut(block(0, 40, -40, 40, SPLIT_Z, 40).cut(block(OUT_X / 2 - 1, 40, -40, 40, 0, 40)))).cut(switch_cut())
    # Tongue that closes the USB slot above the port
    tongue = block(IN_X / 2 + 0.1, OUT_X / 2 - 1.1, XIAO_CY - USB_W / 2, XIAO_CY + USB_W / 2, USB_Z + USB_H / 2 + 0.4, SPLIT_Z + 0.3)
    return part.union(tongue)


def build_button():
    x, y = BUTTON
    part = cylinder(cq, x, y, CAP_Z, FRONT_Z + BUTTON_RISE, BUTTON_D).faces(">Z").edges().chamfer(0.8)
    part = part.union(cylinder(cq, x, y, CAP_Z, CAP_Z + CAP_FLANGE, BUTTON_FLANGE))
    # Raised full braille cell, so the button is found and read by touch
    for dx, dy in braille_cell(x, y):
        part = part.union(cone(cq, dx, dy, FRONT_Z + BUTTON_RISE - 0.1, FRONT_Z + BUTTON_RISE + 0.6, 1.6, 0.9))
    return part


def build_clip():
    """One constant profile. Printed on its side, the layers run along the arm."""
    top = OUT_Y / 2 + FIT
    root, tip = 27.0, -14.0
    outer = -CLIP_T - BELT_GAP
    part = prism([(-31, -CLIP_T), (-31, 0), (top, 0), (top, 4.8), (top + 2.2, 4.8), (top + 2.2, outer - ARM_T + 3),
                  (top - 0.8, outer - ARM_T), (root, outer - ARM_T), (tip, -CLIP_T - 0.3 - ARM_T), (tip - 7, -CLIP_T - 3.3 - ARM_T),
                  (tip - 7, -CLIP_T - 3.3), (tip, -CLIP_T - 0.3), (root - 2.0, outer), (root, outer + 1.6), (root, -CLIP_T - 1.6), (root - 1.6, -CLIP_T)], CLIP_X)
    part = part.union(ridge(top, 3.0, HOOK_OUT + FIT, CLIP_X, -1))
    part = part.faces("<X or >X").edges().chamfer(0.4)
    # Corners cut at 45 degrees: nothing sticks out of the rounded case
    for corner_y, size in ((top + 2.2, 5.5), (-31, 1.8)):
        s = 1 if corner_y > 0 else -1
        for x in (-CLIP_X / 2, CLIP_X / 2):
            k = 1 if x > 0 else -1
            triangle = [(x + k, corner_y + s), (x - k * (size + 1), corner_y + s), (x + k, corner_y - s * (size + 1))]
            part = part.cut(cq.Workplane("XY", origin=(0, 0, -20)).polyline(triangle).close().extrude(40))
    for sx, sy in SCREWS:
        part = part.cut(cylinder(cq, sx, sy, -20, 1, 2.4))
        part = part.cut(cone(cq, sx, sy, -CLIP_T - 0.01, -CLIP_T + 1.2, 4.6, 2.2))
    return part


def electronics():
    board = cq.importers.importStep(str(PCB_STEP)).translate((0, 0, PCB_Z))
    parts = {f"board part {i}": cq.Workplane(obj=s) for i, s in enumerate(board.solids().vals())}
    bx, by, bz = BATTERY
    parts["battery"] = block(-bx / 2, bx / 2, BATTERY_Y0, BATTERY_Y0 + by, WALL + 0.1, WALL + 0.1 + bz)
    parts["motor"] = cylinder(cq, *MOTOR, FRONT_IN - MOTOR_T, FRONT_IN, MOTOR_D)
    return parts


def overlap(a, b):
    return sum(s.Volume() for s in a.intersect(b).solids().vals())


def check(printed, parts):
    failed = False

    def report(name, ok):
        nonlocal failed
        failed |= not ok
        print(f"{'OK  ' if ok else 'FAIL'} {name}")

    names = list(printed)
    for i, a in enumerate(names):
        for b in [*names[i + 1:], *parts]:
            volume = overlap(printed[a], printed.get(b) or parts[b])
            if volume > 0.01:
                report(f"{a} / {b}: {volume:.2f} mm3 overlap", False)
    board = [p for name, p in parts.items() if name.startswith("board")]
    for loose in ("battery", "motor"):
        report(f"{loose} clears the board", sum(overlap(parts[loose], p) for p in board) < 0.01)
    button, front, back = printed["button"], printed["front"], printed["back"]
    report("button cannot fall out", overlap(button.translate((0, 0, 0.6)), front) > 1)
    report("button travels 0.4 mm freely", overlap(button.translate((0, 0, -0.4)), front.union(back)) < 0.01)
    report("button reaches the switch", sum(overlap(button.translate((0, 0, -0.4)), p) for p in board) > 0.1)
    report("hook holds the front", overlap(front.translate((0, 0, 0.8)), back) > 0.5)
    report("hook holds the clip", overlap(printed["clip"].translate((0, 0, -0.8)), back) > 0.5)
    lifts = [sum(overlap(back, p.translate((0, 0, z))) for p in board) for z in (0.5, 2, 4, 6)]
    report("board drops into the back from above", max(lifts) < 0.01)
    report("front closes over the board from above", max(sum(overlap(front.translate((0, 0, z)), p) for p in board) for z in (0.5, 2, 4)) < 0.01)
    # The front goes on tilted: top edge under the hook first, then down
    tilted = front.rotate((0, IN_Y / 2, SPLIT_Z), (1, IN_Y / 2, SPLIT_Z), -3)
    for shift in (0.9, 0.0):
        moved = tilted.translate((0, shift, 0.15))
        hits = overlap(moved, back) + sum(overlap(moved, p) for p in parts.values() if p is not parts["motor"])
        report(f"tilted front, {shift} mm before the hook", hits < 0.01)
    if failed:
        raise SystemExit("Fit check failed")
    print(f"OK   no collisions between 4 printed parts and {len(parts)} components")


def export(part, name, rotation=None):
    for kind in ("step", "stl"):
        (d.EXPORTS / kind).mkdir(parents=True, exist_ok=True)
    cq.exporters.export(part, str(d.EXPORTS / "step" / f"{name}.step"))
    flat = part.rotate((0, 0, 0), *rotation) if rotation else part
    box = flat.val().BoundingBox()
    flat = flat.translate((-box.center.x, -box.center.y, -box.zmin))
    cq.exporters.export(flat, str(d.EXPORTS / "stl" / f"{name}.stl"), tolerance=0.02, angularTolerance=0.1)
    print(f"{name}: {box.xlen:.1f} x {box.ylen:.1f} x {box.zlen:.1f} mm on the bed")


if __name__ == "__main__":
    printed = {"front": build_front(), "back": build_back(), "button": build_button(), "clip": build_clip()}
    for name, part in printed.items():
        if len(part.solids().vals()) != 1 or not part.val().isValid():
            raise SystemExit(f"{name} is not one valid solid ({len(part.solids().vals())} solids)")
    parts = electronics()
    check(printed, parts)
    export(printed["front"], "receiver_front", ((1, 0, 0), 180))
    export(printed["back"], "receiver_back")
    export(printed["button"], "receiver_button")
    export(printed["clip"], "receiver_clip", ((0, 1, 0), 90))
    assembly = cq.Assembly(name="obb_receiver")
    for name, part in {**printed, **parts}.items():
        assembly.add(part, name=name)
    assembly.save(str(d.EXPORTS / "step" / "receiver_assembly.step"))
    print(f"Case: {OUT_X:.1f} x {OUT_Y:.1f} x {FRONT_Z:.1f} mm, {FRONT_Z + CLIP_T + BELT_GAP + ARM_T:.1f} mm with the clip")

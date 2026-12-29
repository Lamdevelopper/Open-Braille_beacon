"""
Open Braille Beacon - wearable haptic receiver, in millimeters.

Four printed parts: front, back, braille button and belt clip. All print
without supports on a 0.4 mm nozzle. Running this file checks the fit against
simple models of the electronics, then exports STEP and STL files.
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
XIAO_X, XIAO_Y, XIAO_T = 21.0, 17.8, 1.0  # Seeed XIAO nRF52840
XIAO_Z = WALL + 1.2  # room for the BAT solder pads underneath
XIAO_CY = -16.0
XIAO_X1 = IN_X / 2 - 0.1  # USB edge against the right wall
XIAO_X0 = XIAO_X1 - XIAO_X
USB_W, USB_H, USB_OUT = 9.0, 3.2, 1.5
USB_Z = XIAO_Z + XIAO_T + USB_H / 2
SHIELD_H = 1.8
BATTERY = (20.5, 30.5, 5.3)  # 502030 protected LiPo, 250 mAh
BATTERY_Y0 = -2.4
BOARD_X, BOARD_Y, BOARD_T = 11.0, 26.8, 1.6  # perfboard for button and driver
BOARD_CX = 0.0
BOARD_Z = XIAO_Z + XIAO_T + SHIELD_H + 1.7  # solder joints above the XIAO
BOARD_SCREWS = [(BOARD_CX, XIAO_CY - 11.2), (BOARD_CX, XIAO_CY + 11.2)]
TACT_H = 5.0  # 6 x 6 x 5 mm tactile switch
MOTOR_D, MOTOR_T, MOTOR = 10.0, 3.0, (-5.0, 12.0)
SWITCH_Y, SWITCH_H, SWITCH_D = 8.8, 3.9, 3.7  # SS-12D00 slide switch body
SWITCH_CY = 14.0

# --- Stack-up ---------------------------------------------------------------
SPLIT_Z = USB_Z  # the case opens across the middle of the USB port
CAP_Z = BOARD_Z + BOARD_T + TACT_H + 0.1
CAP_FLANGE = 1.0
FRONT_IN = CAP_Z + CAP_FLANGE + 0.2
FRONT_Z = FRONT_IN + WALL
SWITCH_CZ = WALL + BATTERY[2] + 0.8 + SWITCH_H / 2

BUTTON = (0.0, XIAO_CY)
BUTTON_D, BUTTON_HOLE, BUTTON_FLANGE, BUTTON_RISE = 18.0, 18.7, 20.2, 1.0
DOT_PITCH = 2.5  # standard braille cell

SCREWS = [(-10.8, -27.7), (10.8, -27.7)]  # M2x12 countersunk, through the clip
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
    plug = cq.Workplane("YZ", origin=(IN_X / 2 - 1, XIAO_CY, USB_Z)).rect(USB_W + 0.8, USB_H + 0.8).extrude(5).edges("|X").fillet(1.2)
    recess = cq.Workplane("YZ", origin=(OUT_X / 2 - 1, XIAO_CY, USB_Z)).rect(13, 7.5).extrude(3).edges("|X").fillet(3)
    return plug.union(recess)


def build_back():
    part = body(OUT_X, OUT_Y, OUT_R, 0, SPLIT_Z).faces("<Z").edges().chamfer(1.0)
    part = part.cut(body(IN_X, IN_Y, IN_R, WALL, SPLIT_Z + 1))

    # Rim that locates the front, with the hook on the top edge
    x, y, r, t = IN_X - 2 * FIT, IN_Y - 2 * FIT, IN_R - FIT, 1.2
    rim = body(x, y, r, WALL - 0.2, SPLIT_Z + 1.8).cut(body(x - 2 * t, y - 2 * t, r - t, 0, 20))
    rim = rim.union(body(IN_X + 0.2, IN_Y + 0.2, IN_R, WALL - 0.2, SPLIT_Z - 0.2).cut(body(x - 2 * t, y - 2 * t, r - t, 0, 20)))
    rim = rim.cut(block(0, 20, XIAO_CY - 9.6, XIAO_CY + 9.6, 0, 20))  # the XIAO drops in here
    bx, by, bz = BATTERY
    rim = rim.cut(block(-bx / 2 - 0.3, bx / 2 + 0.3, 0, BATTERY_Y0 + by + 0.2, 0, WALL + bz + 0.5))
    part = part.union(rim).union(ridge(y / 2, SPLIT_Z + 0.9, HOOK_OUT + FIT, HOOK_LEN))
    for sx, sy in SCREWS:
        part = part.cut(cylinder(cq, sx, sy, SPLIT_Z, 20, 5.8))
        part = part.union(cylinder(cq, sx, sy, WALL - 0.2, SPLIT_Z, 5.0))

    # XIAO: two rails and an end stop that takes the push of the USB plug
    for side in (-1, 1):
        edge = XIAO_CY + side * XIAO_Y / 2
        part = part.union(block(XIAO_X0, IN_X / 2 + 0.2, min(edge, edge - side), max(edge, edge - side), WALL - 0.2, XIAO_Z))
    part = part.union(block(XIAO_X0 - 1.5, XIAO_X0 - 0.2, XIAO_CY - 6, XIAO_CY + 6, WALL - 0.2, XIAO_Z + XIAO_T))

    # Perfboard posts
    for px, py in BOARD_SCREWS:
        part = part.union(cylinder(cq, px, py, WALL - 0.2, BOARD_Z, 3.8))
        part = part.cut(cylinder(cq, px, py, WALL + 0.6, BOARD_Z + 1, 1.6))

    # Battery side fences
    for side in (-1, 1):
        a, b = sorted((side * (BATTERY[0] / 2 + 0.3), side * (BATTERY[0] / 2 + 1.4)))
        part = part.union(block(a, b, 3, 24, WALL - 0.2, SPLIT_Z))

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

    add = cylinder(cq, *SCREWS[0], SPLIT_Z + 0.05, top, 5.0).union(cylinder(cq, *SCREWS[1], SPLIT_Z + 0.05, top, 5.0))
    # Fingers that hold the XIAO down
    for x, y in ((XIAO_X0 - 0.3, XIAO_CY - 8.2), (XIAO_X0 - 0.3, XIAO_CY + 8.2), (XIAO_X1 - 1.3, XIAO_CY + 8.0)):
        add = add.union(cylinder(cq, x, y, XIAO_Z + XIAO_T + 0.1, top, 2.4))
        x0, x1 = sorted((x, IN_X / 2 + 0.2 if x > 0 else -IN_X / 2 - 0.2))
        add = add.union(block(x0, x1, y - 0.8, y + 0.8, SPLIT_Z + 2.2, top))  # rib to the wall
    # Motor ring: glued against the front wall so the vibration reaches the hand
    ring = cylinder(cq, *MOTOR, FRONT_IN - 2, top, MOTOR_D + 2.3).cut(cylinder(cq, *MOTOR, 0, 40, MOTOR_D + 0.3))
    add = add.union(ring.cut(block(MOTOR[0] - 1.5, MOTOR[0] + 1.5, MOTOR[1] - 8, MOTOR[1], 0, 40)))
    # Slide switch cradle
    x0, z0 = IN_X / 2 - SWITCH_D, SWITCH_CZ - SWITCH_H / 2
    half = SWITCH_Y / 2 + 0.2
    add = add.union(block(x0, IN_X / 2, SWITCH_CY - half, SWITCH_CY + half, SWITCH_CZ + SWITCH_H / 2 + 0.1, top))
    for side in (-1, 1):
        a, b = sorted((SWITCH_CY + side * half, SWITCH_CY + side * (half + 1.2)))
        add = add.union(block(x0 - 1.2, IN_X / 2 + 0.2, a, b, z0, top))
        a, b = sorted((SWITCH_CY + side * (half - 0.9), SWITCH_CY + side * (half + 0.2)))
        add = add.union(block(x0 - 1.2, x0 - 0.1, a, b, z0, top))
    part = part.union(add.intersect(inside))

    for sx, sy in SCREWS:
        part = part.cut(cylinder(cq, sx, sy, SPLIT_Z - 1, SPLIT_Z + 5, d.PILOT))
    part = part.cut(cylinder(cq, *BUTTON, 0, 40, BUTTON_HOLE))
    lever = cq.Workplane("YZ", origin=(IN_X / 2 - 1, SWITCH_CY, SWITCH_CZ))
    part = part.cut(lever.rect(5.0, 2.6).extrude(5))
    part = part.cut(lever.workplane(offset=2.2).rect(9, 5).extrude(5))
    # Six sunk dots: the project mark
    for x, y in braille_cell(0, 21):
        part = part.cut(cone(cq, x, y, FRONT_Z - 0.6, FRONT_Z + 0.01, 0.8, 1.8))
    part = part.cut(ridge(IN_Y / 2, SPLIT_Z + 0.9, HOOK_OUT + 0.3, HOOK_LEN + 1))
    return part.cut(usb_cut())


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
    for corner_y, size in ((top + 2.2, 5.5), (-31, 2.0)):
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
    x0, y0 = XIAO_X0, XIAO_CY
    z = XIAO_Z + XIAO_T
    parts = {
        "xiao": block(x0, XIAO_X1, y0 - XIAO_Y / 2, y0 + XIAO_Y / 2, XIAO_Z, z),
        "usb": block(XIAO_X1 - 7.5, XIAO_X1 + USB_OUT, y0 - USB_W / 2, y0 + USB_W / 2, z, z + USB_H),
        "shield": block(x0 + 3, x0 + 13, y0 - 6, y0 + 6, z, z + SHIELD_H),
        "battery": block(-BATTERY[0] / 2, BATTERY[0] / 2, BATTERY_Y0, BATTERY_Y0 + BATTERY[1], WALL + 0.1, WALL + 0.1 + BATTERY[2]),
        "perfboard": block(BOARD_CX - BOARD_X / 2, BOARD_CX + BOARD_X / 2, y0 - BOARD_Y / 2, y0 + BOARD_Y / 2, BOARD_Z, BOARD_Z + BOARD_T),
        "tact": block(-3, 3, y0 - 3, y0 + 3, BOARD_Z + BOARD_T, BOARD_Z + BOARD_T + 3.5).union(cylinder(cq, 0, y0, BOARD_Z + BOARD_T, BOARD_Z + BOARD_T + TACT_H, 3.5)),
        "motor": cylinder(cq, *MOTOR, FRONT_IN - MOTOR_T, FRONT_IN, MOTOR_D),
        "switch": block(IN_X / 2 - SWITCH_D, IN_X / 2, SWITCH_CY - SWITCH_Y / 2, SWITCH_CY + SWITCH_Y / 2, SWITCH_CZ - SWITCH_H / 2, SWITCH_CZ + SWITCH_H / 2)
        .union(block(IN_X / 2, IN_X / 2 + 3, SWITCH_CY - 2, SWITCH_CY, SWITCH_CZ - 1, SWITCH_CZ + 1)),
    }
    return parts


def overlap(a, b):
    return sum(s.Volume() for s in a.intersect(b).solids().vals())


def check(printed, parts):
    failed = False
    everything = {**printed, **parts}
    names = list(everything)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            volume = overlap(everything[a], everything[b])
            if volume > 0.01:
                failed = True
                print(f"FAIL {a} / {b}: {volume:.2f} mm3 overlap")
    button = printed["button"]
    tests = {
        "button cannot fall out": overlap(button.translate((0, 0, 0.6)), printed["front"]) > 1,
        "button travels 0.5 mm freely": overlap(button.translate((0, 0, -0.5)), printed["front"].union(printed["back"])) < 0.01,
        "hook holds the front": overlap(printed["front"].translate((0, 0, 0.8)), printed["back"]) > 0.5,
        "hook holds the clip": overlap(printed["clip"].translate((0, 0, -0.8)), printed["back"]) > 0.5,
        "XIAO drops in from above": overlap(printed["back"], block(XIAO_X0, XIAO_X1, XIAO_CY - XIAO_Y / 2, XIAO_CY + XIAO_Y / 2, XIAO_Z, 20)
                                            .cut(cylinder(cq, *BOARD_SCREWS[0], 0, 30, 4)).cut(cylinder(cq, *BOARD_SCREWS[1], 0, 30, 4))) < 0.01,
    }
    for name, ok in tests.items():
        failed |= not ok
        print(f"{'OK  ' if ok else 'FAIL'} {name}")
    if failed:
        raise SystemExit("Fit check failed")
    print("OK   no collisions between 4 printed parts and 8 components")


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

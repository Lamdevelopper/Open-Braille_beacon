"""
Renders the images of the website from the real CAD and PCB files.

    python web/render/shots.py <parts folder> <output folder> <shot> [frames]

`frames` is a range such as 0:12, so several processes can share a sequence.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from scene import *  # noqa: E402,F403

SRC, OUT, SHOT = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
SPAN = [int(v) for v in sys.argv[4].split(":")] if len(sys.argv) > 4 else None
TURN = 36

# How far each part travels along the depth of the device when it opens, in mm
APART = {
    "receiver": {"button": 62, "front": 44, "motor": 26, "board": 8, "xiao": -6, "battery": -26, "back": -46, "clip": -64, "screws": -92},
    "tag": {"cover": 50, "screws": 74, "cells": 26, "board": 2, "backplate": -26},
}
PIVOT = {"receiver": (0, 0, 7), "tag": (15, 41, 10)}


def studio():
    world((0.95, 0.97, 1), 0.42)
    area("top", (-3, -6, 22), (0, 0, 0), 12, 1900)
    area("left", (-20, -9, 5), (0, 0, 0), 5, 2100, size_y=18)
    area("edge", (16, 5, 7), (0, 0, 0), 3, 2300, (1, 0.97, 0.93), size_y=18)
    area("front", (7, -24, 4), (0, 0, 0), 14, 1500)


def load(device, m):
    return {"receiver": load_receiver, "tag": load_tag}[device](SRC, m)


def stand(device, parts, turn=0):
    """Device upright, its face toward the camera (-Y)."""
    return assembly(device, parts, (0, 0, 0), (90, 0, turn), PIVOT[device])


def ease(t):
    return t * t * (3 - 2 * t)


def explode(device, parts, amount):
    for name, part in parts.items():
        shift(part, z=APART[device].get(name, 0) * amount)
    # shift() replaces the location only; the pivot lives in the parent inverse


def frames(total):
    return range(*(SPAN or (0, total)))


def sequence(device):
    reset()
    m = mats()
    root = stand(device, load(device, m))
    studio()
    far = {"receiver": 14.8, "tag": 18.6}[device] * 1.75
    camera((0, -far * 0.975, far * 0.22), (0, 0, 0), 85)
    for i in frames(TURN):
        root.rotation_euler = (math.radians(90), 0, math.radians(-28 + 360 * i / TURN))
        render(OUT / f"{device}-turn-{i:02d}.png", 1120, 840, 72)


def board(device, side):
    """One face of a board, straight on. The receiver keeps its XIAO in the back view."""
    reset()
    m = mats()
    parts = load(device, m)
    keep = {"receiver": ("board", "xiao"), "tag": ("board",)}[device]
    for name, part in list(parts.items()):
        if name not in keep:
            for o in list(part.children):
                bpy.data.objects.remove(o)
    pivot = {"receiver": (0.6, -11.2, 8.8), "tag": (15, 41, 5.3)}[device]
    root = assembly(device, parts, (0, 0, 0), (90, 0, 0 if side == "front" else 180), pivot)
    studio()
    tall = {"receiver": 4.6, "tag": 9.6}[device]
    cam = camera((0, -60, 0), (0, 0, 0), 100)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = tall
    ratio = {"receiver": 0.8, "tag": 0.45}[device]
    render(OUT / f"{device}-board-{side}.png", int(1500 * ratio), 1500, 128)


def night():
    """Dark studio: the outline is drawn by light from behind."""
    world((0.9, 0.95, 1), 0.16)
    area("rim-left", (-17, 11, 9), (0, 0, 0), 4, 5200, (0.86, 0.95, 1), size_y=20)
    area("rim-right", (17, 9, 6), (0, 0, 0), 4, 5200, (1, 0.98, 0.95), size_y=20)
    area("top", (0, -2, 21), (0, 0, 0), 9, 1500)
    area("front", (-9, -25, 11), (0, 0, 0), 13, 3600, (1, 1, 1))


SCROLL = 40


def scroll(device):
    """The device turns toward its side and comes apart. Played by scrolling the page."""
    reset()
    m = mats()
    parts = load(device, m)
    root = stand(device, parts)
    night()
    cam = camera((0, -40, 9), (0, 0, 0), 85)
    near, wide = {"receiver": (31, 44), "tag": (37, 47)}[device]
    for i in frames(SCROLL):
        t = i / (SCROLL - 1)
        amount = ease(max(0, (t - 0.12) / 0.88))
        explode(device, parts, amount)
        root.rotation_euler = (math.radians(90), 0, math.radians(28 - 90 * ease(t)))
        far = near + (wide - near) * amount
        cam.location = (0, -far * 0.97, far * 0.24)
        cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
        render(OUT / f"{device}-scroll-{i:02d}.png", 1400, 875, 80)


def hero():
    """The tag on a dark wall beside a tactile sign, framed like the first concept image."""
    reset()
    m = mats()
    world((0.7, 0.82, 1), 0.05)
    bpy.ops.mesh.primitive_plane_add(size=300)
    bpy.context.object.data.materials.append(m["wall"])
    p = SRC / "parts"
    upright = Matrix.Rotation(math.radians(90), 4, "Z")
    stl(p, "sign-plate", m["sign"], (-14, 0, 0), upright)
    for row in range(3):
        stl(p, "sign-braille", m["sign"], (24, 78 - 15 * row, 0))
    line([(-4.6, 0.9), (1.8, 0.9)], m["sign"])
    line([(-3.4, -5.2), (-3.4, -0.6)], m["sign"])
    line([(-4.5, -1.9), (-3.4, -0.6), (-2.3, -1.9)], m["sign"])
    line([(-1.2, -5.0), (-0.3, -5.0), (-0.3, -4.0), (0.5, -4.0), (0.5, -3.0), (1.3, -3.0), (1.3, -2.0), (2.1, -2.0)], m["sign"])
    assembly("tag", load("tag", m), (64, 0, 11), (0, 0, 0), (15, 41, 10))
    area("graze", (-30, 24, 15), (1, 0, 0), 6, 30000, (1, 0.985, 0.96))
    area("side", (26, 6, 20), (3, 0, 0), 9, 3400, (1, 0.98, 0.95))
    camera((21, -3.5, 50), (-4.2, -0.6, 0), 50, up=(0, 1, 0))
    bpy.context.scene.render.film_transparent = False
    render(OUT / "wall.png", 1672, 940, 256)


def line(points, mat):
    """Raised line of the sign."""
    curve = bpy.data.curves.new("line", "CURVE")
    curve.dimensions, curve.bevel_depth = "3D", 0.12
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, (x, y) in zip(spline.points, points):
        point.co = (x, y, 0.33, 1)
    obj = bpy.data.objects.new("line", curve)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)


def boards():
    """Both boards floating over black."""
    reset()
    m = mats()
    night()
    area("face", (4, -20, 16), (0, 0, 0), 10, 2300)
    for device, keep, place, turn in (("tag", ("board", "cells"), (-26, 0, 0), (74, 0, 30)), ("receiver", ("board", "xiao"), (24, -6, -4), (74, 0, -28))):
        parts = load(device, m)
        for name, part in parts.items():
            if name not in keep:
                for o in list(part.children):
                    bpy.data.objects.remove(o)
        pivot = {"receiver": (0.6, -11.2, 8), "tag": PIVOT["tag"]}[device]
        assembly(device, parts, place, turn, pivot)
    camera((0, -40, 7), (0, 0, -0.1), 105)
    render(OUT / "boards.png", 1600, 1200, 192)


def knoll():
    """Every part of both devices, laid out and seen from above."""
    reset()
    m = mats()
    world((0.8, 0.9, 1), 0.16)
    area("window", (-16, 14, 22), (0, 0, 0), 9, 5200)
    area("fill", (18, -12, 20), (0, 0, 0), 14, 1500)
    spots = {
        "receiver": {"front": (-66, 24), "back": (-30, 24), "clip": (4, 22), "button": (-66, -32), "board": (-32, -36), "xiao": (4, -30), "battery": (22, -58), "motor": (-66, -58), "screws": (-8, -62)},
        "tag": {"cover": (42, 14), "backplate": (82, 14), "board": (122, 14), "cells": (62, -56), "screws": (112, -52)},
    }
    for device, places in spots.items():
        parts = load(device, m)
        for name, part in parts.items():
            low = Vector((1e9,) * 3)
            high = -low
            flip = name in ("cover", "xiao", "front") and device == "receiver" and name == "xiao"
            turn = Matrix.Rotation(math.pi, 4, "X") if flip else Matrix.Identity(4)
            if name == "screws":
                turn = Matrix.Rotation(math.pi / 2, 4, "X")
            for o in part.children:
                o.data.transform(turn)
                for v in o.data.vertices:
                    low = Vector(map(min, low, v.co))
                    high = Vector(map(max, high, v.co))
            x, y = places[name]
            part.location = Vector((x * MM, y * MM, 0)) - Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    floor(0)
    camera((2.9, -3, 78), (2.9, -1.0, 0), 100, up=(0, 1, 0))
    render(OUT / "knoll.png", 1900, 1100, 192)


def pair():
    """Both devices together, for the top of the page and link previews."""
    reset()
    m = mats()
    studio()
    a, b = load("tag", m), load("receiver", m)
    assembly("tag", a, (-27, 0, 0), (90, 0, 22), PIVOT["tag"])
    assembly("receiver", b, (27, -8, -11), (90, 0, -26), PIVOT["receiver"])
    camera((0, -40, 8), (0, 0, -0.2), 100)
    render(OUT / "pair.png", 2000, 1500, 224)


def clip():
    """Back of the receiver, with its belt clip."""
    reset()
    m = mats()
    studio()
    stand("receiver", load("receiver", m), 146)
    camera((0, -30, 7), (0, 0, 0), 100)
    render(OUT / "receiver-clip.png", 1200, 1200, 192)


def button():
    """Close view of the button and its raised cell."""
    reset()
    m = mats()
    studio()
    stand("receiver", load("receiver", m), -30)
    camera((-1.5, -15, 3.5), (0.1, 0, -1.2), 100, fstop=4, focus=(0, -1.2, -1.5))
    render(OUT / "receiver-button.png", 1200, 1200, 224)


# What is on the bench at each step, and what floats above it (mm)
STEPS = {
    "receiver": [
        ({"board": 0, "xiao": -24}, 32),
        ({"board": 0, "xiao": 0, "motor": 14}, 32),
        ({"back": 0, "battery": 26}, 38),
        ({"back": 0, "battery": 0, "board": 28, "xiao": 28}, 42),
        ({"back": 0, "battery": 0, "board": 0, "xiao": 0, "button": 18, "motor": 24, "front": 40}, 48),
        ({"back": 0, "battery": 0, "board": 0, "xiao": 0, "button": 0, "motor": 0, "front": 0, "clip": -22, "screws": -46}, 44),
    ],
    "tag": [
        ({"board": 0}, 38),
        ({"backplate": 0, "board": 28}, 46),
        ({"backplate": 0, "board": 0, "cells": 26}, 46),
        ({"backplate": 0, "board": 0, "cells": 0, "cover": 34, "screws": 58}, 54),
    ],
}


def step(device, number):
    reset()
    m = mats()
    studio()
    parts = load(device, m)
    place, far = STEPS[device][number - 1]
    for name, part in parts.items():
        if name in place:
            shift(part, z=place[name])
        else:
            for o in list(part.children):
                bpy.data.objects.remove(o)
    lifts = [v for v in place.values()]
    mid = (max(lifts) + min(lifts)) / 2 + PIVOT[device][2]
    under = min(lifts) < 0 and device == "receiver"
    flip = 180 if under else 0
    assembly(device, parts, (0, 0, 0), (0, flip, 0), (PIVOT[device][0], PIVOT[device][1], mid))
    far *= 0.62
    camera((far * 0.55, -far * 0.72, far * 0.62), (0, 0, 0), 85)
    render(OUT / f"{device}-step-{number}.png", 1200, 900, 128)


SINGLE = {"wall": hero, "pair": pair, "clip": clip, "button": button, "boards": boards, "knoll": knoll}
if SHOT in SINGLE:
    SINGLE[SHOT]()
else:
    device, kind, *rest = SHOT.split("-")
    if kind == "turn":
        sequence(device)
    elif kind == "scroll":
        scroll(device)
    elif kind == "board":
        board(device, rest[0])
    elif kind == "step":
        step(device, int(rest[0]))

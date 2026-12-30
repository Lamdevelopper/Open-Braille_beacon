# Open Braille Beacon CAD Models

Parametric CadQuery models for the wall tag, designed around the real PCB in [`hardware/tag`](../../hardware/tag/README.md), and for the wearable [receiver](#receiver).

**Status: design only.** The digital fit checks pass. Nothing has been printed yet.

## Files

- `dimensions.py`: every shared dimension. Change values here.
- `backplate.py`: wall side. Holds the PCB, the hook and the screw bosses.
- `top_cover.py`: outer shell with the LED window and the magnet mark.
- `assembly.py`: places both parts around the PCB STEP file and fails if anything collides.
- `fit_coupon.py`: small test piece to tune the printer.
- `receiver.py`: receiver front, back, braille button and clip, around the board in [`hardware/receiver`](../../hardware/receiver/README.md), with its own fit check.

## Export

```powershell
pip install cadquery
python cad\cadquery\fit_coupon.py
python cad\cadquery\backplate.py
python cad\cadquery\top_cover.py
python cad\cadquery\assembly.py
python cad\cadquery\receiver.py
```

STL files in `cad/exports/stl/` are already turned the right way up for printing. STEP files are in `cad/exports/step/`.

## Print settings (FDM, 0.4 mm nozzle)

| Setting | Value |
| --- | --- |
| Material | PETG, or ASA where it gets sun or heat. PLA only for fit tests |
| Color | White or light, so the LED shows through the 0.4 mm window |
| Layer height | 0.2 mm |
| Walls | 4 |
| Infill | 30 % or more |
| Supports | None |
| Orientation | As exported: backplate wall side down, cover outer face down |

**Do not use carbon-fiber, metal-filled or other conductive filament.** It blocks the antenna.

Print `fit_coupon.stl` first. Copy the pilot hole that grips an M2 screw without cracking to `PILOT`, and the tightest slot that the tab enters by hand to `FIT`.

## Wall tag

### How it closes

The top edge has a rigid 45 degree hook, 20 mm wide, so there are no thin clips to snap and no metal near the antenna. Two M2x10 countersunk screws hold the lower half.

1. Fix the backplate to the wall with 25 x 60 mm VHB tape on the marked outline, or with two M3 countersunk screws.
2. Lay the PCB on the posts, antenna up.
3. Tilt the cover about 3 degrees, tuck its top edge under the hook, then lower it.
4. Drive both screws gently. They sit deep in the cover and thread 3.3 mm into plastic.

To change the batteries, remove the cover. The backplate stays on the wall.

### Dimensions

- Outside: 35 x 87 x 21.6 mm, corner radius 5.5 mm, 1.5 mm chamfer on the front edge.
- Walls and front: 2 mm. Backplate: 2.5 mm.
- Gap around the PCB: 0.5 mm. Gap between parts: 0.3 mm per side.

The front edge is chamfered instead of rounded, and the tape area is an outline instead of a recess, because both would need supports or print badly.

## Receiver

![Receiver, front and back](../exports/receiver.png)

Case: 30 x 64 x 17.2 mm, 28 mm with the clip. The original concept was 55 x 30 x 15 mm; it grew to fit a common 250 mAh battery and a button that works from any side. Board and assembly steps: [`hardware/receiver`](../../hardware/receiver/README.md).

- **Edges:** rounded all around, and still printed face down without supports. A small arc turns the first 40 degrees within one layer and a large arc (7 mm in front, 4 mm behind) does the rest, so nothing leans out more than 50 degrees. The corners are 8.5 mm. The thinnest wall is 1.28 mm, and the fit check fails below 1.2 mm.
- **Button:** 18 mm with a rounded edge and a full braille cell in relief: domes 0.6 mm high, 2.5 mm apart.
- **Clip:** a separate part, 26 mm wide with a 2.8 mm arm. It prints on its side, so the layers run along the arm and it does not split. A hook on top and two M2 x 16 countersunk screws hold it. The same screws close the case and clamp the board.
- **USB-C:** on the right side, below the power switch, which has a power symbol sunk 0.5 mm into the case.

Print the clip in PETG with 5 walls. Do not print it standing up.

The fit check uses the real board. The battery and the XIAO are simple blocks: measure yours before printing, and change the values at the top of `receiver.py` if they differ.

## Check on the first print

- [ ] The clip bends 3 mm without cracking and springs back.
- [ ] The rounded edges of the receiver look clean in the first three layers. If they droop, slow those layers down or raise the cooling.
- [ ] The braille dots are smooth. Sand them lightly if not.
- [ ] The hook engages and the cover does not rattle.
- [ ] Screws hold after 10 open and close cycles.
- [ ] The magnet triggers the reed switch at the side mark.
- [ ] The LED is visible through the window.
- [ ] The AAA cells clear the cover (0.5 mm by design).

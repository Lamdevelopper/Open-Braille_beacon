# Receiver Board, rev 0.1

KiCad 10 project for the wearable receiver. A Seeed XIAO nRF52840 is soldered flat under the board. The braille button, power switch and motor driver sit on top. The only wires left are the ones that come with the battery and the motor.

**Status: design only.** ERC, DRC and schematic/PCB parity report 0 issues. No board has been built yet.

![Board render](obb-receiver-render.png)

The XIAO brings the USB-C port, the battery charger, the antenna and the USB firmware loader, so this board stays simple and anyone can update it. Pins match the firmware: `D1` is the button and `D2` is the motor.

## Files

- `obb-receiver.kicad_pro`, `.kicad_sch`, `.kicad_pcb`: source of truth. Edit these.
- `obb-receiver.kicad_sym`, `obb-receiver.pretty/`, `3d/`: project symbol, footprint and envelope model of the XIAO.
- `obb-receiver.step`: board with parts, used by the case in [`receiver.py`](../../cad/cadquery/receiver.py).
- `fabrication/`: generated. Gerbers, drill, BOM, positions and assembly drawing.

Board: 25.4 x 37.3 x 1.6 mm plus a 1.25 mm tab for the switch, 2 layers.

## USB-C charging

The XIAO charges the battery at 50 mA by default: about 5 to 6 hours for 250 mAh. **The power switch must be on to charge**, because it disconnects the battery.

## Assembly

1. Solder the small parts, the button and the switch on the front.
2. Load the firmware on the XIAO and test it **before** soldering it down.
3. Lay the XIAO on the back of the board: parts facing out, USB on the side marked `USB SIDE`. Solder two opposite corners, check that it is flat, then solder the rest of the edge pads.
4. From the front, fill the two slots below the button with solder. They reach the battery pads under the XIAO. Heat each one for 2 to 3 seconds.
5. With a meter, check that `B+` and `B-` are not shorted, with the switch in both positions. Find which position is on, and mark it.
6. Solder the motor to `M+` and `M-`. Either way round works.
7. **Check the battery polarity with a meter.** Cut and solder one battery wire at a time, first `B-`, then `B+`. The two wires must never touch. There is no reverse-polarity protection: a reversed battery destroys the charger and can catch fire.
8. Put the battery in the back of the case with thin foam between it and the board. Never press or drill near it.
9. Glue the motor into its ring. It must touch the front wall.
10. Drop the board in, add the button, hook the front on, then fit the clip with two M2 x 16 countersunk screws.

## Check before ordering

- [ ] Print the board 1:1 and lay a real XIAO on it. Positions come from Seeed's published v1.3 board file; the height of the XIAO, 1.0 mm board plus 3.2 mm port, is an assumption.
- [ ] Confirm stock for the parts in `fabrication/bom.csv`.
- [ ] Order 1.6 mm, 2 layers. Any finish works.

## Check on the first board

- [ ] The battery slots make contact: the XIAO runs on battery alone.
- [ ] Charging works, and the battery stays cool. Do not leave the first charge unattended.
- [ ] Bluetooth range with the button and battery in place. The antenna end of the XIAO has no copper around it, but the button sits close.
- [ ] The button clicks when pressed from any side.
- [ ] Vibration is clear through clothing, and the clip holds on a belt, a pocket and a bag strap.

## Sources

- [Seeed OPL KiCad library](https://github.com/Seeed-Studio/OPL_Kicad_Library): official XIAO nRF52840 v1.3 board, used to measure pads and antenna.
- [C&K PCM switch](https://www.ckswitches.com/media/1424/pcm.pdf) and KiCad's own footprints for the other parts.

Hardware license: CERN-OHL-S-2.0.

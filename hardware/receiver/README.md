# Receiver Wiring, prototype

The receiver uses a Seeed XIAO nRF52840 and a small piece of perfboard. It has no custom PCB in v1. The case is [`receiver.py`](../../cad/cadquery/receiver.py), and the firmware is in [`firmware`](../../firmware/README.md).

**Status: design only.** Not assembled yet.

## USB-C charging

The XIAO already has the USB-C port and the battery charger, so no extra circuit is needed. It charges at 50 mA by default: about 5 to 6 hours for the 250 mAh battery.

**The power switch must be on to charge**, because it disconnects the battery.

## Connections

| From | To |
| --- | --- |
| Battery + | Slide switch, then XIAO `BAT+` pad |
| Battery - | XIAO `BAT-` pad |
| XIAO `D1` | Tactile button, other side to `GND` |
| XIAO `D2` | 100 ohm resistor, then AO3400 gate |
| AO3400 gate | 100 k resistor to `GND` |
| AO3400 source | `GND` |
| AO3400 drain | Motor - |
| XIAO `3V3` | Motor + |
| Schottky diode | Across the motor, band to `3V3` |

Connect the motor to `3V3`, not to the battery: a full battery gives 4.2 V and the motor is rated for 3.3 V at most.

## Assembly

1. Check the battery polarity with a meter. Connectors are not standardized.
2. Solder the wires to the XIAO and test it on the bench before closing the case.
3. Put the XIAO on its rails and the battery beside it, with thin foam on top. Never press or drill near the battery.
4. Screw the perfboard, 27 x 11 mm, to the two posts with M2 x 5 screws. The button must sit on the center line, 13.4 mm from each end.
5. Glue the switch into its cradle and the motor into its ring. The motor must touch the front wall.
6. Cover the switch pins with insulating tape. They sit above the battery.
7. Drop the braille button into the front, hook the front onto the back, then add the clip with two M2 x 12 countersunk screws.

## Check before use

- [ ] Every wire clears the button, and the button clicks from any side.
- [ ] The battery stays cool during a full charge. Do not leave the first charge unattended.
- [ ] Vibration is clear through clothing.
- [ ] The clip holds on a belt, a pocket and a bag strap.

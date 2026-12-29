# Wall Beacon Tag PCB, rev 0.2

KiCad 10 project for the wall tag: two AAA cells, one Raytac MDBT42Q (nRF52832) module, a reed switch and a status LED.

**Status: design only.** ERC, DRC and schematic/PCB parity report 0 issues. No board has been built or measured yet.

![Board render](obb-tag-render.png)

## Files

- `obb-tag.kicad_pro`, `.kicad_sch`, `.kicad_pcb`: source of truth. Edit these.
- `obb-tag.pretty/`, `3d/`: project footprint and envelope model for the module.
- `obb-tag.step`: board with parts, for the enclosure. Origin is the bottom-left corner of the board.
- `fabrication/`: generated. Gerbers, drill, BOM, positions and assembly drawing. Regenerate after any change.

## Dimensions for the enclosure (mm)

| Item | Value |
| --- | --- |
| Board | 30 x 82 x 1.6, corner radius 3 |
| M2 holes (from bottom-left corner) | (2.6, 2.6) and (27.4, 2.6) |
| Tallest part | AAA cells in their holder, 13 above the board (distributor value) |
| Antenna | top edge, centered. Top 3.8 mm has no copper on either side |
| Reed switch | left edge, center 70.5 above the bottom edge |
| LED center | (17.3, 63.1) |

The matching case is in [`cad/cadquery`](../../cad/cadquery/README.md): 35 x 87 x 21.6 mm. Keep screws, magnets and metal away from the top edge.

## Batteries

Use **alkaline or NiMH** AAA cells. Do not use fresh 1.5 V lithium AAA cells: two of them reach 3.6 V, the limit of the chip.

Rev 0.1 used one CR2032. AAA cells hold about five times more energy, are sold everywhere and are not a swallowing hazard. At one signal every 2 s, the estimated draw is about 9 uA, so the cells should last for years. This is an estimate from [Nordic's figures](https://devzone.nordicsemi.com/nordic/nordic-blog/b/blog/posts/nrf52-online-power-profiler), not a measurement.

## Circuit decisions

- **Reverse-polarity MOSFET (Q1):** protects the module if both cells go in backwards.
- **DC/DC parts (L1, L2, C3):** values from the Raytac reference circuit. They lower the radio current drawn from the batteries. Firmware must enable DC/DC; without that the module runs in LDO mode.
- **No 32.768 kHz crystal:** firmware must select the internal RC oscillator. Raytac's factory test firmware expects the crystal, so it will not run properly here.
- **Reed switch:** Coto CT05-1535-G1 replaces the MRPR-3, which is 19.7 mm long and does not fit.
- **Red LED:** its low forward voltage still works as the batteries drain.

| Signal | nRF52832 pin | Notes |
| --- | --- | --- |
| REED | P0.31 | active low, external 100 k pull-up |
| LED | P0.02 | active high, 1 k series |
| nRESET | P0.21 | on J1 |

J1 (top to bottom): SWDIO, SWDCLK, RESET, 3V, GND. Solder wires or a 2.54 mm header, or use pogo pins.

> **Remove the batteries before powering the board from a programmer.** Q1 conducts in both directions and would charge them.

## Check before ordering

- [ ] Compare the BT1 footprint and polarity with a real Keystone 2468. The footprint is KiCad's; the manufacturer drawing was not checked.
- [ ] Confirm stock for every MPN in `fabrication/bom.csv`, especially SW1, BT1 and L1.
- [ ] Print the board outline 1:1 and place the real parts on it.
- [ ] Order 1.6 mm, 2 layers. Any finish works.
- [ ] Trim the BT1 pins to 1.5 mm after soldering, or they will touch the case.

## Check on the first board

- [ ] Correct and reversed batteries: VDD must be about 3 V, then about 0 V.
- [ ] VDD dip during advertising, sleep current and average current.
- [ ] BLE range on a wall, with the batteries and enclosure fitted.
- [ ] Reed activation through the side wall with the chosen magnet.

## Sources

- [Raytac MDBT42Q datasheet](https://www.raytac.com/upload/download_files/38a8a4a0aff945d8484507d60058109b.pdf): pins, land pattern, antenna area, reference circuit.
- [AO3401A datasheet](https://aosmd.com/sites/default/files/res/data_sheets/AO3401A.pdf): pinout.
- [Coto CT05 datasheet](https://media.digikey.com/pdf/Data%20Sheets/Coto%20Technology%20PDFS/CT05.pdf): dimensions.
- [Keystone 2468 at DigiKey](https://www.digikey.com.mx/en/products/detail/keystone-electronics/2468/303817): height.

Hardware license: CERN-OHL-S-2.0.

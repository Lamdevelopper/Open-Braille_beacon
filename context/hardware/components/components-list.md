## Components List


### TAG
- PETG/PLA 3D printed enclosure (top cover + backplate + assembly)
- **BLE module:** Raytac MDBT42Q-512KV2 / MDBT42Q-P512KV2 (nRF52832) — 1x
- **Batteries:** AAA alkaline or NiMH — 2x
- **Battery holder:** Keystone 2468, 2x AAA, PCB mount — 1x
- **Reverse-polarity MOSFET:** AO3401A SOT-23 — 1x
- **DC/DC parts:** 10 uH and 15 nH inductors, 1 uF capacitor, 0603 — 1x each
- **Magnetic reed switch:** Coto CT05-1535-G1 SMD, SPST-NO — 1x
- **Debug/status LED:** Low-current SMD LED, 0603, red — 1x
- **Decoupling capacitor:** 100 nF ceramic, X7R/X5R, 0603/0805 — 1x
- **Bulk capacitor:** 10–47 uF ceramic/tantalum, 0603/0805/1206 — 1x
- **SWD programming holes:** 5 holes, 2.54 mm pitch (SWDIO, SWDCLK, RESET, 3V, GND) — 1x
- **3M VHB adhesive pad:** Double-sided foam tape, thin variant (~0.8–1.2 mm) — 1x
- **M2 x 10 mm countersunk screws:** For enclosure closure (2x)

Exact part numbers: `hardware/tag/fabrication/bom.csv`.


### RECEIVER
- 3D printed haptic receiver clip
- **Dev board:** Seeed Studio XIAO nRF52840 BLE — 1x
- **LiPo battery:** 502030, 3.7 V 250 mAh, protected — 1x
- **LiPo charger IC:** MCP73831/MCP73832 (deferred — XIAO handles charging in prototype)
- **Coin vibration motor:** Vybronics VC1030B028F or generic 10 mm × 3 mm 3 V motor — 1x
- **N-channel MOSFET:** AO3400 SOT-23 (low-side switch for vibration motor) — 1x
- **Flyback / protection diode:** 1N5819 Schottky or SMD SS14 equivalent — 1x
- **Power slide switch:** Mini SPDT slide switch (SS-12D00 type) — 1x
- **Main tactile button:** 6 × 6 × 5 mm tactile switch, under the printed braille button — 1x
- **M2 screws:** For enclosure closure (2x)

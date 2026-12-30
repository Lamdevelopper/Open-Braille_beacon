# Open Braille Beacon

Open Braille Beacon helps blind and low-vision people find the Braille and tactile signs that a building already has. A small tag sits next to each sign. A receiver clipped to the user's clothes vibrates faster as they get closer to the tag they chose. It works offline, without a phone or an account.

![Yellow tactile paving on a dark floor: guide bars that lead to a strip of warning dots](image.png)

**Status: prototype design.** The boards, cases and firmware are designed and checked in software. Nothing has been built or tested on real hardware yet. See the [project checklist](context/general/project-plan-checklist.md).

## The problem

Museums, schools, hospitals and libraries often have Braille signs but no tactile paving that leads to them, so the signs are hard to find. Indoor navigation systems exist, but they are usually more complex and expensive to install.

## How it works

| | Wall tag | Receiver |
| --- | --- | --- |
| Where it goes | On the wall, beside the sign | On clothing, with a clip |
| What it does | Sends its number and type over Bluetooth Low Energy | Finds tags and guides by vibration |
| Controls | None. A magnet opens setup | One button with raised Braille dots |
| Power | Two AAA cells | Rechargeable battery, USB-C |

1. Press the button. The receiver looks for tags for 7 seconds.
2. It vibrates the pattern of the closest one: exit, elevator, stairs and so on. Press again to feel the next one.
3. Hold the button for a second to choose it.
4. Walk. The pulses get faster as the signal gets stronger, and a distinct pattern means you have arrived.
5. Hold the button again to cancel.

Many tags must not create many alerts. While guiding, the receiver follows one tag and ignores the rest.

## Safety

This is an aid for finding things, not certified indoor navigation. It does not replace a white cane, a guide dog, orientation and mobility training, tactile signs or the user's own judgment.

Bluetooth signal strength only gives a rough idea of how close a tag is. It cannot give an exact distance or a direction, and it does not detect obstacles.

## Build one

| Guide | What it covers |
| --- | --- |
| [Breadboard prototype](hardware/prototipo-protoboard.md) (Spanish) | Start here: test the idea with two XIAO boards |
| [Shopping list](hardware/lista-de-compras.md) (Spanish) | Parts, prices in Mexico and how to spend less |
| [Wall tag board](hardware/tag/README.md) | Circuit, dimensions and checks before ordering |
| [Receiver board](hardware/receiver/README.md) | Assembly steps and battery safety |
| [3D-printed cases](cad/cadquery/README.md) | Print settings and models |
| [Firmware](firmware/README.md) | Installing, using and updating both devices |
| [Radio protocol](protocol/protocol-v0.1.md) | What the tags send |

Contributions are welcome. Read the [repository guidelines](AGENTS.md) first.

## License

- **Firmware and software:** [GNU GPL v3.0](LICENSE). You may use, change and sell it. If you distribute a modified version, share its source under the same license.
- **Hardware, including boards, cases and schematics:** [CERN-OHL-S v2](License-harware). You may make, change and sell devices. If you distribute a modified design, share its files under the same license.

Keep the attribution to this repository in both cases.

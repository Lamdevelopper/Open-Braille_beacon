# Open Braille Beacon Protocol v0.1

This protocol is a compact BLE advertising format for silent wall beacon tags.
It is intentionally approximate and offline-first.

## Goals

- Identify Open Braille Beacon tags.
- Let a receiver filter tags by project/protocol.
- Carry enough metadata to select a destination.
- Support rough proximity states using smoothed RSSI.
- Avoid claims of exact distance or safety-critical navigation.

## Conceptual Fields

- `project_id`
- `protocol_version`
- `tag_id`
- `room_id_hash`
- `type`
- `zone`
- `pair_id`
- `pair_role`
- `battery_level`

## Byte Layout

A tag sends legacy advertisements with two fields: flags (3 bytes) and one Service Data 128-bit field. Together they use all 31 bytes. The UUID is `f33d5e3a-eeb9-4cb9-bb1c-de5a5b42899e`; it is random, so it needs no registration. All numbers are little endian. The reference code is `firmware/common/obb_protocol.h`.

| Byte | Field | Meaning |
| --- | --- | --- |
| 0 | `protocol_version`, flags | High 4 bits: version, now 1. Bit 0: low battery. Bit 1: setup mode. Bit 2: fast mode |
| 1 | `type` | 1 to 10, in the order of the Tag Types list |
| 2-3 | `tag_id` | Number of the tag in the building |
| 4-5 | `room_id_hash` | Building or site number |
| 6 | `zone` | Floor or zone |
| 7 | `pair_id`, `pair_role` | High 6 bits: pair, 0 = none. Low 2 bits: role |
| 8 | `battery_level` | Battery voltage in steps of 20 mV |
| 9 | RSSI at 1 m | Signed dBm, measured on site. 0 = not measured |

Receivers must ignore versions and types they do not know.

## Timing

- **At rest:** one advertisement every 2 s. This decides the battery life.
- **While guiding:** four per second. A receiver in guide mode sends scan requests to the selected tag only. Its address starts with `CB:0B:B0`, and a tag that sees that address stays fast for 10 s after the last request.

The address prefix saves power. It is not a security feature.

## Setup Mode

A magnet held for 3 s makes the tag connectable for 5 minutes under the name `OBB Tag`. The last four digits of the first UUID group change per characteristic.

| UUID group | Purpose | Layout |
| --- | --- | --- |
| `f33d5e3b` | Setup service | |
| `f33d5e3c` | Settings, read and write | type, tag_id (2), site (2), zone, pair, idle interval in ms (2), RSSI at 1 m |
| `f33d5e3d` | PIN, write | action (0 = unlock, 1 = change), PIN (4). PIN 0 = no PIN |
| `f33d5e3e` | Information, read | version (3), PIN set, battery in mV (2) |

Firmware updates use the standard MCUmgr SMP service.

## Tag Types

- `BRAILLE_SIGN`
- `EXIT`
- `DOOR`
- `STAIRS`
- `ELEVATOR`
- `INFO_POINT`
- `DOOR_LEFT`
- `DOOR_RIGHT`
- `STAIRS_LEFT`
- `STAIRS_RIGHT`

## Paired Tags

Paired tags can mark a doorway, stair opening, or portal.

Example:

```txt
PAIR_ID = STAIRS_A
PAIR_ROLE = LEFT
```

The receiver may compare relative signal strength between paired tags, but must not promise exact alignment, width, or safety guarantees.

## Receiver Behavior

1. Scan BLE advertisements.
2. Filter for Open Braille Beacon project/protocol.
3. Group detected tags by room/building context if available.
4. Let the user select one destination.
5. Ignore non-selected tags during guide mode.
6. Smooth RSSI over time.
7. Convert RSSI to approximate states: `FAR`, `MEDIUM`, `NEAR`, `ARRIVED`.
8. Drive haptic feedback from the selected tag state.
9. Allow fast cancel.

## RSSI Smoothing

```txt
weight = dt / (dt + 1 s)
rssi_smoothed = previous + weight * (current - previous)
```

`dt` is the time since the previous packet, so the result feels the same at both advertising speeds.

RSSI thresholds must be tuned in physical tests. Start with conservative defaults and expose them as firmware constants.

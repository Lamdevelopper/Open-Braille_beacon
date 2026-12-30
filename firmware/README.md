# Open Braille Beacon Firmware

Zephyr 4.4.3 applications for the wall tag and the receiver. Protocol: [`protocol-v0.1.md`](../protocol/protocol-v0.1.md).

**Status:** both images build. They were run together in the Renode simulator, not on real hardware yet. See [What was tested](#what-was-tested).

## Put a device to work

Ready-made files are in [`site/firmware`](../site/firmware). The page `site/setup.html` guides people through all of this in English and Spanish.

### Receiver, or tag made with a XIAO: USB cable only

1. Connect the XIAO nRF52840 to a computer with a USB-C **data** cable.
2. New board: press its reset button twice. Receiver already in use: hold the button for 10 seconds, until it vibrates 4 times.
3. Copy `obb-receiver-<version>.uf2` or `obb-tag-xiao-<version>.uf2` to the USB drive that appears. It restarts by itself.

A XIAO tag takes the reed switch, or a button, between `D1` and `GND`. It is set up over Bluetooth like any other tag, but it updates only over USB and has no automatic return to the old version. Wiring for both boards: [breadboard prototype](../hardware/prototipo-protoboard.md) (Spanish).

### Tag with its own board, first load: programming cable

A new module has no bootloader. This step is needed once per tag. Any CMSIS-DAP or J-Link programmer works. A Raspberry Pi Pico is a cheap one:

1. Hold BOOTSEL while connecting the Pico, then copy [`debugprobe_on_pico.uf2`](https://github.com/raspberrypi/debugprobe/releases/latest) to it.
2. **Take the batteries out of the tag.** Wire the Pico to the holes next to the module:

   | Pico | Tag |
   | --- | --- |
   | GP2 | CLK |
   | GP3 | DIO |
   | 3V3 (OUT) | 3V |
   | GND | GND |

3. Load the bootloader and the application together:

   ```powershell
   pip install pyocd
   pyocd flash --target nrf52832 --erase chip obb-tag-0.1.0-full.hex
   ```

4. Remove the cable and insert the batteries. The light blinks twice.

### Tag, settings and later updates: phone or computer, no cable

1. Hold a magnet on the side mark for 3 seconds. The light blinks 5 times.
2. Open `setup.html` in Chrome or Edge, connect, choose what the tag marks and save.
3. Press **Install version** to update. The page must be served over HTTPS or from `localhost`.

Nordic's *nRF Connect Device Manager* app can also install `obb-tag-<version>-update.bin`, if the tag has no PIN.

## How updates stay safe

- The bootloader, MCUboot, only starts images with a valid signature.
- A new version runs on trial. If it does not work for 15 seconds, the next restart brings the old one back.
- A PIN, set from the web page, protects settings and updates. After 5 wrong attempts the tag leaves setup mode.

> **Use your own key for a real installation.** The published files are signed with MCUboot's example key, which is public. Without a PIN, anyone with a magnet can change a tag, and changing what a tag says it marks could mislead someone.

```powershell
python bootloader\mcuboot\scripts\imgtool.py keygen -k my-key.pem -t ecdsa-p256
west build -b obb_tag Open-Braille_beacon\firmware\tag --sysbuild -- -DSB_CONFIG_BOOT_SIGNATURE_KEY_FILE='\"C:/path/my-key.pem\"'
```

Keep the key out of the repository and make a backup. Tags built with it accept only updates signed with it, except through the programming cable.

## Using the receiver

| Action | Result |
| --- | --- |
| Short press | Search the room for 7 seconds. Then feel the closest destination |
| Short press again | Next destination |
| Hold 1 second | Guide me there. While guiding: cancel |
| Hold 10 seconds | USB drive for updates |

| Vibration | Meaning |
| --- | --- |
| `.` `..` `...` | Braille sign, information point, door |
| `-` `--` `---` | Exit, elevator, stairs |
| Beats, slow to fast | Far, medium, near |
| `... ... ...` | Arrived |
| `--` every 5 seconds | Signal lost. Do not trust the last direction |
| `- - -` | Nothing found |
| `- . -` | Battery low, charge soon |

`.` is short and `-` is long. Left and right doors or stairs add one or two short pulses at the end. The receiver turns itself off after 10 minutes without use; the button wakes it up.

## Build

```powershell
pip install west
west init -m https://github.com/Lamdevelopper/Open-Braille_beacon --mf firmware/west.yml obb
cd obb
west update
west packages pip --install
west sdk install -t arm-zephyr-eabi
west build -b obb_tag -d build\tag Open-Braille_beacon\firmware\tag --sysbuild
west build -b xiao_ble -d build\tag-xiao Open-Braille_beacon\firmware\tag
west build -b xiao_ble -d build\receiver Open-Braille_beacon\firmware\receiver
python Open-Braille_beacon\firmware\package.py build\tag build\tag-xiao build\receiver
```

To try either one without its hardware, build it for `nrf52840dk/nrf52840`. Button 1 is the magnet or the button, and LED 2 is the motor.

Proximity thresholds are at the top of `receiver/src/guide.h`. Tune them in a real corridor.

## What was tested

In simulation, with the real bootloader and both applications exchanging radio packets:

- [x] Search, selection, guidance from far to arrived, and signal loss.
- [x] The tag speeds up when selected and slows down 10 seconds later.
- [x] A 1 second magnet is ignored; a longer one opens setup mode, which closes by itself.
- [x] A valid update installs and stays. One signed with another key is refused. One that never confirms is rolled back.
- [x] The 10 second press requests the USB bootloader.
- [x] The published XIAO tag and XIAO receiver files, working together.
- [x] The web page against a fake tag: `node --test "tests/web/*.test.mjs"`.

Not tested yet:

- [ ] Anything on real hardware, including range, thresholds and vibration strength.
- [ ] A real Bluetooth connection between the web page and a tag.
- [ ] The address filter that limits guidance to one tag. The simulator does not have it, so it was bypassed there.
- [ ] The low-power magnet detection of the tag board. The simulator does not have that mode, so it was tested with the normal one.
- [ ] Current draw and battery measurement on both devices, including a XIAO tag on two AAA cells.

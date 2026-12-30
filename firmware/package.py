"""
Collects the build results into the files people download.

Run after building the three images:
    python firmware/package.py <tag build dir> <XIAO tag build dir> <receiver build dir>
"""

import json
import re
import shutil
import sys
from pathlib import Path

from intelhex import IntelHex

FIRMWARE = Path(__file__).resolve().parent
OUT = FIRMWARE.parent / "site" / "firmware"


def version(app):
    text = (FIRMWARE / app / "VERSION").read_text()
    return ".".join(re.search(rf"^{key} = (\d+)", text, re.M)[1] for key in ("VERSION_MAJOR", "VERSION_MINOR", "PATCHLEVEL"))


def main(tag_build, xiao_tag_build, receiver_build):
    tag, receiver = version("tag"), version("receiver")
    names = {
        "version": tag,
        "tagUpdate": f"obb-tag-{tag}-update.bin",
        "tagFull": f"obb-tag-{tag}-full.hex",
        "tagXiao": f"obb-tag-xiao-{tag}.uf2",
        "receiverVersion": receiver,
        "receiver": f"obb-receiver-{receiver}.uf2",
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("obb-*"):
        old.unlink()

    # Bootloader and application in one file for the first load
    full = IntelHex(str(tag_build / "mcuboot" / "zephyr" / "zephyr.hex"))
    full.merge(IntelHex(str(tag_build / "tag" / "zephyr" / "zephyr.signed.hex")), overlap="error")
    full.write_hex_file(str(OUT / names["tagFull"]))

    shutil.copyfile(tag_build / "tag" / "zephyr" / "zephyr.signed.bin", OUT / names["tagUpdate"])
    shutil.copyfile(xiao_tag_build / "zephyr" / "zephyr.uf2", OUT / names["tagXiao"])
    shutil.copyfile(receiver_build / "zephyr" / "zephyr.uf2", OUT / names["receiver"])
    (OUT / "latest.json").write_text(json.dumps(names, indent=2) + "\n")
    for path in sorted(OUT.iterdir()):
        print(f"{path.stat().st_size:>8} {path.name}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(*map(Path, sys.argv[1:]))

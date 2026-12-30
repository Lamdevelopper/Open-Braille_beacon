// SPDX-License-Identifier: GPL-3.0-or-later
// Run: node --test "tests/web/*.test.mjs"
// A fake tag answers like the firmware, including split and indefinite-length replies.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import * as obb from "../../site/obb-device.js";

class FakeCharacteristic extends EventTarget {
  constructor(handlers) {
    super();
    Object.assign(this, handlers);
  }
  async startNotifications() {}
  notify(bytes) {
    this.value = new DataView(Uint8Array.from(bytes).buffer);
    this.dispatchEvent(new Event("characteristicvaluechanged"));
  }
}

function fakeTag({ pin = 0, loseAt = -1, xiao = false } = {}) {
  const tag = { flash: [], tested: null, restarted: false, config: [2, 0x34, 0x12, 7, 0, 3, 0, 0xd0, 0x07, 0xc4], unlocked: false, frames: 0 };
  const allowed = () => pin === 0 || tag.unlocked;
  const view = (a) => new DataView(Uint8Array.from(a).buffer);
  const smp = new FakeCharacteristic({
    async writeValueWithoutResponse(frame) {
      assert.ok(frame.length <= 244, `frame of ${frame.length} bytes does not fit the MTU`);
      const [op, , hi, lo, , group, seq, id] = frame;
      assert.equal(hi * 256 + lo, frame.length - 8);
      const body = obb.cborDecode(frame.subarray(8));
      let answer;
      if (group === 1 && id === 1) {
        tag.frames++;
        if (!allowed()) answer = { rc: 11 };
        else {
          if (body.off === 0) {
            tag.flash = [];
            tag.len = body.len;
            tag.sha = body.sha;
          }
          if (tag.frames !== loseAt && body.off === tag.flash.length) tag.flash.push(...body.data);
          answer = { rc: 0, off: tag.flash.length };
        }
      } else if (group === 1 && id === 0 && op === 0) {
        answer = "images";
      } else if (group === 1 && id === 0) {
        tag.tested = body;
        answer = {};
      } else if (group === 0 && id === 5) {
        tag.restarted = true;
        answer = {};
      }
      let data;
      if (answer === "images") {
        // {_ "images": [_ {_ "slot": 1, "hash": h'aabb', "bootable": true}]}
        data = [0xbf, 0x66, ...Buffer.from("images"), 0x9f, 0xbf, 0x64, ...Buffer.from("slot"), 1, 0x64, ...Buffer.from("hash"), 0x42, 0xaa, 0xbb, 0x68, ...Buffer.from("bootable"), 0xf5, 0xff, 0xff, 0xff];
      } else data = [...obb.cborEncode(answer)];
      const reply = [op + 1, 0, data.length >> 8, data.length & 255, 0, group, seq, id, ...data];
      setTimeout(() => {
        smp.notify(reply.slice(0, 5)); // split across two notifications
        smp.notify(reply.slice(5));
      });
    },
  });
  const chars = {
    [obb.CONFIG_CHAR]: new FakeCharacteristic({
      readValue: async () => view(tag.config),
      writeValueWithResponse: async (v) => {
        if (!allowed()) throw new Error("GATT: not authorized");
        tag.config = [...v];
      },
    }),
    [obb.PIN_CHAR]: new FakeCharacteristic({
      writeValueWithResponse: async (v) => {
        const value = new DataView(v.buffer).getUint32(1, true);
        if (v[0] === 0) {
          if (value !== pin) throw new Error("GATT: not authorized");
          tag.unlocked = true;
        } else pin = value;
      },
    }),
    [obb.INFO_CHAR]: new FakeCharacteristic({ readValue: async () => view([0, 1, 0, pin ? 1 : 0, 0xb8, 0x0b]) }),
    [obb.SMP_CHAR]: smp,
  };
  tag.device = {
    gatt: {
      connect: async () => ({
        getPrimaryService: async (service) => {
          if (xiao && service === obb.SMP_SERVICE) throw new DOMException("No Services found", "NotFoundError");
          return { getCharacteristic: async (id) => chars[id] };
        },
      }),
      disconnect() {},
    },
  };
  return tag;
}

const image = (size) => {
  const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 7) & 255);
  bytes.set([0x3d, 0xb8, 0xf3, 0x96]);
  return bytes;
};

test("reads and writes the settings in the firmware layout", async () => {
  const fake = fakeTag();
  const tag = new obb.ObbTag(fake.device);
  await tag.connect();
  const config = await tag.readConfig();
  assert.deepEqual(config, { type: 2, tagId: 0x1234, site: 7, zone: 3, pair: 0, intervalMs: 2000, rssi1m: -60 });
  assert.deepEqual(await tag.readInfo(), { version: "0.1.0", pinSet: false, batteryMv: 3000 });
  await tag.writeConfig({ ...config, type: 5 });
  assert.deepEqual(fake.config, [5, 0x34, 0x12, 7, 0, 3, 0, 0xd0, 0x07, 0xc4]);
});

test("uploads a whole image, tests it and restarts", async () => {
  const fake = fakeTag({ loseAt: 4 });
  const tag = new obb.ObbTag(fake.device);
  await tag.connect();
  const file = image(5000);
  const seen = [];
  await tag.update(file, (p) => seen.push(p));
  assert.deepEqual(Uint8Array.from(fake.flash), file);
  assert.equal(fake.len, 5000);
  assert.equal(Buffer.from(fake.sha).toString("hex"), createHash("sha256").update(file).digest("hex"));
  assert.deepEqual(fake.tested, { hash: Uint8Array.of(0xaa, 0xbb), confirm: false });
  assert.ok(fake.restarted);
  assert.equal(seen.at(-1), 1);
});

test("a PIN protects settings and updates", async () => {
  const fake = fakeTag({ pin: 4321 });
  const tag = new obb.ObbTag(fake.device);
  await tag.connect();
  await assert.rejects(tag.update(image(300)), /refused/);
  await assert.rejects(tag.writeConfig(await tag.readConfig()));
  await assert.rejects(tag.unlock(1));
  await tag.unlock(4321);
  await tag.update(image(300));
  assert.equal(fake.flash.length, 300);
});

test("a XIAO tag can be set up but updates over USB", async () => {
  const fake = fakeTag({ xiao: true });
  const tag = new obb.ObbTag(fake.device);
  await tag.connect();
  assert.equal(tag.canUpdate, false);
  await tag.writeConfig({ ...(await tag.readConfig()), type: 3 });
  assert.equal(fake.config[0], 3);
  const normal = new obb.ObbTag(fakeTag().device);
  await normal.connect();
  assert.equal(normal.canUpdate, true);
});

test("refuses files that are not tag updates", async () => {
  const tag = new obb.ObbTag(fakeTag().device);
  await tag.connect();
  await assert.rejects(tag.update(new Uint8Array(500)), /not a tag update/);
});

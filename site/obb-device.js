// SPDX-License-Identifier: GPL-3.0-or-later
// Talks to a wall tag in setup mode over Web Bluetooth.
// Layouts: protocol/protocol-v0.1.md. Updates use the MCUmgr SMP protocol.

const uuid = (id) => `f33d${id}-eeb9-4cb9-bb1c-de5a5b42899e`;
export const SETUP_SERVICE = uuid("5e3b");
export const CONFIG_CHAR = uuid("5e3c");
export const PIN_CHAR = uuid("5e3d");
export const INFO_CHAR = uuid("5e3e");
export const SMP_SERVICE = "8d53dc1d-1db7-4cd3-868b-8a527460aa84";
export const SMP_CHAR = "da2e7828-fbce-4e01-ae9e-261174997c48";

export const TYPES = [
  [1, "Braille sign", "Letrero braille"],
  [2, "Exit", "Salida"],
  [3, "Door", "Puerta"],
  [4, "Stairs", "Escaleras"],
  [5, "Elevator", "Elevador"],
  [6, "Information point", "Punto de información"],
  [7, "Door, left side", "Puerta, lado izquierdo"],
  [8, "Door, right side", "Puerta, lado derecho"],
  [9, "Stairs, left side", "Escaleras, lado izquierdo"],
  [10, "Stairs, right side", "Escaleras, lado derecho"],
];

/* ---- Tag settings: 10 bytes, little endian ---- */

export function encodeConfig(c) {
  const v = new DataView(new ArrayBuffer(10));
  v.setUint8(0, c.type);
  v.setUint16(1, c.tagId, true);
  v.setUint16(3, c.site, true);
  v.setUint8(5, c.zone);
  v.setUint8(6, c.pair);
  v.setUint16(7, c.intervalMs, true);
  v.setInt8(9, c.rssi1m);
  return new Uint8Array(v.buffer);
}

export function decodeConfig(v) {
  return {
    type: v.getUint8(0),
    tagId: v.getUint16(1, true),
    site: v.getUint16(3, true),
    zone: v.getUint8(5),
    pair: v.getUint8(6),
    intervalMs: v.getUint16(7, true),
    rssi1m: v.getInt8(9),
  };
}

/* ---- CBOR: only what SMP needs ---- */

function cborHead(major, n) {
  if (n < 24) return [(major << 5) | n];
  if (n < 0x100) return [(major << 5) | 24, n];
  if (n < 0x10000) return [(major << 5) | 25, n >> 8, n & 255];
  return [(major << 5) | 26, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}

export function cborEncode(value) {
  const out = [];
  const put = (x) => {
    if (typeof x === "boolean") out.push(x ? 0xf5 : 0xf4);
    else if (typeof x === "number") out.push(...cborHead(0, x));
    else if (typeof x === "string") {
      const b = new TextEncoder().encode(x);
      out.push(...cborHead(3, b.length), ...b);
    } else if (x instanceof Uint8Array) out.push(...cborHead(2, x.length), ...x);
    else {
      const entries = Object.entries(x);
      out.push(...cborHead(5, entries.length));
      for (const [k, v] of entries) {
        put(k);
        put(v);
      }
    }
  };
  put(value);
  return new Uint8Array(out);
}

export function cborDecode(bytes) {
  let i = 0;
  const END = Symbol("end");
  const take = (n) => {
    if (i + n > bytes.length) throw new Error("Incomplete reply");
    i += n;
    return bytes.subarray(i - n, i);
  };
  const read = () => {
    const [head] = take(1);
    const major = head >> 5;
    const info = head & 31;
    if (head === 0xff) return END;
    let n = info;
    if (major !== 7 || info < 20) {
      if (info >= 24 && info <= 27) {
        n = 0;
        for (const b of take(1 << (info - 24))) n = n * 256 + b;
      } else if (info === 31) n = Infinity;
      else if (info > 27) throw new Error("Bad reply");
    }
    switch (major) {
      case 0:
        return n;
      case 1:
        return -1 - n;
      case 2:
        return take(n).slice();
      case 3:
        return new TextDecoder().decode(take(n));
      case 4: {
        const list = [];
        while (list.length < n) {
          const x = read();
          if (x === END) break;
          list.push(x);
        }
        return list;
      }
      case 5: {
        const map = {};
        for (let k = 0; k < n; k++) {
          const key = read();
          if (key === END) break;
          map[key] = read();
        }
        return map;
      }
      case 7:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        throw new Error("Bad reply");
      default:
        throw new Error("Bad reply");
    }
  };
  return read();
}

/* ---- SMP ---- */

const READ = 0;
const WRITE = 2;
const GROUP_OS = 0;
const GROUP_IMAGE = 1;
const FRAME_MAX = 240; // one packet at the 247 byte MTU the tag offers

export function smpFrame(op, group, id, seq, body) {
  const data = cborEncode(body);
  const head = [op, 0, data.length >> 8, data.length & 255, group >> 8, group & 255, seq, id];
  const frame = new Uint8Array(8 + data.length);
  frame.set(head);
  frame.set(data, 8);
  return frame;
}

export class ObbTag {
  constructor(device) {
    this.device = device;
    this.seq = 0;
    this.buffer = new Uint8Array(0);
    this.pending = null;
  }

  static async choose(bluetooth = navigator.bluetooth) {
    return new ObbTag(
      await bluetooth.requestDevice({
        filters: [{ namePrefix: "OBB Tag" }],
        optionalServices: [SETUP_SERVICE, SMP_SERVICE],
      }),
    );
  }

  async connect() {
    const gatt = await this.device.gatt.connect();
    const setup = await gatt.getPrimaryService(SETUP_SERVICE);
    this.config = await setup.getCharacteristic(CONFIG_CHAR);
    this.pin = await setup.getCharacteristic(PIN_CHAR);
    this.info = await setup.getCharacteristic(INFO_CHAR);
    // Tags made with a XIAO have no Bluetooth updates: they use USB instead
    const smp = await gatt.getPrimaryService(SMP_SERVICE).catch((error) => {
      if (error.name === "NotFoundError") return null;
      throw error;
    });
    this.smp = smp && (await smp.getCharacteristic(SMP_CHAR));
    if (!this.smp) return;
    this.smp.addEventListener("characteristicvaluechanged", (e) => this.#receive(e.target.value));
    await this.smp.startNotifications();
  }

  get canUpdate() {
    return Boolean(this.smp);
  }

  disconnect() {
    this.device.gatt.disconnect();
  }

  async readInfo() {
    const v = await this.info.readValue();
    return {
      version: `${v.getUint8(0)}.${v.getUint8(1)}.${v.getUint8(2)}`,
      pinSet: v.getUint8(3) !== 0,
      batteryMv: v.getUint16(4, true),
    };
  }

  async readConfig() {
    return decodeConfig(await this.config.readValue());
  }

  writeConfig(c) {
    return this.config.writeValueWithResponse(encodeConfig(c));
  }

  unlock(pin) {
    return this.#writePin(0, pin);
  }

  changePin(pin) {
    return this.#writePin(1, pin);
  }

  #writePin(action, pin) {
    const v = new DataView(new ArrayBuffer(5));
    v.setUint8(0, action);
    v.setUint32(1, pin, true);
    return this.pin.writeValueWithResponse(new Uint8Array(v.buffer));
  }

  #receive(view) {
    const part = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const all = new Uint8Array(this.buffer.length + part.length);
    all.set(this.buffer);
    all.set(part, this.buffer.length);
    this.buffer = all;
    if (all.length < 8) return;
    const length = 8 + all[2] * 256 + all[3];
    if (all.length < length) return;
    this.buffer = new Uint8Array(0);
    if (this.pending && all[6] === this.pending.seq) {
      const { resolve, reject } = this.pending;
      try {
        resolve(cborDecode(all.subarray(8, length)));
      } catch (error) {
        reject(error);
      }
    }
  }

  async #request(op, group, id, body, timeoutMs = 10000) {
    const seq = this.seq++ & 255;
    let timer;
    const reply = new Promise((resolve, reject) => {
      this.pending = { seq, resolve, reject };
      timer = setTimeout(() => reject(new Error("The tag did not answer")), timeoutMs);
    });
    try {
      this.buffer = new Uint8Array(0);
      const sent = this.smp.writeValueWithoutResponse(smpFrame(op, group, id, seq, body));
      const [answer] = await Promise.all([reply, sent]);
      const code = answer.rc ?? answer.err?.rc ?? 0;
      if (code !== 0) throw new Error(`The tag refused the update (code ${code})`);
      return answer;
    } finally {
      clearTimeout(timer);
      this.pending = null;
    }
  }

  // Uploads a signed image, marks it for a trial start and restarts the tag.
  // The tag goes back to the old version by itself if the new one fails.
  async update(image, onProgress = () => {}) {
    const magic = image.length > 32 ? new DataView(image.buffer, image.byteOffset).getUint32(0, true) : 0;
    if (magic !== 0x96f3b83d) throw new Error("This is not a tag update file");
    const sha = new Uint8Array(await crypto.subtle.digest("SHA-256", image));
    let off = 0;
    let stalled = 0;
    while (off < image.length) {
      const body = off === 0 ? { image: 0, len: image.length, off, sha } : { off };
      const room = FRAME_MAX - smpFrame(WRITE, GROUP_IMAGE, 1, 0, { ...body, data: new Uint8Array(0) }).length - 2;
      const data = image.subarray(off, off + room);
      // The first packet erases flash, which takes a while
      const answer = await this.#request(WRITE, GROUP_IMAGE, 1, { ...body, data }, off === 0 ? 40000 : 10000);
      if (!Number.isInteger(answer.off) || answer.off > image.length) throw new Error("Bad reply");
      stalled = answer.off > off ? 0 : stalled + 1;
      if (stalled > 5) throw new Error("The upload is not advancing");
      off = answer.off;
      onProgress(off / image.length);
    }
    const { images = [] } = await this.#request(READ, GROUP_IMAGE, 0, {});
    const next = images.find((x) => x.slot === 1);
    if (!next) throw new Error("The tag did not keep the update");
    await this.#request(WRITE, GROUP_IMAGE, 0, { hash: next.hash, confirm: false });
    await this.#request(WRITE, GROUP_OS, 5, {});
  }
}

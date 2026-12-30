/** Pequeñas utilidades sin dependencias para CSV, ZIP y archivos KiCad. */
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** CSV de KiCad: separador configurable y comillas dobles escapadas. */
export function parseCsv(text, delimiter = ",") {
  const records = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (c === delimiter && !quoted) { row.push(field); field = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((value) => value !== "")) records.push(row);
      row = [];
    } else field += c;
  }
  if (quoted) throw new Error("CSV con comillas sin cerrar");
  row.push(field);
  if (row.some((value) => value !== "")) records.push(row);
  const [headers, ...values] = records;
  if (!headers?.length || values.some((value) => value.length !== headers.length)) {
    throw new Error("CSV con columnas incompletas");
  }
  return values.map((value) => Object.fromEntries(headers.map((key, i) => [key, value[i]])));
}

export function toCsv(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [headers.map(cell).join(";"), ...rows.map((row) => headers.map((key) => cell(row[key])).join(";"))].join("\n") + "\n";
}

/** Lector S-expression suficiente para inspeccionar las propiedades de KiCad. */
export function parseSexpr(text) {
  let i = 0;
  const skip = () => { while (/\s/.test(text[i] ?? "")) i++; };
  function read() {
    skip();
    if (text[i] === "(") {
      i++;
      const list = [];
      for (;;) {
        skip();
        if (i >= text.length) throw new Error("S-expression sin cerrar");
        if (text[i] === ")") { i++; return list; }
        list.push(read());
      }
    }
    if (text[i] === '"') {
      i++;
      let value = "";
      while (i < text.length && text[i] !== '"') {
        if (text[i] === "\\") {
          i++;
          const escape = text[i];
          value += escape === "n" ? "\n" : escape === "r" ? "\r" : escape === "t" ? "\t" : escape;
        } else value += text[i];
        i++;
      }
      if (text[i++] !== '"') throw new Error("Cadena KiCad sin cerrar");
      return value;
    }
    const start = i;
    while (i < text.length && !/[\s()]/.test(text[i])) i++;
    return text.slice(start, i);
  }
  const result = read();
  skip();
  if (i !== text.length) throw new Error("Contenido extra después de la S-expression");
  return result;
}

export const children = (node, key) => node.slice(1).filter((item) => Array.isArray(item) && item[0] === key);
export const child = (node, key) => children(node, key)[0];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP estándar y determinista: entradas ordenadas, fechas fijas y deflate. */
export function writeZip(entries, date = new Date("2026-01-01T00:00:00Z")) {
  const locals = [], centrals = [];
  let offset = 0;
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1);
  const day = ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  for (const name of Object.keys(entries).sort()) {
    if (name.startsWith("/") || name.split("/").includes("..")) throw new Error(`Ruta de ZIP no permitida: ${name}`);
    const data = Buffer.isBuffer(entries[name]) ? entries[name] : Buffer.from(entries[name]);
    const packed = deflateRawSync(data, { level: 9 });
    const filename = Buffer.from(name, "utf8"), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8); local.writeUInt16LE(time, 10); local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(filename.length, 26);
    locals.push(local, filename, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(0x031e, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(time, 12); central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(filename.length, 28); central.writeUInt32LE(offset, 42);
    centrals.push(central, filename);
    offset += local.length + filename.length + packed.length;
  }
  const directory = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** Lee el directorio central, valida CRC y devuelve un Map ordenado de archivos. */
export function readZip(buffer) {
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("ZIP sin directorio central");
  let p = buffer.readUInt32LE(end + 16);
  const count = buffer.readUInt16LE(end + 10), entries = new Map();
  for (let n = 0; n < count; n++, p += 46 + buffer.readUInt16LE(p + 28)) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) throw new Error("Directorio ZIP inválido");
    const name = buffer.toString("utf8", p + 46, p + 46 + buffer.readUInt16LE(p + 28));
    if (entries.has(name)) throw new Error(`Entrada duplicada: ${name}`);
    const local = buffer.readUInt32LE(p + 42);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const size = buffer.readUInt32LE(p + 20), expected = buffer.readUInt32LE(p + 16);
    const bytes = buffer.subarray(start, start + size);
    const method = buffer.readUInt16LE(p + 10);
    const data = method === 8 ? inflateRawSync(bytes) : method === 0 ? bytes : null;
    if (!data || crc32(data) !== expected) throw new Error(`CRC inválido en ${name}`);
    entries.set(name, data);
  }
  return entries;
}

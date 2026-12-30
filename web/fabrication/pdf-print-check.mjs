/** Lectura acotada de PDFs de KiCad para comprobar escala, taladros y papel sin dependencias externas. */
import { inflateSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { child, children, parseSexpr } from "./fab-utils.mjs";

const PT_TO_MM = 25.4 / 72;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pdfObject(pdf, id) {
  const latin = pdf.toString("latin1");
  const found = new RegExp("(?:^|\\r?\\n)" + id + " 0 obj\\b").exec(latin);
  if (!found) throw new Error("PDF: objeto " + id + " no encontrado");
  const start = found.index + found[0].indexOf(id);
  const streamAt = latin.indexOf("stream", start);
  const dict = latin.slice(start, streamAt);
  const reference = /\/Length\s+(\d+)\s+0\s+R\b/.exec(dict)?.[1];
  let length = /\/Length\s+(\d+)\b/.exec(dict)?.[1];
  if (reference) {
    const match = new RegExp("(?:^|\\r?\\n)" + reference + " 0 obj\\s+(\\d+)\\s+endobj").exec(latin);
    length = match?.[1];
  }
  if (!length) throw new Error("PDF: objeto de longitud inválido");
  let offset = streamAt + 6;
  if (latin[offset] === "\r") offset++;
  if (latin[offset] === "\n") offset++;
  const bytes = pdf.subarray(offset, offset + Number(length));
  if (!/\/FlateDecode\b/.test(dict)) return bytes;
  return inflateSync(bytes);
}

/**
 * Extrae el contorno físico y los círculos rellenos del contenido vectorial.
 * Solamente interpreta los operadores que usa KiCad al exportar estas capas.
 */
export function inspectPrintPdf(pdf) {
  if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Plantilla 1:1: no es un PDF");
  const latin = pdf.toString("latin1");
  const box = /\/MediaBox\s*\[\s*([\d.+-]+)\s+([\d.+-]+)\s+([\d.+-]+)\s+([\d.+-]+)\s*\]/.exec(latin);
  if (!box) throw new Error("Plantilla 1:1: falta MediaBox");
  const pagePt = { width: Number(box[3]) - Number(box[1]), height: Number(box[4]) - Number(box[2]) };
  const pages = [...latin.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,220}?\/Count\s+(\d+)/g)].map((item) => Number(item[1]));
  const contents = /\/Contents\s+(\d+)\s+0\s+R\b/.exec(latin)?.[1];
  if (!contents) throw new Error("Plantilla 1:1: no se encontró el contenido de la página");
  const operators = pdfObject(pdf, contents).toString("latin1")
    .match(/\((?:\\.|[^\\)])*\)|\/[A-Za-z0-9_.-]+|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z*']+/g) ?? [];
  let stack = [], base = null, inText = false, current = [], path = null, color = [0, 0, 0];
  const paths = [], filled = [];
  const point = (x, y) => ({
    x: (base[0] * x + base[2] * y + base[4]) * PT_TO_MM,
    y: (base[1] * x + base[3] * y + base[5]) * PT_TO_MM,
  });
  const addPair = (x, y) => { if (path) path.push(point(x, y)); };
  for (const token of operators) {
    if (token === "BT") { inText = true; stack = []; continue; }
    if (token === "ET") { inText = false; stack = []; continue; }
    if (inText) continue;
    if (/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(token)) { stack.push(Number(token)); continue; }
    const op = token;
    if (op === "cm" && base === null) base = stack.slice(-6);
    if (base && op === "m") { addPair(stack.at(-2), stack.at(-1)); path = [point(stack.at(-2), stack.at(-1))]; }
    else if (path && op === "l") addPair(stack.at(-2), stack.at(-1));
    else if (path && op === "c") for (let i = stack.length - 6; i < stack.length; i += 2) addPair(stack[i], stack[i + 1]);
    else if (path && (op === "v" || op === "y")) for (let i = stack.length - 4; i < stack.length; i += 2) addPair(stack[i], stack[i + 1]);
    else if (path && op === "re") {
      const [x, y, w, h] = stack.slice(-4);
      path.push(point(x, y), point(x + w, y), point(x + w, y + h), point(x, y + h));
    }
    if (op === "rg") color = stack.slice(-3);
    if (path && ["S", "s", "f", "F", "f*", "B", "B*", "b", "b*", "n"].includes(op)) {
      paths.push(path);
      if (["f", "F", "f*", "B", "B*", "b", "b*"].includes(op)) filled.push({ points: path, color: [...color] });
      path = null;
    }
    stack = [];
  }
  if (!base || !paths.length) throw new Error("Plantilla 1:1: no hay geometría vectorial legible");
  const allPoints = paths.flat();
  const xs = allPoints.map((p) => p.x), ys = allPoints.map((p) => p.y);
  const outlineMm = { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) };
  outlineMm.width = outlineMm.xMax - outlineMm.xMin;
  outlineMm.height = outlineMm.yMax - outlineMm.yMin;
  const holes = filled.flatMap(({ points, color: fill }) => {
    if (points.length !== 13 || fill.some((channel) => channel > 0.05)) return [];
    const hx = points.map((p) => p.x), hy = points.map((p) => p.y);
    const width = Math.max(...hx) - Math.min(...hx), height = Math.max(...hy) - Math.min(...hy);
    if (Math.abs(width - height) > 0.03 || width < 0.5 || width > 4) return [];
    return [{ x: (Math.max(...hx) + Math.min(...hx)) / 2, y: (Math.max(...hy) + Math.min(...hy)) / 2,
      diameter: (width + height) / 2 }];
  });
  return {
    pageCount: pages.length === 1 ? pages[0] : null,
    pageMm: { width: pagePt.width * PT_TO_MM, height: pagePt.height * PT_TO_MM },
    outlineMm, holes,
  };
}

/** Lee del PCB los cuatro orificios de BT1 y los proyecta a la hoja 1:1. */
export function expectedBt1Holes(root) {
  const board = parseSexpr(readFileSync(join(root, "hardware/tag/obb-tag.kicad_pcb"), "utf8"));
  const edges = children(board, "gr_line").concat(children(board, "gr_arc"))
    .filter((item) => child(item, "layer")?.[1] === "Edge.Cuts");
  if (!edges.length) throw new Error("PCB: no hay contorno Edge.Cuts para verificar la escala");
  const raw = [];
  for (const edge of edges) for (const key of ["start", "mid", "end"]) {
    const at = child(edge, key);
    if (at) raw.push({ x: Number(at[1]), y: Number(at[2]) });
  }
  const bounds = {
    xMin: Math.min(...raw.map((p) => p.x)), xMax: Math.max(...raw.map((p) => p.x)),
    yMin: Math.min(...raw.map((p) => p.y)), yMax: Math.max(...raw.map((p) => p.y)),
  };
  const footprint = children(board, "footprint").find((fp) =>
    children(fp, "property").find((prop) => prop[1] === "Reference")?.[2] === "BT1");
  if (!footprint) throw new Error("PCB: no se encontró BT1");
  const [fx, fy, degrees = 0] = child(footprint, "at").slice(1).map(Number);
  const radians = degrees * Math.PI / 180, cos = Math.cos(radians), sin = Math.sin(radians);
  const holes = children(footprint, "pad").flatMap((pad) => {
    const drill = child(pad, "drill");
    if (!drill) return [];
    const [lx, ly] = child(pad, "at").slice(1).map(Number);
    const x = fx + lx * cos + ly * sin, y = fy - lx * sin + ly * cos;
    return [{ x: x - bounds.xMin, y: bounds.yMax - y, diameter: Number(drill[1]) }];
  });
  return { boardMm: { width: bounds.xMax - bounds.xMin, height: bounds.yMax - bounds.yMin }, holes };
}

export function holesMatchPdf(expectedHoles, pdfInfo) {
  return expectedHoles.every((wanted) => pdfInfo.holes.some((found) => {
    const measured = { x: found.x - pdfInfo.outlineMm.xMin, y: found.y - pdfInfo.outlineMm.yMin };
    return Math.abs(found.diameter - wanted.diameter) < 0.035 && distance(measured, wanted) < 0.08;
  }));
}

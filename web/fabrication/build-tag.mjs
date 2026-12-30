#!/usr/bin/env node
/**
 * Genera los tres paquetes de fabricación de la baliza desde KiCad.
 * Uso: node web/fabrication/build-tag.mjs [--out carpeta]
 * Requiere kicad-cli 10 (o KICAD_CLI con la ruta al ejecutable).
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { child, children, parseCsv, parseSexpr, sha256, toCsv, writeZip } from "./fab-utils.mjs";
import { verifyFabrication } from "./verify-tag.mjs";
import { packagingReadme, packagingReadmeEs } from "./tag-instructions.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCE = { project: "hardware/tag/obb-tag.kicad_pro", board: "hardware/tag/obb-tag.kicad_pcb", schematic: "hardware/tag/obb-tag.kicad_sch" };
const LAYERS = ["F.Cu", "B.Cu", "F.Paste", "B.Paste", "F.Silkscreen", "B.Silkscreen", "F.Mask", "B.Mask", "Edge.Cuts"];
const DRAW_LAYERS = { top: ["Edge.Cuts", "F.Fab", "F.Silkscreen", "F.Courtyard"], back: ["Edge.Cuts", "B.Fab", "B.Silkscreen", "B.Courtyard"] };
const PRINT_LAYERS = ["Edge.Cuts", "F.Fab", "F.Silkscreen"];
const BOM_FIELDS = ["Reference", "Value", "Footprint", "Manufacturer", "MPN", "Note"];
const BOM_LABELS = ["Ref", "Value", "Footprint", "Manufacturer", "MPN", "Note"];
const KICAD = process.env.KICAD_CLI || "kicad-cli";
const args = process.argv.slice(2);
const argument = (flag) => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
const outDir = resolve(argument("--out") || join(ROOT, "site/fabrication"));

/** KiCad sella la hora actual aunque SOURCE_DATE_EPOCH esté definido. Se fija para que una copia limpia produzca los mismos bytes. */
export const NORMALIZED_DATE = "2026-01-01T00:00:00+00:00";
export function normalizeKiCadFile(name, data) {
  if (name.endsWith(".pdf")) {
    return Buffer.from(data.toString("latin1").replace(/(D:)\d{4}:\d{2}:\d{2}:\d{2}:\d{2}:\d{2}/g, "$12026:01:01:00:00:00"), "latin1");
  }
  const text = data.toString("utf8")
    .replace(/(TF\.CreationDate,)[^*\r\n]+/g, "$1" + NORMALIZED_DATE)
    .replace(/(G04 Created by [^\r\n]* date )\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, "$12026-01-01 00:00:00")
    .replace(/(; DRILL file [^\r\n]* date )\S+/, "$1" + NORMALIZED_DATE)
    .replace(/("CreationDate"\s*:\s*")[^"]+(")/g, "$1" + NORMALIZED_DATE + "$2");
  return Buffer.from(text, "utf8");
}

function kicad(...command) {
  return execFileSync(KICAD, command, { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
}

const properties = (block) => Object.fromEntries(children(block, "property").map((item) => [item[1], item[2] ?? ""]));
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Contrasta esquemático y PCB para no depender de lo que diga un solo export. */
export function inspectTagSource(root = ROOT) {
  const schematic = parseSexpr(readFileSync(join(root, SOURCE.schematic), "utf8"));
  const board = parseSexpr(readFileSync(join(root, SOURCE.board), "utf8"));
  const revision = child(child(board, "title_block"), "rev")?.[1];
  assert(revision, "La PCB no declara revisión");
  const schematicRows = children(schematic, "symbol").flatMap((symbol) => {
    const fields = properties(symbol), ref = fields.Reference;
    const inBom = child(symbol, "in_bom")?.[1] === "yes";
    const dnp = child(symbol, "dnp")?.[1] === "yes";
    if (!ref || ref.startsWith("#") || !inBom || dnp) return [];
    return [{ Ref: ref, Value: fields.Value, Footprint: fields.Footprint, Manufacturer: fields.Manufacturer, MPN: fields.MPN, Note: fields.Note ?? "" }];
  }).sort((a, b) => a.Ref.localeCompare(b.Ref));
  const boardRows = children(board, "footprint").flatMap((fp) => {
    const fields = properties(fp), ref = fields.Reference;
    const attr = child(fp, "attr")?.slice(1) ?? [];
    if (!ref || attr.includes("exclude_from_bom")) return [];
    const at = child(fp, "at").slice(1).map(Number);
    return [{ Ref: ref, Value: fields.Value, Package: fp[1].split(":").at(-1), X: at[0], Y: -at[1], Rot: at[2] ?? 0,
      Side: child(fp, "layer")[1] === "B.Cu" ? "bottom" : "top", smd: attr.includes("smd"),
      placed: !attr.includes("exclude_from_pos_files") && !attr.includes("dnp") }];
  }).sort((a, b) => a.Ref.localeCompare(b.Ref));
  assert(schematicRows.length === 12 && boardRows.length === 12, "Las 12 referencias deben coincidir entre esquemático y PCB");
  assert(eq(schematicRows.map((r) => r.Ref), boardRows.map((r) => r.Ref)), "Referencias distintas entre esquemático y PCB");
  for (const row of schematicRows) {
    const placed = boardRows.find((item) => item.Ref === row.Ref);
    assert(row.Value === placed.Value && row.MPN && row.Manufacturer, "Descripción incompleta: " + row.Ref);
  }
  const smdRefs = boardRows.filter((item) => item.smd).map((r) => r.Ref);
  const thtRefs = boardRows.filter((item) => !item.smd).map((r) => r.Ref);
  assert(smdRefs.length === 10 && thtRefs.length === 2, "Se esperaban 10 componentes SMD y dos de orificio pasante");
  assert(boardRows.every((item) => item.placed), "Una referencia de la lista no se exporta en posiciones");
  return { revision, schematicRows, boardRows, smdRefs, thtRefs };
}

function validateExports(exports, source) {
  assert(eq(exports.bomAll, source.schematicRows), "La BOM exportada no coincide con las propiedades del esquemático");
  assert(eq(exports.positionsAll.map((r) => r.Ref), source.boardRows.map((r) => r.Ref)), "El archivo de posiciones no contiene las 12 referencias");
  assert(eq(exports.positionsSmd.map((r) => r.Ref), source.smdRefs), "El archivo solo-SMD no contiene las 10 referencias esperadas");
  for (const row of [...exports.positionsAll, ...exports.positionsSmd]) {
    const original = source.boardRows.find((item) => item.Ref === row.Ref);
    assert(row.Val === original.Value && row.Package === original.Package && row.Side === original.Side, "Ubicación inconsistente: " + row.Ref);
    assert(Math.abs(Number(row.PosX) - original.X) < 1e-5 && Math.abs(Number(row.PosY) - original.Y) < 1e-5, "Coordenada inconsistente: " + row.Ref);
    const delta = ((Number(row.Rot) - original.Rot) % 360 + 540) % 360 - 180;
    assert(Math.abs(delta) < 1e-5, "Rotación inconsistente: " + row.Ref);
  }
}

export function buildTagFabrication(outDir) {
  const stagedGerbers = mkdtempSync(join(tmpdir(), "obb-tag-gerbers-"));
  const stagedWork = mkdtempSync(join(tmpdir(), "obb-tag-work-"));
  const stagedProject = mkdtempSync(join(tmpdir(), "obb-tag-project-"));
  try {
    const source = inspectTagSource();
    // KiCad puede crear un .kicad_prl junto al proyecto: exportar desde una copia evita tocar hardware/.
    for (const path of Object.values(SOURCE)) {
      mkdirSync(dirname(join(stagedProject, path)), { recursive: true });
      copyFileSync(join(ROOT, path), join(stagedProject, path));
    }
    const boardPath = join(stagedProject, SOURCE.board), schematicPath = join(stagedProject, SOURCE.schematic);
    const gerberDir = join(stagedGerbers, "gerbers");
    mkdirSync(gerberDir, { recursive: true });
    kicad("pcb", "export", "gerbers", "--no-protel-ext", "--output", gerberDir, "--layers", LAYERS.join(","), boardPath);
    kicad("pcb", "export", "drill", "--output", gerberDir, "--format", "excellon", "--excellon-units", "mm",
      "--drill-origin", "absolute", "--excellon-separate-th", boardPath);
    const bomPath = join(stagedWork, "bom.csv"), allPos = join(stagedWork, "positions.csv"), smdPos = join(stagedWork, "smd.csv");
    kicad("sch", "export", "bom", "--fields", BOM_FIELDS.join(","), "--labels", BOM_LABELS.join(","),
      "--field-delimiter", ";", "--sort-field", "Reference", "--output", bomPath, schematicPath);
    kicad("pcb", "export", "pos", "--format", "csv", "--units", "mm", "--output", allPos, boardPath);
    kicad("pcb", "export", "pos", "--format", "csv", "--units", "mm", "--smd-only", "--output", smdPos, boardPath);
    const bomAll = parseCsv(readFileSync(bomPath, "utf8"), ";");
    const positionsAll = parseCsv(readFileSync(allPos, "utf8"), ","), positionsSmd = parseCsv(readFileSync(smdPos, "utf8"), ",");
    validateExports({ bomAll, positionsAll, positionsSmd }, source);
    for (const side of ["top", "back"]) {
      kicad("pcb", "export", "pdf", "--layers", DRAW_LAYERS[side].join(","), ...(side === "back" ? ["--mirror"] : []),
        "--mode-single", "--scale", "1.9", "--black-and-white", "--output", join(stagedWork, "assembly-" + side + ".pdf"), boardPath);
    }
    kicad("pcb", "export", "pdf", "--layers", PRINT_LAYERS.join(","), "--mode-single", "--scale", "1",
      "--black-and-white", "--output", join(stagedWork, "tag-1to1.pdf"), boardPath);
    const printPdf = normalizeKiCadFile("tag-1to1.pdf", readFileSync(join(stagedWork, "tag-1to1.pdf")));
    const files = readdirSync(gerberDir).sort();
    const required = LAYERS.map((layer) => "obb-tag-" + layer.replace(".", "_") + ".gbr");
    for (const name of required) assert(files.includes(name), "Falta la capa Gerber " + name);
    assert(files.includes("obb-tag-job.gbrjob") && files.includes("obb-tag-PTH.drl") && files.includes("obb-tag-NPTH.drl"), "Faltan perforaciones o diario Gerber");
    assert(readFileSync(join(gerberDir, "obb-tag-PTH.drl"), "utf8").startsWith("M48"), "Perforación PTH Excellon inválida");
    assert(readFileSync(join(gerberDir, "obb-tag-NPTH.drl"), "utf8").startsWith("M48"), "Perforación NPTH Excellon inválida");
    const gerberFiles = Object.fromEntries(files.map((name) => [name, normalizeKiCadFile(name, readFileSync(join(gerberDir, name)))]));
    const version = kicad("--version").trim();
    const sourceHashes = Object.fromEntries(Object.entries(SOURCE).map(([key, path]) => [key, sha256(readFileSync(join(ROOT, path)))]));
    const allRefs = source.boardRows.map((row) => row.Ref);
    const refs = {
      full: { bomRefs: allRefs, placedRefs: allRefs, remainingRefs: [] },
      smt: { bomRefs: source.smdRefs, placedRefs: source.smdRefs, remainingRefs: source.thtRefs },
      manual: { bomRefs: allRefs, placedRefs: [], remainingRefs: allRefs },
    };
    const names = { full: { es: "Placa completamente soldada", en: "Fully populated board" }, smt: { es: "Montaje de superficie", en: "Surface-mount assembly" }, manual: { es: "Placa desnuda", en: "Bare board" } };
    const descriptions = Object.fromEntries(Object.keys(refs).map((mode) => [mode, {
      id: mode, name: names[mode], zip: mode + ".zip", sha256: null, bytes: 0, ...refs[mode],
      smdCount: source.smdRefs.length, throughHoleCount: source.thtRefs.length,
    }]));
    mkdirSync(outDir, { recursive: true });
    for (const mode of Object.keys(refs)) {
      const { bomRefs, placedRefs } = refs[mode], inner = {};
      for (const [name, data] of Object.entries(gerberFiles)) inner["gerbers/" + name] = data;
      inner["bom.csv"] = toCsv(bomAll.filter((row) => bomRefs.includes(row.Ref)));
      if (placedRefs.length) inner["positions.csv"] = readFileSync(mode === "smt" ? smdPos : allPos);
      inner["assembly-top.pdf"] = normalizeKiCadFile("assembly-top.pdf", readFileSync(join(stagedWork, "assembly-top.pdf")));
      inner["assembly-back.pdf"] = normalizeKiCadFile("assembly-back.pdf", readFileSync(join(stagedWork, "assembly-back.pdf")));
      inner["README.md"] = packagingReadme(mode, source, refs[mode], version);
      inner["README_ES.md"] = packagingReadmeEs(mode, source, refs[mode], version);
      inner["revision.txt"] = "Open Braille Beacon — Wall Tag\nRev " + source.revision + "\nMode " + mode + "\n";
      const entries = Object.fromEntries(Object.entries(inner).map(([name, value]) => [name, Buffer.isBuffer(value) ? value : Buffer.from(value)]));
      const packageManifest = { schemaVersion: 1, device: "tag", revision: source.revision, mode, tool: "KiCad " + version,
        designStatus: "design-only", ...descriptions[mode], sha256: null, bytes: 0,
        files: Object.entries(entries).map(([name, value]) => ({ path: name, bytes: value.length, sha256: sha256(value) })) };
      entries["manifest.json"] = Buffer.from(JSON.stringify(packageManifest, null, 2) + "\n");
      const zip = writeZip(entries);
      writeFileSync(join(outDir, mode + ".zip"), zip);
      Object.assign(descriptions[mode], { bytes: zip.length, sha256: sha256(zip) });
    }
    const manifest = {
      schemaVersion: 1, device: "tag", revision: source.revision, designStatus: "design-only",
      designStatusText: { es: "Diseño verificado; montaje y pruebas físicas pendientes.", en: "Design checked; assembly and physical tests pending." },
      tool: "KiCad " + version,
      sources: { ...SOURCE, sha256: sourceHashes }, packages: descriptions, quotePending: true, throughHoleRefs: source.thtRefs,
      printTemplate: {
        file: "tag-1to1.pdf", url: "/fabrication/tag-1to1.pdf", bytes: printPdf.length, sha256: sha256(printPdf),
        scale: "1:1", paper: "A4", orientation: "landscape", outlineMm: { width: 30, height: 82 }, layers: PRINT_LAYERS,
        showsThroughHoles: true, holesMm: { bt1: [3.45, 3.45, 1.02, 1.02] },
        settings: { printerScale: "100% / Actual size", fitToPage: false, autoRotate: false, color: "black and white" },
        instructions: {
          es: ["Descarga tag-1to1.pdf y elige papel A4 horizontal.", "Abre Imprimir y selecciona Tamaño real o 100 %. Desactiva Ajustar a la página, Reducir para caber y la rotación automática.", "Mide el contorno impreso: debe medir 30 mm de ancho por 82 mm de alto. Si no coincide, corrige la escala y vuelve a imprimir antes de usarlo.", "Coloca la PCB o el portapilas Keystone 2468 real sobre la impresión y compara el contorno y los cuatro orificios de BT1: dos de 3,45 mm y dos de 1,02 mm. Las impresoras pueden desplazar o escalar el papel; esta hoja sirve para comprobar el diseño antes de fabricar."],
          en: ["Download tag-1to1.pdf and select A4 landscape paper.", "Open Print and choose Actual size or 100%. Turn off Fit to page, Shrink to fit and automatic rotation.", "Measure the printed outline: it must be 30 mm wide by 82 mm high. If it does not match, correct the scale and print again before using it.", "Place the real PCB or Keystone 2468 holder over the print and compare the outline and BT1's four holes: two 3.45 mm and two 1.02 mm. Printers can shift or scale paper; use this sheet to check the design before fabrication."],
        },
      },
      notes: { es: "Los paquetes preparan la cotización. La aceptación de piezas y montaje depende del proveedor. No se ha montado una unidad física.",
        en: "Packages prepare a quote. Supplier acceptance of parts and assembly is still required. No physical unit has been assembled." },
    };
    writeFileSync(join(outDir, "tag-1to1.pdf"), printPdf);
    writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    return manifest;
  } finally {
    rmSync(stagedGerbers, { recursive: true, force: true });
    rmSync(stagedWork, { recursive: true, force: true });
    rmSync(stagedProject, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = buildTagFabrication(outDir);
  const report = verifyFabrication(ROOT, outDir);
  console.log(JSON.stringify({ outDir, packages: Object.keys(manifest.packages), checks: report.checks }, null, 2));
}


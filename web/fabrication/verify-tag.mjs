#!/usr/bin/env node
/** Valida los ZIP publicados sin necesitar KiCad; devuelve un informe reproducible. */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv, readZip, sha256 } from "./fab-utils.mjs";
import { expectedBt1Holes, holesMatchPdf, inspectPrintPdf } from "./pdf-print-check.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const LAYERS = ["F.Cu", "B.Cu", "F.Paste", "B.Paste", "F.Silkscreen", "B.Silkscreen", "F.Mask", "B.Mask", "Edge.Cuts"];
const fail = (message) => { throw new Error("Fabricación: " + message); };
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

export function verifyFabrication(root = ROOT, outDir = join(root, "site/fabrication")) {
  const checks = [];
  const pass = (id, detail) => checks.push({ id, status: "pass", detail });
  const manifest = JSON.parse(readFileSync(join(outDir, "manifest.json"), "utf8"));
  if (manifest.schemaVersion !== 1 || manifest.device !== "tag" || manifest.revision !== "0.3") fail("manifiesto no corresponde a baliza 0.3");
  if (manifest.designStatus !== "design-only" || manifest.quotePending !== true) fail("estado de diseño o cotización incoherente");
  if (!same(Object.keys(manifest.packages), ["full", "smt", "manual"])) fail("se esperaban las modalidades full, smt y manual");
  pass("manifest-revision", "Baliza " + manifest.revision + ", estado de diseño y cotización pendiente identificados");
  for (const key of ["board", "schematic", "project"]) {
    const digest = sha256(readFileSync(join(root, manifest.sources[key])));
    if (digest !== manifest.sources.sha256[key]) fail("la fuente cambió después de generar: " + key);
  }
  pass("sources-unchanged", "PCB, esquemático y proyecto coinciden con los hashes de origen");
  const expectedHoles = expectedBt1Holes(root);
  const template = manifest.printTemplate;
  if (!template || template.file !== "tag-1to1.pdf" || template.scale !== "1:1" || template.paper !== "A4" || template.orientation !== "landscape") {
    fail("falta la plantilla imprimible 1:1 en papel A4 horizontal");
  }
  const printable = readFileSync(join(outDir, template.file));
  if (printable.length !== template.bytes || sha256(printable) !== template.sha256) fail("tamaño o SHA-256 no coincide en tag-1to1.pdf");
  const printableInfo = inspectPrintPdf(printable);
  if (printableInfo.pageCount !== 1) fail("tag-1to1.pdf debe contener una sola página");
  if (Math.abs(printableInfo.pageMm.width - 297) > 0.3 || Math.abs(printableInfo.pageMm.height - 210) > 0.3) {
    fail("la hoja de tag-1to1.pdf no mide A4 horizontal");
  }
  const measured = printableInfo.outlineMm;
  if (Math.abs(measured.width - expectedHoles.boardMm.width) > 0.03 || Math.abs(measured.height - expectedHoles.boardMm.height) > 0.03) {
    fail("escala física incorrecta: contorno " + measured.width.toFixed(3) + " × " + measured.height.toFixed(3) + " mm");
  }
  pass("print-scale-1to1", "PDF de una página; contorno vectorial " + measured.width.toFixed(2) + " × " + measured.height.toFixed(2) + " mm en A4 horizontal");
  if (!holesMatchPdf(expectedHoles.holes, printableInfo)) fail("faltan taladros visibles de BT1 en la plantilla 1:1");
  pass("print-bt1-drills", "Los cuatro taladros de BT1 coinciden con la PCB: Ø3,45 ×2 y Ø1,02 ×2 mm; " + printableInfo.holes.length + " taladros visibles en el PDF");
  const allExpected = [];
  const placementsByMode = {};
  for (const mode of ["full", "smt", "manual"]) {
    const pkg = manifest.packages[mode];
    if (pkg.id !== mode || pkg.zip !== mode + ".zip") fail("nombre incorrecto en " + mode);
    const zip = readFileSync(join(outDir, pkg.zip));
    if (zip.length !== pkg.bytes || sha256(zip) !== pkg.sha256) fail("tamaño o SHA-256 no coincide en " + mode);
    const entries = readZip(zip);
    const expected = ["bom.csv", "assembly-top.pdf", "assembly-back.pdf", "manifest.json", "revision.txt", "README.md", "README_ES.md",
      ...LAYERS.map((layer) => "gerbers/obb-tag-" + layer.replace(".", "_") + ".gbr"),
      "gerbers/obb-tag-job.gbrjob", "gerbers/obb-tag-PTH.drl", "gerbers/obb-tag-NPTH.drl"];
    if (pkg.placedRefs.length) expected.push("positions.csv");
    if (!same([...entries.keys()], expected)) fail("lista inesperada de archivos en " + mode);
    const inner = JSON.parse(entries.get("manifest.json").toString());
    if (inner.mode !== mode || inner.revision !== manifest.revision || inner.sha256 !== null) fail("manifiesto interno incoherente en " + mode);
    for (const file of inner.files) {
      const data = entries.get(file.path);
      if (!data || data.length !== file.bytes || sha256(data) !== file.sha256) fail("hash de contenido inválido: " + mode + "/" + file.path);
    }
    for (const name of ["assembly-top.pdf", "assembly-back.pdf"]) {
      const pdf = entries.get(name);
      if (pdf.length < 8000 || !pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) fail("plano PDF inválido en " + mode + ": " + name);
      // The courtyard of U1 sticks out 0.55 mm past the top edge, so the height may exceed 82 mm by that much.
      const drawn = inspectPrintPdf(pdf).outlineMm;
      if (Math.abs(drawn.width - 30) > 0.03 || drawn.height < 81.97 || drawn.height > 82.6) fail("el plano no está a escala 1:1 en " + mode + ": " + name);
    }
    for (const layer of LAYERS) {
      const data = entries.get("gerbers/obb-tag-" + layer.replace(".", "_") + ".gbr");
      if (data.length < 80 || !data.toString("ascii", 0, 400).includes("G04")) fail("Gerber sospechoso en " + layer);
    }
    for (const drill of ["PTH", "NPTH"]) {
      const data = entries.get("gerbers/obb-tag-" + drill + ".drl").toString("ascii");
      if (!data.startsWith("M48") || !data.includes("M30")) fail("Excellon incompleto: " + drill);
    }
    const job = JSON.parse(entries.get("gerbers/obb-tag-job.gbrjob").toString());
    if (!Array.isArray(job.FilesAttributes) || job.FilesAttributes.length < LAYERS.length) fail("diario Gerber sin todas las capas en " + mode);
    const bom = parseCsv(entries.get("bom.csv").toString(), ";");
    const bomRefs = bom.map((row) => row.Ref);
    if (!same(bomRefs, pkg.bomRefs) || new Set(bomRefs).size !== bomRefs.length) fail("BOM no coincide con referencias declaradas en " + mode);
    for (const row of bom) if (!row.Value || !row.Footprint || !row.Manufacturer || !row.MPN) fail("BOM incompleta: " + row.Ref + " en " + mode);
    if (pkg.placedRefs.length) {
      const positions = parseCsv(entries.get("positions.csv").toString(), ",");
      const refs = positions.map((row) => row.Ref);
      if (!same(refs, pkg.placedRefs) || new Set(refs).size !== refs.length) fail("posiciones no coinciden con referencias declaradas en " + mode);
      for (const row of positions) {
        if (row.Side !== "top" || !Number.isFinite(Number(row.PosX)) || !Number.isFinite(Number(row.PosY)) || !Number.isFinite(Number(row.Rot))) fail("posición inválida: " + row.Ref);
        if (!bomRefs.includes(row.Ref)) fail("posición sin línea en la BOM: " + row.Ref);
      }
      placementsByMode[mode] = refs;
    } else placementsByMode[mode] = [];
    if (!same(pkg.remainingRefs, manifest.packages.full.bomRefs.filter((ref) => !pkg.placedRefs.includes(ref)))) fail("trabajo pendiente incoherente en " + mode);
    allExpected.push({ mode, sha256: pkg.sha256, bytes: pkg.bytes, files: entries.size });
  }
  const allRefs = manifest.packages.full.bomRefs;
  if (allRefs.length !== 12 || manifest.packages.smt.bomRefs.length !== 10 || manifest.packages.manual.bomRefs.length !== 12) fail("conteos de BOM incorrectos");
  if (placementsByMode.full.length !== 12 || placementsByMode.smt.length !== 10 || placementsByMode.manual.length !== 0) fail("conteos de posiciones incorrectos");
  if (!same(manifest.packages.smt.remainingRefs, ["BT1", "SW1"]) || !same(manifest.throughHoleRefs, ["BT1", "SW1"])) fail("trabajo pendiente SMT debe ser BT1 y SW1");
  if (!same(allRefs, [...placementsByMode.smt, ...manifest.packages.smt.remainingRefs])) fail("SMT y trabajo posterior no cubren las 12 referencias");
  pass("zip-integrity", allExpected.map((item) => item.mode + ": " + item.files + " archivos, " + item.bytes + " bytes").join("; "));
  pass("gerbers-drill", "9 capas Gerber, job y Excellon PTH/NPTH válidos en los tres ZIP");
  pass("bom-coverage", "BOM completa con fabricante y MPN: full 12, SMT 10, manual 12");
  pass("cpl-coverage", "CPL desde KiCad: full 12 (incluye BT1 y SW1), SMT 10, manual sin CPL");
  pass("pending-work", "El paquete SMT deja únicamente BT1 y SW1 para soldar en casa");
  pass("assembly-drawings", "Dos planos PDF distintos (superior y posterior) por modalidad");
  return { ok: true, device: manifest.device, revision: manifest.revision, checks, packages: allExpected };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = verifyFabrication();
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

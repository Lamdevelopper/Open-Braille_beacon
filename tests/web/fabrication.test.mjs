import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { inspectTagSource } from "../../web/fabrication/build-tag.mjs";
import { parseCsv, readZip } from "../../web/fabrication/fab-utils.mjs";
import { expectedBt1Holes, holesMatchPdf, inspectPrintPdf } from "../../web/fabrication/pdf-print-check.mjs";
import { verifyFabrication } from "../../web/fabrication/verify-tag.mjs";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const artifacts = join(root, "site/fabrication");

test("los tres paquetes descargables corresponden al hardware y pasan la validación", () => {
  const report = verifyFabrication(root, artifacts);
  assert.equal(report.ok, true);
  assert.equal(report.checks.length, 10);
  const manifest = JSON.parse(readFileSync(join(artifacts, "manifest.json"), "utf8"));
  assert.equal(manifest.designStatus, "design-only");
  assert.equal(manifest.quotePending, true);
  assert.deepEqual(manifest.packages.smt.remainingRefs, ["BT1", "SW1"]);
});

test("la plantilla física mide 30 × 82 mm e incluye los cuatro taladros de BT1", () => {
  const info = inspectPrintPdf(readFileSync(join(artifacts, "tag-1to1.pdf")));
  assert.equal(info.pageCount, 1);
  assert.ok(Math.abs(info.pageMm.width - 297) < 0.3);
  assert.ok(Math.abs(info.pageMm.height - 210) < 0.3);
  assert.ok(Math.abs(info.outlineMm.width - 30) < 0.03);
  assert.ok(Math.abs(info.outlineMm.height - 82) < 0.03);
  assert.equal(info.holes.length, 13);
  const holes = expectedBt1Holes(root).holes;
  assert.deepEqual(holes.map((hole) => hole.diameter), [3.45, 3.45, 1.02, 1.02]);
  assert.equal(holesMatchPdf(holes, info), true);
});

test("las coordenadas del ZIP completo se pueden rastrear hasta la PCB de KiCad", () => {
  const source = inspectTagSource(root);
  const entries = readZip(readFileSync(join(artifacts, "full.zip")));
  const positions = parseCsv(entries.get("positions.csv").toString(), ",");
  assert.equal(positions.length, 12);
  for (const row of positions) {
    const footprint = source.boardRows.find((item) => item.Ref === row.Ref);
    assert.equal(row.Package, footprint.Package);
    assert.equal(row.Side, footprint.Side);
    assert.ok(Math.abs(Number(row.PosX) - footprint.X) < 1e-6, row.Ref + " X");
    assert.ok(Math.abs(Number(row.PosY) - footprint.Y) < 1e-6, row.Ref + " Y");
    assert.ok(Math.abs(Number(row.Rot) - footprint.Rot) < 1e-6, row.Ref + " rotación");
  }
});

test("el validador rechaza un manifiesto que omite una posición ya incluida", () => {
  const copy = mkdtempSync(join(tmpdir(), "obb-fab-invalid-"));
  try {
    cpSync(artifacts, copy, { recursive: true });
    const path = join(copy, "manifest.json");
    const manifest = JSON.parse(readFileSync(path, "utf8"));
    manifest.packages.full.placedRefs = manifest.packages.full.placedRefs.filter((ref) => ref !== "SW1");
    writeFileSync(path, JSON.stringify(manifest));
    assert.throws(() => verifyFabrication(root, copy), /posiciones no coinciden/);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});

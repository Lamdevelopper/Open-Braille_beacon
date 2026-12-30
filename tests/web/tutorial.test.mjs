// SPDX-License-Identifier: GPL-3.0-or-later
// Checks tutorial URL state, exact firmware resolution, GitHub draft contents,
// and the generated bilingual pages without sending anything externally.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  completionState, defaultFirmware, firmwareDescriptor, FIRMWARE_FIELDS,
  githubIssueUrl, githubSearchUrl, issueDraft, parseTutorialState,
  progressScope, stateQuery, TASKS,
} from "../../site/tutorial.js";

test("tutorial state keeps supported device, route, view, step and firmware", () => {
  assert.deepEqual(parseTutorialState("?device=tag&route=smt&view=steps&step=3&fw=tagUpdate"), {
    device: "tag", route: "smt", view: "steps", step: "3", fw: "tagUpdate",
  });
  assert.deepEqual(parseTutorialState("?device=tag&route=smt", "#step-solder"), {
    device: "tag", route: "smt", view: "guide", step: "solder", fw: null,
  });
  assert.deepEqual(parseTutorialState("?device=tag&mode=steps"), {
    device: "tag", route: "full", view: "steps", step: null, fw: null,
  });
});

test("invalid values cannot inject a route, firmware kind or substitute board", () => {
  assert.deepEqual(parseTutorialState("?device=xiao&route=<script>&view=print&fw=../../secret"), {
    device: "tag", route: "full", view: "guide", step: null, fw: null,
  });
  // The receiver guide never exposes the tag routes; a caller cannot make its
  // receiver route point at manual assembly by changing the query string.
  assert.deepEqual(parseTutorialState("?device=receiver&route=manual&fw=tagFull"), {
    device: "receiver", route: "full", view: "guide", step: null, fw: "tagFull",
  });
  assert.equal(defaultFirmware("tag"), "tagFull");
  assert.equal(defaultFirmware("receiver"), "receiver");
});

test("query serialization is stable and round-trips non-default options", () => {
  const state = { device: "tag", route: "manual", view: "steps", step: "flash", fw: "tagUpdate" };
  const query = stateQuery(state);
  assert.equal(query, "?device=tag&route=manual&view=steps&step=flash&fw=tagUpdate");
  assert.deepEqual(parseTutorialState(query), state);
  assert.equal(stateQuery({ device: "tag", route: "full", view: "guide", step: null, fw: null }), "?device=tag");
  assert.equal(progressScope(state), "tag:manual");
  assert.equal(progressScope({ device: "receiver", route: "full" }), "receiver:full");
});

test("manifest resolves only the requested kind and reports absent or unsafe entries", () => {
  const manifest = {
    version: "0.1.0", receiverVersion: "0.1.0",
    tagFull: "obb-tag-0.1.0-full.hex", tagUpdate: "obb-tag-0.1.0-update.bin",
    tagXiao: "obb-tag-xiao-0.1.0.uf2", receiver: "obb-receiver-0.1.0.uf2",
  };
  for (const kind of FIRMWARE_FIELDS) {
    const result = firmwareDescriptor(manifest, kind);
    assert.equal(result.ok, true, kind);
    assert.equal(result.kind, kind);
    assert.equal(result.version, "0.1.0");
    assert.equal(result.file, manifest[kind]);
  }
  assert.deepEqual(firmwareDescriptor({ ...manifest, tagFull: undefined }, "tagFull"), {
    ok: false, kind: "tagFull", reason: "missing-file",
  });
  assert.equal(firmwareDescriptor({ ...manifest, tagFull: "../tag.hex" }, "tagFull").reason, "invalid-file");
  assert.equal(firmwareDescriptor({ ...manifest, receiver: "folder/receiver.uf2" }, "receiver").reason, "invalid-file");
  assert.equal(firmwareDescriptor(manifest, "unknown").reason, "unknown-board");
  assert.equal(firmwareDescriptor(null, "tagFull").reason, "unavailable");
  // Updating a tag receiver must not select another kind when its field exists
  // but the requested field has gone missing.
  const missingUpdate = { ...manifest, tagUpdate: undefined };
  assert.equal(firmwareDescriptor(missingUpdate, "tagUpdate").ok, false);
  assert.equal(firmwareDescriptor(missingUpdate, "tagFull").ok, true);
});

test("completion percentage is scoped to the supplied operation list", () => {
  assert.deepEqual(completionState(["a", "b", "c"], ["b", "other"]), { count: 1, total: 3, percent: 33 });
  assert.deepEqual(completionState([], []), { count: 0, total: 0, percent: 0 });
});

test("Spanish problem draft carries revision, route, firmware, fields and public review boxes", () => {
  const draft = issueDraft({
    lang: "es", kind: "problem", device: "tag", route: "smt", stepTitle: "Cargar firmware",
    firmwareFile: "obb-tag-0.1.0-full.hex",
    fields: { expected: "Ver el LED", observed: "No enciende", environment: "Windows · Chrome", measurements: "VDD 2,98 V", evidence: "Dos fotos de J1" },
  });
  assert.equal(draft.title, "[Prueba] Baliza 0.3 · Cargar firmware");
  assert.match(draft.body, /Método de fabricación: Montaje superficial en fábrica; SW1 y BT1 en casa/);
  assert.match(draft.body, /Firmware seleccionado en la guía: obb-tag-0\.1\.0-full\.hex/);
  assert.match(draft.body, /## Condiciones\nWindows · Chrome/);
  assert.match(draft.body, /No enciende/);
  assert.match(draft.body, /VDD 2,98 V/);
  assert.match(draft.body, /Dos fotos de J1/);
  assert.match(draft.body, /Probado en hardware físico/);
  assert.match(draft.body, /precios privados, datos de contacto y ubicaciones/);
});

test("English task draft uses the task title and a receiver uses rev 0.1", () => {
  const task = issueDraft({ lang: "en", kind: "task", taskId: "power", device: "tag", route: "full", fields: {} });
  assert.equal(task.title, "[Contribution] Measure power draw and range with the assembled tag");
  assert.match(task.body, /Revision: 0\.3/);
  assert.match(task.body, /Fabrication method: Fully assembled board/);
  assert.match(task.body, /No measurement/);
  const receiver = issueDraft({ lang: "en", kind: "problem", device: "receiver", route: "full", stepTitle: "Solder the board", firmwareFile: null, fields: {} });
  assert.equal(receiver.title, "[Build test] Receptor 0.1 · Solder the board");
  // The product name in English keeps "receiver"; Spanish uses "Receptor".
  assert.equal(Object.keys(TASKS).length, 4);
});

test("report stays a URL-encoded GitHub draft and search stays on the repository", () => {
  const draft = issueDraft({ lang: "en", kind: "problem", device: "tag", route: "manual", stepTitle: "Flash", fields: { observed: "A & B? #1\nsecond line", evidence: "https://example.test/photo?a=1&b=2" } });
  const url = githubIssueUrl("https://github.com/Lamdevelopper/Open-Braille_beacon/", draft);
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, "https://github.com/Lamdevelopper/Open-Braille_beacon/issues/new");
  assert.equal(parsed.searchParams.get("title"), draft.title);
  assert.equal(parsed.searchParams.get("body"), draft.body);
  assert.equal(parsed.searchParams.has("labels"), false);
  const search = new URL(githubSearchUrl("https://github.com/Lamdevelopper/Open-Braille_beacon", "tag reed problem"));
  assert.equal(search.pathname, "/Lamdevelopper/Open-Braille_beacon/issues");
  assert.equal(search.searchParams.get("q"), "is:issue tag reed problem");
});

test("generated pages contain both guides, unique ids, firmware panel and GitHub composer", () => {
  for (const file of ["site/build.html", "site/es/build.html"]) {
    const html = fs.readFileSync(new URL("../../" + file, import.meta.url), "utf8");
    assert.ok(!/\{\{|\}\}|\|\|/.test(html), file + " has untranslated template text");
    assert.match(html, /data-device-choice="tag"/);
    assert.match(html, /data-device-choice="receiver"/);
    assert.match(html, /data-view-choice="guide"/);
    assert.match(html, /data-view-choice="steps"/);
    assert.match(html, /data-fw-choice="tagFull"/);
    assert.match(html, /data-fw-choice="tagUpdate"/);
    assert.match(html, /data-fw-choice="receiver"/);
    assert.match(html, /data-fw-choice="tagXiao"/);
    assert.match(html, /data-report-subject/);
    assert.match(html, /data-report-preview/);
    assert.match(html, /data-open-draft/);
    assert.match(html, /data-fw-toggle/);
    assert.match(html, /id="fw-body"/);
    assert.match(html, /tag-1to1\.pdf/);
    assert.match(html, /1[.,]9×/);
    assert.ok(!html.includes("data-report-subject-switch"), "stale interactive control");
    const ids = [...html.matchAll(/\s+id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, file + " repeats an id");
    for (const anchor of ["step-check", "step-solder", "step-flash", "step-load", "step-board", "step-motor", "step-close", "step-receiver-check", "pcb", "bt1", "reed", "swd", "controller", "sw2", "firmware", "report", "collaborate"]) {
      assert.ok(ids.includes(anchor), file + " is missing #" + anchor);
    }
    assert.equal((html.match(/class="tut-step"/g) || []).length, 12, file + " operation count");
    assert.equal((html.match(/data-report-from-step/g) || []).length >= 12, true);
    // Both assembly options are documented as reachable paths.
    assert.match(html, /SW1/);
    assert.match(html, /BT1/);
    assert.match(html, /tag-1to1\.pdf/);
  }
});




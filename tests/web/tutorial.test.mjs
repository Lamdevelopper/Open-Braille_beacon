// SPDX-License-Identifier: GPL-3.0-or-later
// Run: node --test tests/web/tutorial.test.mjs
// Verifies the step model, exact firmware resolution, GitHub drafts and the
// generated bilingual guide without communicating with GitHub or hardware.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  completionState, defaultFirmware, firmwareDescriptor, FIRMWARE_FIELDS,
  githubIssueUrl, githubSearchUrl, issueDraft, parseTutorialState,
  progressScope, stateQuery, TASKS,
} from "../../site/tutorial.js";

const repo = "https://github.com/Lamdevelopper/Open-Braille_beacon";

test("step-by-step is the default; explicit guide, route, step and firmware survive", () => {
  assert.deepEqual(parseTutorialState(""), { device:"tag", route:"full", view:"steps", step:null, fw:null });
  assert.deepEqual(parseTutorialState("?device=tag&route=smt&view=steps&step=tag-reed&fw=tagUpdate"), {
    device:"tag", route:"smt", view:"steps", step:"tag-reed", fw:"tagUpdate",
  });
  assert.deepEqual(parseTutorialState("?device=tag&route=smt&view=guide"), {
    device:"tag", route:"smt", view:"guide", step:null, fw:null,
  });
  assert.deepEqual(parseTutorialState("?device=tag&mode=guide"), {
    device:"tag", route:"full", view:"guide", step:null, fw:null,
  });
  assert.deepEqual(parseTutorialState("?device=tag&route=smt", "#step-solder"), {
    device:"tag", route:"smt", view:"steps", step:"solder", fw:null,
  });
});

test("invalid values cannot escape supported devices, routes, views or firmware kinds", () => {
  assert.deepEqual(parseTutorialState("?device=xiao&route=<script>&view=print&fw=../../secret"), {
    device:"tag", route:"full", view:"steps", step:null, fw:null,
  });
  assert.deepEqual(parseTutorialState("?device=receiver&route=manual&fw=tagFull"), {
    device:"receiver", route:"full", view:"steps", step:null, fw:"tagFull",
  });
  assert.equal(defaultFirmware("tag"), "tagFull");
  assert.equal(defaultFirmware("receiver"), "receiver");
});

test("canonical query omits defaults and round-trips non-default choices", () => {
  const state = { device:"tag", route:"manual", view:"guide", step:"tag-swd", fw:"tagUpdate" };
  const query = stateQuery(state);
  assert.equal(query, "?device=tag&route=manual&view=guide&step=tag-swd&fw=tagUpdate");
  assert.deepEqual(parseTutorialState(query), state);
  assert.equal(stateQuery({ device:"tag", route:"full", view:"steps", step:null, fw:null }), "?device=tag");
  assert.equal(progressScope(state), "tag:manual");
  assert.equal(progressScope({ device:"receiver", route:"full" }), "receiver:full");
});

test("manifest resolves only the requested kind and never substitutes another board", () => {
  const manifest = {
    version:"0.1.0", receiverVersion:"0.1.0",
    tagFull:"obb-tag-0.1.0-full.hex", tagUpdate:"obb-tag-0.1.0-update.bin",
    tagXiao:"obb-tag-xiao-0.1.0.uf2", receiver:"obb-receiver-0.1.0.uf2",
  };
  for (const kind of FIRMWARE_FIELDS) {
    const result = firmwareDescriptor(manifest, kind);
    assert.equal(result.ok, true, kind);
    assert.equal(result.kind, kind);
    assert.equal(result.version, "0.1.0");
    assert.equal(result.file, manifest[kind]);
  }
  assert.deepEqual(firmwareDescriptor({ ...manifest, tagFull: undefined }, "tagFull"), {
    ok:false, kind:"tagFull", reason:"missing-file",
  });
  assert.equal(firmwareDescriptor({ ...manifest, tagFull:"../tag.hex" }, "tagFull").reason, "invalid-file");
  assert.equal(firmwareDescriptor({ ...manifest, receiver:"folder/receiver.uf2" }, "receiver").reason, "invalid-file");
  assert.equal(firmwareDescriptor(manifest, "unknown").reason, "unknown-board");
  assert.equal(firmwareDescriptor(null, "tagFull").reason, "unavailable");
});

test("completion is computed only from the eligible action list", () => {
  assert.deepEqual(completionState(["a","b","c"], ["b","other"]), { count:1, total:3, percent:33 });
  assert.deepEqual(completionState([], []), { count:0, total:0, percent:0 });
});

test("Spanish problem draft includes revision, route, firmware, user fields and review boxes", () => {
  const draft = issueDraft({
    lang:"es", kind:"problem", device:"tag", route:"smt", stepTitle:"Conecta los pads SWD",
    firmwareFile:"obb-tag-0.1.0-full.hex",
    fields: { expected:"Medir 3 V", observed:"No enciende", environment:"Windows, Chrome", measurements:"VDD 2,98 V", evidence:"Dos fotos de J1" },
  });
  assert.equal(draft.title, "[Prueba] Baliza 0.3 · Conecta los pads SWD");
  assert.match(draft.body, /Montaje superficial en fábrica; SW1 y BT1 en casa/);
  assert.match(draft.body, /Firmware seleccionado en la guía: obb-tag-0\.1\.0-full\.hex/);
  assert.match(draft.body, /## Condiciones\nWindows, Chrome/);
  assert.match(draft.body, /No enciende/);
  assert.match(draft.body, /VDD 2,98 V/);
  assert.match(draft.body, /Dos fotos de J1/);
  assert.match(draft.body, /precios privados, datos de contacto y ubicaciones/);
});

test("tasks and receiver reports keep their own context", () => {
  const task = issueDraft({ lang:"en", kind:"task", taskId:"power", device:"tag", route:"full", fields:{} });
  assert.equal(task.title, "[Contribution] Measure power draw and range with the assembled tag");
  assert.match(task.body, /Revision: 0\.3/);
  assert.match(task.body, /No measurement/);
  const receiver = issueDraft({ lang:"en", kind:"problem", device:"receiver", route:"full", stepTitle:"Solder the front parts", firmwareFile:null, fields:{} });
  assert.equal(receiver.title, "[Build test] Clip 0.1 · Solder the front parts");
  assert.equal(Object.keys(TASKS).length, 4);
});

test("report URLs stay encoded GitHub drafts and repository searches", () => {
  const draft = issueDraft({ lang:"es", kind:"problem", device:"tag", route:"manual", stepTitle:"Graba el .hex", fields:{ observed:"A & B? #1\nsegunda línea", evidence:"https://example.test/a?x=1&y=2" } });
  const url = new URL(githubIssueUrl(repo + "/", draft));
  assert.equal(url.origin + url.pathname, repo + "/issues/new");
  assert.equal(url.searchParams.get("title"), draft.title);
  assert.equal(url.searchParams.get("body"), draft.body);
  assert.equal(url.searchParams.has("labels"), false);
  const search = new URL(githubSearchUrl(repo, "tag electrical problem"));
  assert.equal(search.pathname, "/Lamdevelopper/Open-Braille_beacon/issues");
  assert.equal(search.searchParams.get("q"), "is:issue tag electrical problem");
});

test("generated pages hold 26 actions, unique ids and all deep-link anchors", () => {
  for (const file of ["site/build.html", "site/es/build.html"]) {
    const html = fs.readFileSync(new URL("../../" + file, import.meta.url), "utf8");
    assert.ok(!/\{\{|\}\}|\|\|/.test(html), file + " has untranslated template text");
    assert.match(html, /class="tut-app"[^>]+data-view="steps"/);
    const actionBlocks = html.split('<article class="tut-action"').slice(1);
    assert.equal(actionBlocks.length, 26, file + " action count");
    const ids = [...html.matchAll(/\s+id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, file + " repeats an id");
    for (const anchor of ["step-check","step-receive","step-solder","step-flash","step-power","step-case","step-test","step-load","step-board","step-motor","step-close","step-receiver-check","pcb","bt1","reed","swd","enclosure","controller","receiver-board","sw2","motor","receiver-enclosure","firmware","collaborate","report"]) {
      assert.ok(ids.includes(anchor), file + " is missing #" + anchor);
    }
    assert.match(html, /data-fw-dialog/);
    assert.match(html, /data-collab-dialog/);
    assert.match(html, /data-report-preview/);
    assert.match(html, /tut-polarity-map/);
    assert.match(html, /data-step-next/);
    assert.match(html, /tutorial\/parts\/sw1\.webp/);
    assert.match(html, /tag-reed/);
    assert.match(html, /tag-board-smd\.webp/);
    assert.match(html, /tag-board-bare\.webp/);
    assert.match(html, /tutorial\/parts\/rxboard\.webp/);
    assert.match(html, /tutorial\/parts\/braille-button\.webp/);
    assert.ok(!html.includes("data-report-subject-switch"));
  }
  const es = fs.readFileSync(new URL("../../site/es/build.html", import.meta.url), "utf8");
  assert.match(es, /Imprime el plano 1:1/);
  assert.match(es, /interruptor magnético \(SW1\)/);
  assert.match(es, /option value="smt">Superficial<\/option>/);
  assert.match(es, /option value="manual">Manual<\/option>/);
});

test("tutorial styling is Figtree inheritance only and motion honours reduced motion", () => {
  const css = fs.readFileSync(new URL("../../site/tutorial.css", import.meta.url), "utf8");
  assert.ok(css.includes("font-family: inherit"));
  assert.ok(!/font-family:\s*["']?(Inter|Manrope|IBM Plex|JetBrains|ui-monospace)/i.test(css));
  assert.ok(css.includes("prefers-reduced-motion: reduce"));
  assert.ok(css.includes(".tut-reduce"));
  assert.match(css, /\.tut-app \.tut-arrow\.tut-next[^}]+color:\s*#fff/);
  assert.match(css, /\.tut-warning::before[^}]+#b45f06/);
});

test("every animation listed in the manifest has an eligible action and preview pair", () => {
  const manifestPath = new URL("../../site/assets/assembly/manifest.json", import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const js = fs.readFileSync(new URL("../../site/tutorial.js", import.meta.url), "utf8");
  const html = fs.readFileSync(new URL("../../site/build.html", import.meta.url), "utf8");
  assert.equal(Object.keys(manifest).length, 12);
  for (const [id, meta] of Object.entries(manifest)) {
    assert.ok(id.startsWith("tag-") || id.startsWith("receiver-"), id);
    assert.ok(meta.frames >= 2 && meta.width > 0 && meta.height > 0, id);
    assert.ok(html.includes('data-sequence="' + id + '"'), id + " action");
    assert.ok(fs.existsSync(new URL("../../site/assets/tutorial/previews/" + id + "-first.webp", import.meta.url)), id + " first preview");
    assert.ok(fs.existsSync(new URL("../../site/assets/tutorial/previews/" + id + "-seated.webp", import.meta.url)), id + " seated preview");
  }
  assert.match(js, /measureUnion/);
  assert.match(js, /tut-preview/);
  assert.match(js, /createImageBitmap/);
  assert.match(js, /requestAnimationFrame/);
});



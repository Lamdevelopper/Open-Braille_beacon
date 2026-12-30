import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calculateQuote, purchaseRows, quoteCsv, tutorialUrl } from "../../site/purchase-math.js";
import { defaultQuote, exampleQuote, originalPesos, refreshCurrency, TAG_BOM } from "../../site/purchase-data.js";
test("BOM 0.3 matches placement split", () => {
 assert.equal(TAG_BOM.length, 12);
 for (const route of ["full","smt","manual"]) {
  const rows = purchaseRows(route, 5);
  const count = {full:12,smt:10,manual:0}[route];
  assert.equal(rows.components.filter(r=>r.responsibility==="factory").length, count);
  assert.equal(rows.components.filter(r=>r.responsibility==="home").length, 12-count);
 }
});
test("fictional five-beacon SMT quote gives 62.50 and 12.50 USD", () => {
 const result = calculateQuote(exampleQuote());
 assert.equal(result.complete, true);
 assert.equal(result.total, 62.5);
 assert.equal(result.perUnit, 12.5);
 assert.equal(result.pendingCount, 0);
});
test("a fresh quote exposes missing prices instead of inventing totals", () => {
 const result = calculateQuote(defaultQuote("full"));
 assert.equal(result.complete, false);
 assert.ok(result.pendingCount>0);
 assert.equal(result.perUnit, null);
});
test("factory per-unit scope, exchange rate and included services", () => {
 const q=defaultQuote("full"); q.qty=3; q.rate=20; q.factory={amount:10,currency:"USD",scope:"unit",included:false}; q.shipping={amount:999,currency:"MXN",included:true}; q.taxes={amount:10,currency:"USD",included:false}; q.materialsLot={amount:50,currency:"MXN"};
 q.parts["ext:programmer"].owned=true; q.parts["ext:aaa"].owned=true; q.parts["ext:case"].owned=true; q.parts["ext:screws"].owned=true; q.parts["ext:magnet"].owned=true;
 const r=calculateQuote(q);
 assert.equal(r.factory.amount,30); assert.equal(r.taxes.amount,10); assert.equal(r.shipping.amount,0); assert.equal(r.total,42.5); assert.equal(r.perUnit,42.5/3);
});
test("pack minimum changes bought amount without changing needed amount", () => {
 const q=defaultQuote("manual"); q.qty=5; q.materialsLot.amount=null;
 q.parts["part:BT1"].unitPrice=50; q.parts["part:BT1"].minPack=10;
 const r=calculateQuote(q);
 const bt=r.checklist.find(x=>x.key==="part:BT1");
 assert.equal(bt.needed,5); assert.equal(bt.billable,10); assert.equal(bt.amount,500);
});
test("one reusable programmer is counted once", () => {
 const q=defaultQuote("smt"); q.qty=8; q.parts["ext:programmer"].unitPrice=160;
 const r=calculateQuote(q);
 assert.equal(r.checklist.find(x=>x.key==="ext:programmer").needed,1);
 assert.equal(r.checklist.find(x=>x.key==="ext:programmer").billable,1);
});
test("CSV includes current route and escaping", () => {
 const r=calculateQuote(exampleQuote()); const csv=quoteCsv(exampleQuote(),"es",r);
 assert.ok(csv.includes("Referencia")); assert.ok(csv.includes("SW1")); assert.ok(csv.includes("Previsto en fábrica"));
});
test("tutorial keeps route and format", () => {
 assert.equal(tutorialUrl("manual","steps"),"build.html?device=tag&route=manual&mode=steps");
 assert.equal(tutorialUrl("bogus"),"build.html?device=tag&route=full&mode=guide");
});
test("configurator keeps quote controls folded and visible summary complete", () => {
 for (const [file, copy] of [["site/parts.html", "Choose how to make it."], ["site/es/parts.html", "Elige cómo fabricarla."]]) {
  const html = fs.readFileSync(new URL("../../" + file, import.meta.url), "utf8");
  assert.ok(html.includes(copy));
  assert.equal((html.match(/data-route-choice=/g) || []).length, 3);
  for (const id of ["quote-unit", "quote-total", "quote-state", "quote-qty", "quote-details", "parts-quote", "calc-notes"]) {
   assert.ok(html.includes('id="' + id + '"'), file + " missing " + id);
  }
  assert.ok(html.includes("data-parts-list"));
  assert.ok(html.includes("La fábrica debe confirmar las 12 piezas.") || html.includes("The factory must confirm all 12 parts."));
  assert.ok(html.includes("Por cotizar") || html.includes("Quote needed"));
  assert.doesNotMatch(html, /obb-eyebrow|obb-step-mark|>0[123] ·/);
  for (const id of ["quote-details", "parts-quote", "calc-notes"]) {
   assert.match(html, new RegExp('<details id="' + id + '" class="obb-disclosure">'));
  }
 }
});
test("saved peso quotes keep typed amounts and refresh untouched defaults", () => {
 const base=defaultQuote("smt").parts["part:SW1"];
 assert.equal(base.currency,"USD"); assert.equal(base.unitPrice,0.3);
 const old=(unitPrice)=>refreshCurrency({owned:true,unitPrice,currency:"MXN",minPack:1},base,"unitPrice",originalPesos("part:SW1"));
 assert.deepEqual(old(6),{owned:true,unitPrice:0.3,currency:"USD",minPack:1});
 assert.deepEqual(old(9),{owned:true,unitPrice:9,currency:"MXN",minPack:1});
});

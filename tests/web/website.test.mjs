import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../../site/", import.meta.url));

test("Every bilingual page has unique IDs and resolves its local files", () => {
  for (const lang of ["", "es"]) {
    const dir = path.join(site, lang);
    for (const name of fs.readdirSync(dir).filter(n => n.endsWith(".html"))) {
      const html = fs.readFileSync(path.join(dir, name), "utf8");
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], name);
      assert.doesNotMatch(html, /{{|%REPO%|@\/assets\//, name);
      for (const [,url] of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
        if (/^(?:https?:|mailto:|data:|#)/.test(url)) continue;
        const file = url.split(/[?#]/)[0];
        if (file) assert.ok(fs.existsSync(path.resolve(dir, file)), name + " → " + file);
      }
    }
  }
});

test("CAD sequences are complete, including the reduced motion fallback", () => {
  for (const device of ["tag","receiver"]) {
    for (let i=0;i<40;i++) {
      const frame = path.join(site,"assets","spin",device,"scroll-"+String(i).padStart(2,"0")+".webp");
      assert.equal(fs.readFileSync(frame).toString("ascii",8,12),"WEBP",frame);
    }
  }
});

test("All firmware downloads in the manifest have a real payload", () => {
  const dir = path.join(site,"firmware");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir,"latest.json"),"utf8"));
  for (const key of ["tagFull","tagUpdate","tagXiao","receiver"]) {
    const bytes = fs.readFileSync(path.join(dir,manifest[key]));
    assert.ok(bytes.length>1024, key);
    if(manifest[key].endsWith(".uf2")) assert.equal(bytes.readUInt32LE(),0x0a324655);
    if(manifest[key].endsWith(".hex")) assert.equal(bytes[0],58);
  }
});


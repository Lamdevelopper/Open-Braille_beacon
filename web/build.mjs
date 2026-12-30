// Builds the static site: web/pages/*.html -> site/*.html (English) and site/es/*.html (Spanish).
// Text is written as {{English||Español}}, and "@/" points to the root of the site.
// Run: node web/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pesosToUsd } from "../site/purchase-data.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "site");
const read = (name) => fs.readFileSync(path.join(here, name), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const REPO = "https://github.com/Lamdevelopper/Open-Braille_beacon";
const HOME = "https://openbraillesystem.org/";

// In Spanish "braille" is a common noun
const lower = (es) => es.replace(/(?<!Open )Braille/g, "braille");

const translate = (text, lang) =>
  text.replace(/\{\{([\s\S]*?)\|\|([\s\S]*?)\}\}/g, (_, en, es) => (lang === "es" ? lower(es) : en).trim());

// setup.html holds both languages in one file and switches them itself
const both = (text) => text.replace(/\{\{([\s\S]*?)\|\|([\s\S]*?)\}\}/g, (_, en, es) => `<span lang="en">${en}</span><span lang="es">${lower(es)}</span>`);

// Main tasks stay in the bar. The remaining tools live in the footer and in the mobile menu.
const NAV = [
  ["parts", "{{Parts||Piezas}}"],
  ["build", "{{Assembly||Ensamble}}"],
  ["hardware", "{{Specs||Especificaciones}}"],
];
const TOOLS = [
  ["build.html#firmware", "Firmware"],
  ["@/setup.html", "{{Set up||Configurar}}"],
  ["plan.html", "{{Planner||Planificador}}"],
];

const FONTS = `<link rel="preload" href="@/assets/figtree.woff2" as="font" type="font/woff2" crossorigin>`;

const MARK = `<svg class="brand-mark" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22.2" fill="#f2f1ed" stroke="#111"/><g fill="#111"><circle cx="13.7" cy="17.5" r="2"/><circle cx="20" cy="23.6" r="2"/><circle cx="13.7" cy="29.8" r="2"/><circle cx="32.3" cy="17.5" r="2"/><circle cx="32.3" cy="23.6" r="2"/></g></svg>`;

const link = (page) => (page === "setup" ? "@/setup.html" : `${page}.html`);

const header = (page, other) => `<header class="site-header" data-header>
      <a class="brand" href="index.html"${page === "index" ? ' aria-current="page"' : ""}>${MARK}<span class="brand-name"><span>Open</span> <span>Braille</span> <span>Beacon</span></span></a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">{{Menu||Menú}}</button>
      <nav id="primary-nav" class="primary-nav" aria-label="Open Braille Beacon">
        ${NAV.map(([id, label]) => `<a href="${link(id)}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("\n        ")}
        <a class="nav-contribute" href="index.html#contribute">{{Contribute||Colaborar}}</a>
        ${TOOLS.map(([url, label]) => `<a class="nav-extra" href="${url}">${label}</a>`).join("")}
        ${other}
      </nav>
    </header>`;

const footer = `<footer class="site-footer">
      <p>{{This prototype helps locate signs. It cannot detect obstacles or replace a cane, a guide dog or mobility training.||Este prototipo ayuda a localizar letreros. No detecta obstáculos ni sustituye el bastón, el perro guía o el entrenamiento en movilidad.}}</p>
      <div class="foot-grid">
        <nav><strong>{{Build||Fabricar}}</strong><a href="parts.html">{{Parts||Piezas}}</a><a href="build.html">{{Assembly||Ensamble}}</a><a href="hardware.html">{{Specs||Especificaciones}}</a></nav>
        <nav><strong>{{Tools||Herramientas}}</strong>${TOOLS.map(([url, label]) => `<a href="${url}">${label}</a>`).join("")}<a href="${REPO}">GitHub</a></nav>
        <nav><strong>Legal</strong><a href="license.html">{{Licenses||Licencias}}</a><a href="privacy.html">{{Privacy||Privacidad}}</a><a href="terms.html">{{Terms||Términos}}</a><a href="accessibility.html">{{Accessibility||Accesibilidad}}</a></nav>
      </div>
    </footer>`;

function page(name, { title, description, scripts = [], body }) {
  for (const lang of ["en", "es"]) {
    const file = name === "index" ? "" : `${name}.html`;
    const spanish = `${HOME}es/${name}.html`;
    const other = lang === "en" ? `<a href="@/es/${name}.html" class="nav-lang" lang="es" hreflang="es" aria-label="Español">ES</a>` : `<a href="@/${name}.html" class="nav-lang" lang="en" hreflang="en" aria-label="English">EN</a>`;
    const html = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="theme-color" content="#111111">
    <link rel="canonical" href="${lang === "es" ? spanish : HOME + file}">
    <link rel="alternate" hreflang="en" href="${HOME}${file}">
    <link rel="alternate" hreflang="es" href="${spanish}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${HOME}assets/og.jpg">
    <link rel="icon" href="@/assets/icon.svg" type="image/svg+xml">
    ${FONTS}
    <script>document.documentElement.classList.add("js")</script>
    <link rel="stylesheet" href="@/styles.css">
    <link rel="stylesheet" href="@/design.css">
    <script src="@/script.js" defer></script>
${scripts.map((s) => `    <script type="module" src="@/${s}"></script>\n`).join("")}  </head>
  <body>
    <a class="skip-link" href="#main-content">{{Skip to content||Saltar al contenido}}</a>
    ${header(name, other)}
    <main id="main-content" class="page-${name}">
${body}
    </main>
    ${footer}
  </body>
</html>
`;
    const target = path.join(out, lang === "es" ? "es" : "", `${name}.html`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, translate(html, lang).replace(/"@\/setup\.html"/g, lang === "es" ? '"@/setup.html?lang=es"' : '"@/setup.html"').replaceAll("%REPO%", REPO).replaceAll("@/", lang === "es" ? "../" : ""));
  }
}

// --- Pages with their own template. The first lines hold "key: value" pairs. ---
const parts = JSON.parse(read("parts.json"));
// parts.json keeps the price each shop charges, in pesos. The page shows dollars.
const partRows = (stage) =>
  parts[stage]
    .map(({ id, name, url, qty, price, note }) => `<tr>
            <td><label class="check"><input type="checkbox" data-part="${stage}-${id}"${price ? ` data-cost="${pesosToUsd(price * qty)}"` : ""}><span>${name}</span></label>${note ? `<small>${note}</small>` : ""}</td>
            <td class="num">${qty}</td>
            <td class="num">${price ? `$${pesosToUsd(price * qty).toFixed(2)}` : "{{not priced||sin cotizar}}"}</td>
            <td>${url.map(([shop, href]) => (href ? `<a href="${href}">${shop}</a>` : shop)).join(", ")}</td>
          </tr>`)
    .join("\n          ");

for (const file of fs.readdirSync(path.join(here, "pages"))) {
  const source = read(`pages/${file}`);
  const split = source.indexOf("\n---\n");
  const meta = Object.fromEntries(source.slice(0, split).split("\n").map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]));
  page(path.basename(file, ".html"), {
    title: meta.title,
    description: meta.description,
    scripts: meta.scripts ? meta.scripts.split(",").map((s) => s.trim()) : [],
    body: source.slice(split + 5).replace(/%PARTS:(\w+)%/g, (_, stage) => partRows(stage)),
  });
}

// --- Legal pages: plain sections from legal.json ---
const legal = JSON.parse(read("legal.json"));
for (const [name, { title, sections }] of Object.entries(legal)) {
  const both = (v) => `{{${v[0]}||${v[1]}}}`;
  page(name, {
    title: `${both(title)} | Open Braille Beacon`,
    description: both(title),
    body: `      <article class="legal-page">
        <h1>${both(title)}</h1>
${sections.map((s) => `        <section>
          <h2>${both(s.h2)}</h2>
          ${s.body.map(both).join("\n          ")}
        </section>`).join("\n")}
      </article>`,
  });
}

// --- setup.html keeps its own content; only its frame is refreshed ---
const setup = path.join(out, "setup.html");
let html = fs.readFileSync(setup, "utf8");
const eol = html.includes("\r\n") ? "\r\n" : "\n";
html = html.replace(/\r\n/g, "\n")
  .replace(/<header class="site-header"[\s\S]*?<\/header>/, both(header("setup", "")).replace(/\n\s*\n/g, "\n"))
  .replace(/<footer class="site-footer"[\s\S]*?<\/footer>/, both(footer))
  .replaceAll("@/", "");
fs.writeFileSync(setup, html.replace(/\n/g, eol));
console.log("site built");

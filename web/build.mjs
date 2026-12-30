// Builds the static site: web/pages/*.html -> site/*.html (English) and site/es/*.html (Spanish).
// Text is written as {{English||Español}}, and "@/" points to the root of the site.
// Run: node web/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "site");
const read = (name) => fs.readFileSync(path.join(here, name), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const REPO = "https://github.com/Lamdevelopper/Open-Braille_beacon";
const HOME = "https://openbraillesystem.org/";

const translate = (text, lang) =>
  text.replace(/\{\{([\s\S]*?)\|\|([\s\S]*?)\}\}/g, (_, en, es) => (lang === "es" ? es : en).trim());

// setup.html holds both languages in one file and switches them itself
const both = (text) => text.replace(/\{\{([\s\S]*?)\|\|([\s\S]*?)\}\}/g, '<span lang="en">$1</span><span lang="es">$2</span>');

const NAV = [
  ["build", "{{Build||Construir}}"],
  ["parts", "{{Parts||Piezas}}"],
  ["hardware", "{{Hardware||Hardware}}"],
  ["plan", "{{Planner||Planificador}}"],
  ["setup", "{{Set up||Configurar}}"],
];

const MARK = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#fc0"/><g fill="#1d1d1f"><circle cx="12.5" cy="9.5" r="2.3"/><circle cx="19.5" cy="9.5" r="2.3"/><circle cx="12.5" cy="16" r="2.3"/><circle cx="19.5" cy="16" r="2.3"/><circle cx="12.5" cy="22.5" r="2.3"/><circle cx="19.5" cy="22.5" r="2.3"/></g></svg>`;

const link = (page) => (page === "setup" ? "@/setup.html" : `${page}.html`);

const header = (page, other) => `<header class="site-header" data-header>
      <a class="brand" href="index.html"${page === "index" ? ' aria-current="page"' : ""}>${MARK}<span>Open Braille Beacon</span></a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">{{Menu||Menú}}</button>
      <nav id="primary-nav" class="primary-nav" aria-label="Open Braille Beacon">
        ${NAV.map(([id, label]) => `<a href="${link(id)}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("\n        ")}
        ${other}
        <a class="button button-small" href="index.html#contribute">{{Contribute||Colaborar}}</a>
      </nav>
    </header>`;

const footer = `<footer class="site-footer">
      <p>{{An aid for finding signs, not certified indoor navigation. It does not replace a cane, a guide dog, mobility training or your own judgment.||Una ayuda para encontrar letreros, no navegación interior certificada. No sustituye el bastón, el perro guía, el entrenamiento en movilidad ni tu propio criterio.}}</p>
      <nav aria-label="Legal">
        <a href="${REPO}">GitHub</a>
        <a href="license.html">{{Licenses||Licencias}}</a>
        <a href="privacy.html">{{Privacy||Privacidad}}</a>
        <a href="terms.html">{{Terms||Términos}}</a>
        <a href="accessibility.html">{{Accessibility||Accesibilidad}}</a>
      </nav>
    </footer>`;

function page(name, { title, description, scripts = [], body }) {
  for (const lang of ["en", "es"]) {
    const file = name === "index" ? "" : `${name}.html`;
    const spanish = `${HOME}es/${name}.html`;
    const other = lang === "en" ? `<a href="@/es/${name}.html" lang="es" hreflang="es">Español</a>` : `<a href="@/${name}.html" lang="en" hreflang="en">English</a>`;
    const html = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="theme-color" content="#f5f5f7">
    <link rel="canonical" href="${lang === "es" ? spanish : HOME + file}">
    <link rel="alternate" hreflang="en" href="${HOME}${file}">
    <link rel="alternate" hreflang="es" href="${spanish}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${HOME}assets/og.jpg">
    <link rel="icon" href="@/assets/icon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="@/styles.css">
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
const money = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const partRows = (stage) =>
  parts[stage]
    .map(({ id, name, url, qty, price, note }) => `<tr>
            <td><label class="check"><input type="checkbox" data-part="${stage}-${id}"${price ? ` data-cost="${price * qty}"` : ""}><span>${name}</span></label>${note ? `<small>${note}</small>` : ""}</td>
            <td class="num">${qty}</td>
            <td class="num">${price ? `$${money(price * qty)}` : "{{not priced||sin cotizar}}"}</td>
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
  .replace(/ *<link[^>]*fonts\.g[^>]*>\n/g, "")
  .replace(/<header class="site-header"[\s\S]*?<\/header>/, both(header("setup", "")).replace(/\n\s*\n/g, "\n"))
  .replace(/<footer class="site-footer"[\s\S]*?<\/footer>/, both(footer))
  .replaceAll("@/", "");
fs.writeFileSync(setup, html.replace(/\n/g, eol));
console.log("site built");

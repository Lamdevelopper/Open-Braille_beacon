// Configurador de compra de la baliza y lista breve del receptor.
// La cotización se guarda en localStorage (obb-purchase-v2). Los cálculos
// viven en purchase-math.js y las transiciones respetan movimiento reducido.
import {
  FACTORY_LABELS, defaultQuote, exampleQuote, normalizeRoute, originalPesos, refreshCurrency,
} from "./purchase-data.js";
import { calculateQuote, quoteCsv, tutorialUrl } from "./purchase-math.js";
import { tagCost } from "./planner-math.js";

const PURCHASE_KEY = "obb-purchase-v2";
const LEGACY_KEY = "obb-parts";
const lang = document.documentElement.lang === "es" ? "es" : "en";
const t = (en, es) => (lang === "es" ? es : en);
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const EASE_OUT = "cubic-bezier(.23, 1, .32, 1)";

function numberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function money(value) {
  const amount = new Intl.NumberFormat(lang === "es" ? "es-MX" : "en-US", {
    style: "currency", currency: "USD", currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
  return amount + " USD"; // un signo de pesos solo es ambiguo en México
}

function clone(value) {
  return typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

/** Conserva campos nuevos al leer una cotización guardada por una versión anterior. */
function hydrateQuote(saved, selectedRoute) {
  const base = defaultQuote(selectedRoute);
  if (!saved || typeof saved !== "object") return base;
  const value = {
    ...base,
    route: selectedRoute,
    qty: Math.min(500, Math.max(1, Math.floor(Number(saved.qty) || 1))),
    rate: Number(saved.rate) > 0 ? Number(saved.rate) : base.rate,
    quotedOn: typeof saved.quotedOn === "string" ? saved.quotedOn : null,
    factory: { ...base.factory, ...refreshCurrency(saved.factory ?? {}, base.factory, "amount") },
    shipping: { ...base.shipping, ...refreshCurrency(saved.shipping ?? {}, base.shipping, "amount") },
    taxes: { ...base.taxes, ...refreshCurrency(saved.taxes ?? {}, base.taxes, "amount") },
    materialsLot: { ...base.materialsLot, ...refreshCurrency(saved.materialsLot ?? {}, base.materialsLot, "amount") },
    parts: { ...base.parts },
    example: Boolean(saved.example),
  };
  for (const key of Object.keys(base.parts)) {
    if (saved.parts?.[key]) value.parts[key] = { ...base.parts[key], ...refreshCurrency(saved.parts[key], base.parts[key], "unitPrice", originalPesos(key)) };
  }
  return value;
}

let savedStore = { version: 2, activeRoute: "full", quotes: {} };
try {
  const raw = JSON.parse(localStorage.getItem(PURCHASE_KEY) || "null");
  if (raw && raw.version === 2 && typeof raw.quotes === "object") savedStore = raw;
} catch { /* El navegador puede bloquear el almacenamiento. */ }

const params = new URLSearchParams(window.location.search);
let route = normalizeRoute(params.get("route") || savedStore.activeRoute);
let quote = hydrateQuote(savedStore.quotes?.[route], route);
if (numberOrNull(params.get("qty")) !== null && Number(params.get("qty")) >= 1) {
  quote.qty = Math.min(500, Math.floor(Number(params.get("qty"))));
}
let computed = calculateQuote(quote);

function persist() {
  savedStore = { version: 2, activeRoute: route, quotes: { ...savedStore.quotes, [route]: quote } };
  try { localStorage.setItem(PURCHASE_KEY, JSON.stringify(savedStore)); } catch { /* modo privado */ }
}

function emitChange() {
  computed = calculateQuote(quote);
  const detail = { route, qty: quote.qty, state: clone(quote), computed: clone(computed) };
  document.dispatchEvent(new CustomEvent("obb-quote-change", { detail }));
}

function updateUrl(replace = false) {
  const next = new URL(window.location.href);
  next.searchParams.set("route", route);
  if (quote.qty !== 1) next.searchParams.set("qty", String(quote.qty));
  else next.searchParams.delete("qty");
  window.history[replace ? "replaceState" : "pushState"]({ route, qty: quote.qty }, "", next);
}

function selectRoute(nextRoute, updateHistory = true) {
  route = normalizeRoute(nextRoute);
  quote = hydrateQuote(savedStore.quotes?.[route], route);
  persist();
  if (updateHistory) updateUrl();
  renderAll(true);
}

function renderRouteState() {
  for (const button of $$("[data-route-choice]")) {
    button.setAttribute("aria-pressed", String(button.dataset.routeChoice === route));
  }
  for (const note of $$("[data-route-note]")) note.hidden = note.dataset.routeNote !== route;
  const build = $("[data-route-build]");
  if (build) build.href = tutorialUrl(route, "guide");
  const download = $("[data-route-download]");
  if (download) download.href = (lang === "es" ? "../" : "./") + "fabrication/" + route + ".zip";
  for (const link of $$("[data-tutorial]")) link.href = tutorialUrl(route, link.dataset.tutorial);
  const label = $("[data-factory-label]");
  if (label) label.textContent = t(FACTORY_LABELS[route].en, FACTORY_LABELS[route].es);
  const meta = $("[data-parts-meta]");
  if (meta) {
    meta.textContent = quote.qty === 1
      ? t("1 tag", "1 baliza")
      : t(quote.qty + " tags", quote.qty + " balizas");
  }
  const covered = $("[data-factory-covered]");
  if (covered) {
    covered.replaceChildren();
    for (const part of computed.factoryComponents) {
      const link = document.createElement("a");
      link.href = "#" + part.ref;
      link.textContent = part.ref;
      const detail = document.createElement("span");
      detail.textContent = " · " + part.mpn;
      link.append(detail);
      covered.append(link);
    }
    if (!computed.factoryComponents.length) {
      covered.textContent = t("None. Bare PCB only.", "Ninguna. Solo la PCB desnuda.");
    }
  }
  document.documentElement.dataset.route = route;
  document.documentElement.dataset.beacons = String(quote.qty);
  document.documentElement.dataset.quoteStatus = computed.complete ? "complete" : "pending";
}

function renderFormValues() {
  $("#quote-qty").value = String(quote.qty);
  $("#exchange-rate").value = String(quote.rate);
  $("#quoted-on").value = quote.quotedOn || "";
  for (const prefix of ["factory", "shipping", "taxes"]) {
    $("#" + prefix + "-amount").value = quote[prefix].amount === null ? "" : String(quote[prefix].amount);
    $("#" + prefix + "-currency").value = quote[prefix].currency;
  }
  $("#factory-scope").value = quote.factory.scope;
  $("#shipping-included").checked = quote.shipping.included;
  $("#taxes-included").checked = quote.taxes.included;
  $("#shipping-amount").disabled = quote.shipping.included;
  $("#shipping-currency").disabled = quote.shipping.included;
  $("#taxes-amount").disabled = quote.taxes.included;
  $("#taxes-currency").disabled = quote.taxes.included;
  const hasLot = quote.materialsLot.amount !== null;
  $("#materials-lot-toggle").checked = hasLot;
  $("#materials-lot-amount").value = hasLot ? String(quote.materialsLot.amount) : "";
  $("#materials-lot-amount").disabled = !hasLot;
  $("#materials-lot-currency").value = quote.materialsLot.currency;
  $("#materials-lot-currency").disabled = !hasLot;
  $("#example-note").hidden = !quote.example;
}

/** Crea las filas editables del panel plegable de precios. */
function renderBuyRows() {
  const body = $("[data-buy-rows]");
  body.replaceChildren();
  for (const row of computed.checklist) {
    const stored = quote.parts[row.key];
    const tr = document.createElement("tr");
    tr.dataset.buyKey = row.key;
    tr.classList.toggle("is-owned", row.owned);
    const partName = row.kind === "component" ? row.ref : row.name[lang];

    const ownedCell = document.createElement("td");
    const owned = document.createElement("input");
    owned.type = "checkbox";
    owned.dataset.owned = row.key;
    owned.checked = row.owned;
    owned.setAttribute("aria-label", t("Already own", "Ya tengo") + " " + partName);
    ownedCell.append(owned);

    const nameCell = document.createElement("td");
    const strong = document.createElement("strong");
    strong.textContent = row.name[lang];
    const small = document.createElement("small");
    small.textContent = row.kind === "component"
      ? row.ref + " · " + row.value + " · " + row.mpn
      : row.spec[lang];
    nameCell.append(strong, small);

    const needCell = document.createElement("td");
    needCell.className = "num";
    needCell.dataset.neededFor = row.key;
    needCell.textContent = String(row.needed);

    const minCell = document.createElement("td");
    const min = document.createElement("input");
    min.type = "number";
    min.min = "1";
    min.step = "1";
    min.inputMode = "numeric";
    min.dataset.minPack = row.key;
    min.value = String(stored.minPack ?? row.minPack ?? 1);
    min.disabled = row.owned || Boolean(row.reusable);
    min.setAttribute("aria-label", t("Pack minimum for", "Mínimo de compra para") + " " + partName);
    minCell.append(min);

    const priceCell = document.createElement("td");
    const priceWrap = document.createElement("div");
    priceWrap.className = "obb-price-field";
    const price = document.createElement("input");
    price.type = "number";
    price.min = "0";
    price.step = "any";
    price.inputMode = "decimal";
    price.dataset.price = row.key;
    price.value = stored.unitPrice === null || stored.unitPrice === undefined ? "" : String(stored.unitPrice);
    price.placeholder = t("Quote needed", "Por cotizar");
    price.disabled = row.owned;
    price.setAttribute("aria-label", t("Unit price for", "Precio unitario de") + " " + partName);
    const currency = document.createElement("select");
    currency.dataset.currency = row.key;
    currency.setAttribute("aria-label", t("Currency for", "Moneda para") + " " + partName);
    for (const code of ["USD", "MXN"]) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = code;
      currency.append(option);
    }
    currency.value = stored.currency ?? "USD";
    currency.disabled = row.owned;
    priceWrap.append(price, currency);
    priceCell.append(priceWrap);
    tr.append(ownedCell, nameCell, needCell, minCell, priceCell);
    body.append(tr);
  }
}

function externalBadge(row) {
  return row.badge?.[lang] || row.name[lang].slice(0, 6);
}

function supplierFor(row) {
  return row.suppliedByFactory
    ? { label: t("Factory", "Fábrica"), className: "obb-supplier-factory" }
    : { label: t("You", "Tú"), className: "obb-supplier-home" };
}

function priceFor(row) {
  if (row.suppliedByFactory) {
    return computed.factory.pending
      ? { label: t("Quote needed", "Por cotizar"), className: "is-pending" }
      : { label: t("Included", "Incluida"), className: "is-included" };
  }
  if (row.owned) return { label: t("Already owned", "Ya lo tienes"), className: "is-pending" };
  if (computed.materials.fromLot) return { label: t("In batch total", "En total del lote"), className: "is-included" };
  if (row.pending) return { label: t("Quote needed", "Por cotizar"), className: "is-pending" };
  return { label: money(row.amount), className: "" };
}

function makePartsGroup(key, label, count, fragment) {
  const item = document.createElement("li");
  item.className = "obb-parts-group";
  item.dataset.groupKey = key;
  const heading = document.createElement("strong");
  heading.textContent = label;
  const quantity = document.createElement("span");
  quantity.textContent = count + " " + t(count === 1 ? "part" : "parts", count === 1 ? "pieza" : "piezas");
  item.append(heading, quantity);
  fragment.append(item);
}

function makePartRow(row, fragment) {
  const item = document.createElement("li");
  item.className = "obb-part-row";
  item.dataset.partKey = row.key;
  if (row.kind === "component") item.id = row.ref;
  else if (row.kind === "external") item.id = row.key.replace("ext:", "");

  const main = document.createElement("span");
  main.className = "obb-part-main";
  const badge = document.createElement("span");
  badge.className = "obb-part-badge";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = row.kind === "component" ? row.ref : externalBadge(row);
  const name = document.createElement("span");
  name.className = "obb-part-name";
  const strong = document.createElement("strong");
  strong.textContent = row.name[lang];
  const small = document.createElement("small");
  small.textContent = row.kind === "component"
    ? row.value + " · " + row.mpn
    : row.spec[lang];
  name.append(strong, small);
  main.append(badge, name);

  const qty = document.createElement("span");
  qty.className = "obb-part-qty";
  qty.dataset.label = t("Qty", "Cant.");
  qty.textContent = String(row.needed);

  const supplier = document.createElement("span");
  supplier.className = "obb-part-supplier";
  supplier.dataset.label = t("Supplied by", "Suministra");
  const supplierInfo = supplierFor(row);
  const supplierPill = document.createElement("span");
  supplierPill.className = "obb-supplier " + supplierInfo.className;
  supplierPill.textContent = supplierInfo.label;
  supplier.append(supplierPill);

  const price = document.createElement("span");
  price.className = "obb-part-price";
  price.dataset.label = t("Price", "Importe");
  const priceInfo = priceFor(row);
  if (priceInfo.className) price.classList.add(priceInfo.className);
  price.textContent = priceInfo.label;
  item.append(main, qty, supplier, price);
  fragment.append(item);
}

/** FLIP sobre nodos estables. Al interrumpir, mide la posición visible actual y reinicia allí. */
function renderPartsList(animateParts = false) {
  const list = $("[data-parts-list]");
  if (!list) return;
  const previous = new Map();
  if (animateParts && list.children.length) {
    for (const child of list.children) {
      const key = child.dataset.partKey || child.dataset.groupKey;
      if (key) previous.set(key, { top: child.getBoundingClientRect().top, node: child });
    }
    for (const old of previous.values()) {
      for (const animation of old.node.getAnimations()) animation.cancel();
    }
  }

  const fragment = document.createDocumentFragment();
  const factoryRows = computed.factoryComponents.map((part) => ({
    ...part, key: "part:" + part.ref, kind: "component", needed: computed.batch, suppliedByFactory: true,
  }));
  const homeRows = computed.checklist.map((row) => ({
    ...row, suppliedByFactory: false, needed: row.owned && row.reusable ? 0 : row.needed,
  }));
  if (factoryRows.length) {
    makePartsGroup("group:factory", t("Factory", "Fábrica"), factoryRows.length, fragment);
    for (const row of factoryRows) makePartRow(row, fragment);
  }
  makePartsGroup("group:home", t("You", "Tú"), homeRows.length, fragment);
  for (const row of homeRows) makePartRow(row, fragment);
  list.replaceChildren(fragment);

  if (!animateParts || !previous.size || typeof Element.prototype.animate !== "function") return;
  for (const child of list.children) {
    const key = child.dataset.partKey || child.dataset.groupKey;
    const old = previous.get(key);
    if (!old) {
      child.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reducedMotion.matches ? 120 : 180, easing: "ease-out" });
      continue;
    }
    if (reducedMotion.matches) {
      child.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
      continue;
    }
    const delta = old.top - child.getBoundingClientRect().top;
    if (Math.abs(delta) > 0.5) {
      child.animate(
        [{ transform: "translateY(" + delta + "px)" }, { transform: "translateY(0)" }],
        { duration: 260, easing: EASE_OUT },
      );
    }
  }
}

/** Cambia un importe con dos capas opuestas para evitar un salto visual. */
function crossfadeText(element, next) {
  if (!element || element.textContent === next) return;
  const wrap = element.closest(".obb-number-wrap");
  if (!wrap || typeof Element.prototype.animate !== "function") {
    element.textContent = next;
    return;
  }
  for (const animation of element.getAnimations()) animation.cancel();
  for (const ghost of $$(".obb-number-ghost", wrap)) ghost.remove();
  const style = getComputedStyle(element);
  const ghost = document.createElement("span");
  ghost.className = "obb-number-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = element.textContent;
  ghost.style.fontSize = style.fontSize;
  ghost.style.fontWeight = style.fontWeight;
  ghost.style.lineHeight = style.lineHeight;
  ghost.style.letterSpacing = style.letterSpacing;
  ghost.style.fontVariantNumeric = style.fontVariantNumeric;
  wrap.append(ghost);
  element.textContent = next;
  const duration = reducedMotion.matches ? 100 : 140;
  const options = { duration, easing: "ease-out" };
  const outgoing = ghost.animate([{ opacity: 1 }, { opacity: 0 }], options);
  element.animate([{ opacity: 0 }, { opacity: 1 }], options);
  outgoing.finished.then(() => ghost.remove()).catch(() => {});
}

function renderSummary() {
  const unit = $("#quote-unit");
  // Until every quote is in, show the planner's estimate and say so. It never enters the batch sum.
  const unitText = computed.complete ? money(computed.perUnit) : "≈ " + money(Math.round(tagCost(computed.batch).board / computed.batch));
  $("#quote-unit-label").textContent = computed.complete ? t("Per tag", "Por baliza") : t("Per tag, estimated", "Por baliza, estimado");
  // An incomplete sum must never read as the final price.
  $("#quote-total-label").textContent = computed.complete ? t("Batch total", "Total del lote") : t("Batch subtotal so far", "Subtotal del lote");
  const total = $("#quote-total");
  if (!summaryRendered) {
    unit.textContent = unitText;
    total.textContent = money(computed.total);
    summaryRendered = true;
  } else {
    crossfadeText(unit, unitText);
    crossfadeText(total, money(computed.total));
  }
  const state = $("#quote-state");
  state.classList.toggle("is-complete", computed.complete);
  const pending = computed.pendingCount === 1
    ? t("1 quote pending", "Falta 1 cotización")
    : t(computed.pendingCount + " quotes pending", "Faltan " + computed.pendingCount + " cotizaciones");
  state.textContent = computed.complete
    ? t("Calculation complete. Quoted costs only.", "Cálculo completo solo con importes cotizados.")
    : route === "manual"
      ? pending
      : t("Estimate without factory assembly. ", "Estimado sin el montaje de fábrica. ") + pending;
}

let summaryRendered = false;

function refreshTotals() {
  computed = calculateQuote(quote);
  renderRouteState();
  renderPartsList(false);
  renderSummary();
  persist();
  emitChange();
}

function renderAll(animateParts = false) {
  computed = calculateQuote(quote);
  renderRouteState();
  renderFormValues();
  renderBuyRows();
  renderPartsList(animateParts);
  renderSummary();
  persist();
  emitChange();
}

function ensurePart(key) {
  if (!quote.parts[key]) quote.parts[key] = { owned: false, unitPrice: null, currency: "USD", minPack: 1 };
  return quote.parts[key];
}

function updateQuantity(input) {
  const requested = Math.floor(Number(input.value) || 1);
  const value = Math.min(500, Math.max(1, requested));
  if (requested > 500) input.value = String(value);
  quote.qty = value;
  computed = calculateQuote(quote);
  renderRouteState();
  renderBuyRows();
  renderPartsList(false);
  renderSummary();
  persist();
  updateUrl(true);
  emitChange();
}

function bindQuoteControls() {
  for (const button of $$("[data-route-choice]")) {
    button.addEventListener("click", () => selectRoute(button.dataset.routeChoice));
  }
  const qtyInput = $("#quote-qty");
  qtyInput.addEventListener("input", (event) => updateQuantity(event.target));
  qtyInput.addEventListener("blur", () => { qtyInput.value = String(quote.qty); });
  for (const button of $$("[data-qty-step]")) {
    button.addEventListener("click", () => {
      const next = Math.min(500, Math.max(1, quote.qty + Number(button.dataset.qtyStep)));
      qtyInput.value = String(next);
      updateQuantity(qtyInput);
    });
  }
  $("#exchange-rate").addEventListener("input", (event) => {
    if (Number(event.target.value) > 0) quote.rate = Number(event.target.value);
    refreshTotals();
  });
  $("#exchange-rate").addEventListener("blur", () => { $("#exchange-rate").value = String(quote.rate); });
  $("#quoted-on").addEventListener("change", (event) => {
    quote.quotedOn = event.target.value || null;
    persist();
    emitChange();
  });
  for (const prefix of ["factory", "shipping", "taxes"]) {
    $("#" + prefix + "-amount").addEventListener("input", (event) => {
      quote[prefix].amount = numberOrNull(event.target.value);
      refreshTotals();
    });
    $("#" + prefix + "-currency").addEventListener("change", (event) => {
      quote[prefix].currency = event.target.value;
      refreshTotals();
    });
  }
  $("#factory-scope").addEventListener("change", (event) => {
    quote.factory.scope = event.target.value;
    refreshTotals();
  });
  for (const prefix of ["shipping", "taxes"]) {
    $("#" + prefix + "-included").addEventListener("change", (event) => {
      quote[prefix].included = event.target.checked;
      $("#" + prefix + "-amount").disabled = event.target.checked;
      $("#" + prefix + "-currency").disabled = event.target.checked;
      refreshTotals();
    });
  }
  $("#materials-lot-toggle").addEventListener("change", (event) => {
    quote.materialsLot.amount = event.target.checked
      ? (numberOrNull($("#materials-lot-amount").value) ?? 0)
      : null;
    renderFormValues();
    refreshTotals();
  });
  $("#materials-lot-amount").addEventListener("input", (event) => {
    quote.materialsLot.amount = numberOrNull(event.target.value);
    refreshTotals();
  });
  $("#materials-lot-currency").addEventListener("change", (event) => {
    quote.materialsLot.currency = event.target.value;
    refreshTotals();
  });
  const buyBody = $("[data-buy-rows]");
  buyBody.addEventListener("change", (event) => {
    const { owned, price, currency, minPack } = event.target.dataset;
    const key = owned || price || currency || minPack;
    if (!key) return;
    const entry = ensurePart(key);
    if (owned) entry.owned = event.target.checked;
    else if (currency) entry.currency = event.target.value;
    else if (minPack) entry.minPack = Math.max(1, Math.floor(Number(event.target.value) || 1));
    else if (price) entry.unitPrice = numberOrNull(event.target.value);
    if (owned || currency) {
      computed = calculateQuote(quote);
      renderBuyRows();
      renderPartsList(false);
      renderSummary();
      persist();
      emitChange();
      return;
    }
    refreshTotals();
  });
  buyBody.addEventListener("input", (event) => {
    const { price, minPack } = event.target.dataset;
    if (!price && !minPack) return;
    const key = price || minPack;
    const entry = ensurePart(key);
    if (price) entry.unitPrice = numberOrNull(event.target.value);
    else entry.minPack = Math.max(1, Math.floor(Number(event.target.value) || 1));
    computed = calculateQuote(quote);
    for (const cell of $$("[data-needed-for]")) {
      const row = computed.checklist.find((item) => item.key === cell.dataset.neededFor);
      cell.textContent = String(row?.needed ?? "");
    }
    renderPartsList(false);
    renderSummary();
    persist();
    emitChange();
  });
  $("#quote-example").addEventListener("click", () => {
    route = "smt";
    quote = exampleQuote();
    quote.example = true;
    savedStore = { version: 2, activeRoute: route, quotes: { ...savedStore.quotes, smt: quote } };
    updateUrl();
    renderAll(true);
    if (!reducedMotion.matches) $("#quote").scrollIntoView({ block: "start", behavior: "smooth" });
  });
  $("#quote-reset").addEventListener("click", () => {
    quote = defaultQuote(route);
    renderAll(true);
    $("#factory-amount").focus();
  });
  $("#quote-print").addEventListener("click", () => window.print());
  $("#quote-csv").addEventListener("click", () => {
    const blob = new Blob([quoteCsv(quote, lang, computed)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "open-braille-beacon-" + route + "-x" + quote.qty + ".csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  });
}

function revealHashTarget() {
  if (!window.location.hash) return;
  const raw = decodeURIComponent(window.location.hash.slice(1));
  const target = document.getElementById(raw);
  if (!target) return;
  const opened = [];
  const openAncestors = (node) => {
    let current = node;
    while (current && current !== document) {
      if (current.tagName === "DETAILS") {
        current.classList.add("is-revealing");
        current.open = true;
        opened.push(current);
      }
      current = current.parentElement;
    }
  };
  openAncestors(target);
  requestAnimationFrame(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    target.scrollIntoView({ block: "start" });
    root.style.scrollBehavior = previous;
    requestAnimationFrame(() => opened.forEach((item) => item.classList.remove("is-revealing")));
  });
}

function setupPurchase() {
  if (!$("#quote")) return;
  bindQuoteControls();
  for (const link of $$(".nav-lang")) link.href += window.location.search + window.location.hash;
  renderAll(false);
  window.obbPurchase = {
    getState: () => ({ route, qty: quote.qty, state: clone(quote), computed: clone(computed) }),
    getComputed: () => clone(computed),
    selectRoute,
    calculateQuote,
    exampleQuote,
  };
  if (params.get("device") === "receiver" && !window.location.hash) {
    requestAnimationFrame(() => $("#receiver")?.scrollIntoView({ block: "start" }));
  }
  revealHashTarget();
}

/** Conserva las listas del prototipo y del receptor con su propia clave local. */
function setupLegacyLists() {
  const boxes = $$("[data-part]");
  if (!boxes.length) return;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(LEGACY_KEY)) ?? []; } catch { /* modo privado */ }
  for (const box of boxes) {
    box.checked = saved.includes(box.dataset.part);
    const piece = box.dataset.part.replace(/^[a-z]+-/, "");
    const row = box.closest("tr");
    const stage = box.closest("[data-stage]")?.dataset.stage;
    if (row && stage === "receiver") {
      row.id = "receiver-" + (piece === "petg" ? "case" : piece);
      if (["battery", "motor", "pcb", "smd"].includes(piece)) {
        const alias = document.createElement("span");
        alias.id = piece;
        alias.className = "visually-hidden";
        box.closest("td")?.prepend(alias);
      }
    }
  }
  function update() {
    for (const stage of $$("[data-stage]")) {
      let left = 0;
      for (const box of $$("[data-part]", stage)) {
        if (!box.checked) left += Number(box.dataset.cost ?? 0);
      }
      stage.querySelector("[data-total]").textContent = money(Math.round(left * 100) / 100);
    }
    try {
      localStorage.setItem(LEGACY_KEY, JSON.stringify(boxes.filter((box) => box.checked).map((box) => box.dataset.part)));
    } catch { /* modo privado */ }
  }
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-part]")) update();
  });
  update();
}

setupLegacyLists();
setupPurchase();

// Cálculos puros de la cotización. No leen el DOM ni guardan estado: las mismas
// reglas sirven a la página y a las pruebas de cantidades y costos por lote.
import { EXTERNAL_ITEMS, TAG_BOM, normalizeRoute, responsibility, rulesFor } from "./purchase-data.js";

const finite = (value) => value !== null && value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
const amount = (value) => (finite(value) ? Number(value) : null);
// Todos los totales se calculan en USD. `rate` son los pesos por dólar.
const rateFor = (currency, rate) => (currency === "MXN" ? (Number(rate) > 0 ? 1 / Number(rate) : 0) : 1);

function rowCost(row, rate, batch, perUnit) {
  const entry = row.quote ?? {};
  const needed = perUnit > 0 ? perUnit * batch : row.fixed;
  const minimum = Math.max(1, Number(entry.minPack) || 1);
  const billable = entry.owned ? 0 : Math.max(needed, minimum);
  const unitPrice = amount(entry.unitPrice);
  const pending = !entry.owned && unitPrice === null;
  return {
    ...row,
    needed,
    billable,
    owned: Boolean(entry.owned),
    unitPrice,
    pending,
    amount: pending || entry.owned ? 0 : billable * unitPrice * rateFor(entry.currency, rate),
  };
}

function componentCost(row, quote, rate, batch) {
  return rowCost({ ...row, quote: quote.parts?.[row.key] }, rate, batch, 1);
}

/** Devuelve filas con responsable y cantidades; útil para pintar la lista y exportarla. */
export function purchaseRows(route, batch = 1) {
  const routeId = normalizeRoute(route);
  const safeBatch = Math.max(1, Math.floor(Number(batch) || 1));
  const components = TAG_BOM.map((item) => ({
    key: `part:${item.ref}`,
    kind: "component",
    ...item,
    responsibility: responsibility(item.ref, routeId),
    perUnit: 1,
    fixed: 0,
  }));
  const external = EXTERNAL_ITEMS.filter((item) => !item.routes || item.routes.includes(routeId)).map((item) => ({
    key: item.id,
    kind: "external",
    ...item,
    responsibility: item.reusable ? "reusable" : "home",
  }));
  return { route: routeId, batch: safeBatch, components, external };
}

/** Calcula el desembolso del lote y el costo unitario; el resultado está en USD y los importes en MXN usan `rate`. */
export function calculateQuote(input) {
  const route = normalizeRoute(input.route);
  const batch = Math.max(1, Math.floor(Number(input.qty) || 1));
  const rate = Number(input.rate) > 0 ? Number(input.rate) : 0;
  const { components, external } = purchaseRows(route, batch);
  const factoryAmount = amount(input.factory?.amount);
  const factoryQuantity = input.factory?.scope === "unit" ? batch : 1;
  const factoryTotal = factoryAmount === null ? null : factoryAmount * rateFor(input.factory?.currency, rate) * factoryQuantity;

  const factoryComponents = components.filter((row) => row.responsibility === "factory");
  const homeComponents = components
    .filter((row) => row.responsibility === "home")
    .map((row) => ({ ...row, ...componentCost(row, input, rate, batch), key: row.key }));
  const externalRows = external
    .map((row) => ({ ...row, ...rowCost({ ...row, quote: input.parts?.[row.key] }, rate, batch, row.qty), key: row.key }));
  const checklist = [...homeComponents, ...externalRows];

  const materialsOverride = amount(input.materialsLot?.amount);
  const useMaterialsLot = materialsOverride !== null;
  const detailTotal = checklist.reduce((sum, row) => sum + (row.pending ? 0 : row.amount), 0);
  const materialsTotal = useMaterialsLot ? materialsOverride * rateFor(input.materialsLot?.currency, rate) : detailTotal;
  const materialsPending = useMaterialsLot ? false : checklist.some((row) => row.pending);

  const service = (value, label) => {
    if (value?.included) return { label, included: true, pending: false, amount: 0 };
    const entered = amount(value?.amount);
    return { label, included: false, pending: entered === null, amount: entered === null ? 0 : entered * rateFor(value?.currency, rate) };
  };
  const shipping = service(input.shipping, "shipping");
  const taxes = service(input.taxes, "taxes");
  const pendingCount = [factoryAmount === null, materialsPending, shipping.pending, taxes.pending].filter(Boolean).length;
  const total = (factoryTotal ?? 0) + materialsTotal + shipping.amount + taxes.amount;
  return {
    route, batch, rate, rules: rulesFor(route), factoryComponents, checklist,
    factory: { label: { en: "Factory quote", es: "Cotización de fábrica" }, pending: factoryAmount === null, amount: factoryTotal ?? 0, entered: factoryAmount, currency: input.factory?.currency ?? "USD", scope: input.factory?.scope ?? "lot" },
    materials: { total: materialsTotal, pending: materialsPending, fromLot: useMaterialsLot, detailTotal, entered: materialsOverride, currency: input.materialsLot?.currency ?? "USD" },
    shipping, taxes, pendingCount, complete: pendingCount === 0, total, perUnit: pendingCount === 0 ? total / batch : null,
  };
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Lista filtrada para imprenta o compra: incluye cobertura de fábrica y trabajo en casa. */
export function quoteCsv(quote, lang = "en", computed = calculateQuote(quote)) {
  const name = (value) => (lang === "es" ? value?.es : value?.en) ?? "";
  const headers = lang === "es"
    ? ["Referencia", "Pieza", "Valor", "Fabricante", "MPN", "Cantidad por baliza", "Necesarias en el lote", "Mínimo de compra", "Comprar", "Responsable", "Precio unitario", "Moneda", "Estado", "Fuente"]
    : ["Reference", "Part", "Value", "Manufacturer", "MPN", "Qty per tag", "Needed in batch", "Pack minimum", "Buy", "Responsibility", "Unit price", "Currency", "Status", "Source"];
  const lines = [headers];
  for (const row of computed.checklist) {
    const stored = quote.parts?.[row.key] ?? {};
    const status = row.owned
      ? (lang === "es" ? "Ya lo tengo" : "Already owned")
      : computed.materials.fromLot
        ? (lang === "es" ? "Incluido en el total del lote" : "Covered by the batch total")
      : row.pending
        ? (lang === "es" ? "Por cotizar" : "Quote needed")
        : (lang === "es" ? "Cotizado" : "Quoted");
    const description = row.kind === "component" ? row.value : name(row.spec);
    const manufacturer = row.manufacturer ?? "";
    const mpn = row.mpn ?? "";
    const perUnit = row.kind === "component" ? 1 : row.fixed ? 0 : row.qty;
    const unitPrice = stored.unitPrice === null || stored.unitPrice === undefined ? "" : stored.unitPrice;
    const currency = unitPrice === "" ? "" : (stored.currency ?? "USD");
    lines.push([row.ref ?? "", name(row.name), description, manufacturer, mpn, perUnit, row.needed, stored.minPack ?? row.minPack ?? 1, row.billable, row.responsibility, unitPrice, currency, status, row.source ?? ""]);
  }
  for (const row of computed.factoryComponents) {
    lines.push([row.ref, name(row.name), row.value, row.manufacturer, row.mpn, 1, computed.batch, 0, 0, "factory", "", "", lang === "es" ? "Previsto en fábrica" : "Planned in factory", row.source ?? ""]);
  }
  return "\uFEFF" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Construye la URL de la guía conservando dispositivo, modalidad y formato. */
export function tutorialUrl(route, mode = "guide") {
  const params = new URLSearchParams({ device: "tag", route: normalizeRoute(route), mode: mode === "steps" ? "steps" : "guide" });
  return `build.html?${params}`;
}

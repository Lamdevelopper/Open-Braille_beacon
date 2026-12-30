// Datos de la baliza 0.3 usados por la lista de compra y la calculadora.
// Las cantidades y MPN salen de hardware/tag/fabrication/bom.csv. Una ruta
// describe lo previsto: la cobertura del montaje completo aún se confirma con la fábrica.

export const TAG_REVISION = "0.3";
export const THT_REFS = new Set(["BT1", "SW1"]);

export const TAG_ROUTES = [
  { id: "full", factoryCount: 12, homeCount: 0, factory: "Fábrica", needsIron: false },
  { id: "smt", factoryCount: 10, homeCount: 2, factory: "Fábrica (SMT)", needsIron: true },
  { id: "manual", factoryCount: 0, homeCount: 12, factory: "Solo PCB desnuda", needsIron: true },
];

export const TAG_BOM = [
  { ref: "BT1", group: "tht", value: "2 × AAA", mpn: "Keystone 2468", manufacturer: "Keystone",
    name: { en: "2 × AAA battery holder", es: "Portapilas para 2 pilas AAA" },
    note: { en: "Alkaline or NiMH only. Check its footprint and polarity at 1:1 before paying.", es: "Solo alcalinas o NiMH. Comprueba huella y polaridad a escala 1:1 antes de pagar." },
    source: "https://www.digikey.com/en/products/detail/keystone-electronics/2468/548636", priceMxn: null },
  { ref: "SW1", group: "tht", value: "Reed NO 2 × 14 mm", mpn: "MKA-14103", manufacturer: "Generic",
    name: { en: "Glass reed switch", es: "Interruptor magnético de vidrio" },
    note: { en: "Normally open. The glass is fragile: keep a spare.", es: "Normalmente abierto. El vidrio es frágil: ten un repuesto." },
    source: "https://uelectronics.com/producto/reed-switch-no-2x14mm-interruptor-magnetico/", priceMxn: 6 },
  { ref: "C1", group: "smd", value: "100 nF", mpn: "GRM188R71H104KA93D", manufacturer: "Murata",
    name: { en: "Capacitor, 0603", es: "Capacitor, 0603" }, priceMxn: null },
  { ref: "C2", group: "smd", value: "47 µF 6.3 V", mpn: "GRM31CR60J476ME19L", manufacturer: "Murata",
    name: { en: "Capacitor, 1206", es: "Capacitor, 1206" }, priceMxn: null },
  { ref: "C3", group: "smd", value: "1 µF", mpn: "GRM188R61E105KA12D", manufacturer: "Murata",
    name: { en: "Capacitor, 0603", es: "Capacitor, 0603" }, priceMxn: null },
  { ref: "D1", group: "smd", value: "Red LED", mpn: "LTST-C190KRKT", manufacturer: "Lite-On",
    name: { en: "Red LED, 0603", es: "LED rojo, 0603" }, priceMxn: null },
  { ref: "L1", group: "smd", value: "10 µH", mpn: "LQM18DH100M70L", manufacturer: "Murata",
    name: { en: "Inductor, 0603", es: "Inductor, 0603" }, priceMxn: null },
  { ref: "L2", group: "smd", value: "15 nH", mpn: "LQG18HN15NJ00D", manufacturer: "Murata",
    name: { en: "Inductor, 0603", es: "Inductor, 0603" }, priceMxn: null },
  { ref: "Q1", group: "smd", value: "AO3401A", mpn: "AO3401A", manufacturer: "Alpha & Omega",
    name: { en: "P-channel MOSFET, SOT-23", es: "MOSFET de canal P, SOT-23" }, priceMxn: null },
  { ref: "R1", group: "smd", value: "1 kΩ", mpn: "RC0603FR-071KL", manufacturer: "Yageo",
    name: { en: "Resistor, 0603", es: "Resistencia, 0603" }, priceMxn: null },
  { ref: "R2", group: "smd", value: "100 kΩ", mpn: "RC0603FR-07100KL", manufacturer: "Yageo",
    name: { en: "Resistor, 0603", es: "Resistencia, 0603" }, priceMxn: null },
  { ref: "U1", group: "smd", value: "MDBT42Q-512KV2", mpn: "MDBT42Q-512KV2", manufacturer: "Raytac",
    name: { en: "Bluetooth module, nRF52832", es: "Módulo Bluetooth, nRF52832" },
    note: { en: "Confirm stock before ordering. A different module requires checking footprint, antenna, firmware and case.", es: "Confirma existencias antes de pedir. Otro módulo exige revisar huella, antena, firmware y caja." },
    source: "https://www.tme.com/us/en-us/katalog/semiconductors_112140/p,raytac_2026/", priceMxn: null },
];

// Piezas externas a la PCB. `qty` es por baliza; `fixed` se cuenta una vez por lote.
export const EXTERNAL_ITEMS = [
  { id: "ext:aaa", qty: 2, fixed: 0, minPack: 1, badge: { en: "AAA", es: "AAA" }, name: { en: "AAA batteries", es: "Pilas AAA" },
    spec: { en: "Alkaline or NiMH · 2 per tag", es: "Alcalinas o NiMH · 2 por baliza" }, priceMxn: null, source: null },
  { id: "ext:case", qty: 1, fixed: 0, minPack: 1, badge: { en: "Case", es: "Caja" }, name: { en: "Printed case", es: "Caja impresa" },
    spec: { en: "35 × 87 × 21.6 mm · PETG", es: "35 × 87 × 21.6 mm · PETG" }, priceMxn: 6, source: "https://uelectronics.com/producto/petg-high-speed-1kg-1-75mm-filamento-kingroon/" },
  { id: "ext:screws", qty: 2, fixed: 0, minPack: 1, badge: { en: "M2", es: "M2" }, name: { en: "Case screws", es: "Tornillos de la caja" },
    spec: { en: "M2 × 10 countersunk · 2 per tag", es: "M2 × 10 avellanados · 2 por baliza" }, priceMxn: null, source: null },
  { id: "ext:magnet", qty: 1, fixed: 0, minPack: 1, badge: { en: "Magnet", es: "Imán" }, name: { en: "Neodymium magnet", es: "Imán de neodimio" },
    spec: { en: "Triggers SW1 from outside the case.", es: "Activa SW1 desde fuera de la caja." }, priceMxn: null, source: null },
  { id: "ext:programmer", qty: 0, fixed: 1, minPack: 1, reusable: true, badge: { en: "SWD", es: "SWD" }, name: { en: "SWD programming setup", es: "Equipo para programar por SWD" },
    spec: { en: "One per workshop. Needed for the first load.", es: "Uno por taller. Hace falta para la primera carga." }, priceMxn: 160, source: "https://uelectronics.com/producto/raspberry-pi-pico-2-rp2350/" },
  { id: "ext:soldering", qty: 0, fixed: 1, minPack: 1, reusable: true, routes: ["smt", "manual"], badge: { en: "Iron", es: "Cautín" }, name: { en: "Soldering kit", es: "Equipo de soldadura" },
    spec: { en: "Iron, solder, flux, cutters and tweezers.", es: "Cautín, estaño, flux, cortadores y pinzas." }, priceMxn: null, source: "https://github.com/Lamdevelopper/Open-Braille_beacon/blob/main/web/pages/build.html#tag" },
];

/** Las tiendas de referencia cobran en pesos. El sitio muestra dólares con este cambio del 29 de diciembre de 2026. */
export const MXN_PER_USD = 19.91;
export const pesosToUsd = (pesos) => (pesos === null ? null : Math.round((pesos / MXN_PER_USD) * 100) / 100);

export const FACTORY_LABELS = {
  full: { en: "PCB fabrication and full assembly · 12 references", es: "Fabricación de PCB y montaje completo · 12 referencias" },
  smt: { en: "PCB fabrication and surface-mount assembly · 10 references", es: "Fabricación de PCB y montaje superficial · 10 referencias" },
  manual: { en: "Bare PCB fabrication only", es: "Solo fabricación de la PCB desnuda" },
};

export const SOURCES = {
  purchase: "https://github.com/Lamdevelopper/Open-Braille_beacon/blob/main/hardware/lista-de-compras.md",
  bom: "https://github.com/Lamdevelopper/Open-Braille_beacon/blob/main/hardware/tag/fabrication/bom.csv",
  positions: "https://github.com/Lamdevelopper/Open-Braille_beacon/blob/main/hardware/tag/fabrication/positions.csv",
  tagHardware: "https://github.com/Lamdevelopper/Open-Braille_beacon/blob/main/hardware/tag/README.md",
  jlcCapabilities: "https://jlcpcb.com/capabilities/pcb-assembly-capabilities",
};

export function normalizeRoute(route) {
  return TAG_ROUTES.some((item) => item.id === route) ? route : "full";
}

export function responsibility(ref, route) {
  if (route === "full") return "factory";
  if (route === "smt") return THT_REFS.has(ref) ? "home" : "factory";
  return "home";
}

export function rulesFor(route) {
  return TAG_ROUTES.find((item) => item.id === normalizeRoute(route));
}

export function defaultQuote(route = "full") {
  const routeId = normalizeRoute(route);
  const parts = {};
  for (const item of EXTERNAL_ITEMS) {
    if (!item.routes || item.routes.includes(routeId)) {
      parts[item.id] = { owned: false, unitPrice: pesosToUsd(item.priceMxn), currency: "USD", minPack: item.minPack };
    }
  }
  for (const part of TAG_BOM) {
    if (responsibility(part.ref, routeId) === "home") {
      parts[`part:${part.ref}`] = { owned: false, unitPrice: pesosToUsd(part.priceMxn), currency: "USD", minPack: 1 };
    }
  }
  return {
    route: routeId,
    qty: 1,
    quotedOn: null,
    rate: MXN_PER_USD,
    factory: { amount: null, currency: "USD", scope: "lot" },
    shipping: { amount: null, currency: "USD", included: false },
    taxes: { amount: null, currency: "USD", included: false },
    materialsLot: { amount: null, currency: "USD" },
    parts,
  };
}

/** Ejemplo explícitamente ficticio de la especificación: 5 balizas SMT. */
export function exampleQuote() {
  const quote = defaultQuote("smt");
  quote.qty = 5;
  quote.quotedOn = "2026-12-29";
  quote.factory = { amount: 40, currency: "USD", scope: "lot" };
  quote.shipping = { amount: 7.5, currency: "USD", included: false };
  quote.taxes = { amount: 5, currency: "USD", included: false };
  quote.materialsLot = { amount: 10, currency: "USD" };
  quote.parts["ext:programmer"].owned = true;
  quote.parts["ext:magnet"].owned = true;
  quote.parts["ext:soldering"].owned = true;
  return quote;
}

/** Pasa a dólares un importe guardado en pesos que la persona nunca editó. Lo que escribió se respeta. */
export function refreshCurrency(saved, base, field, pesos = null) {
  const untouched = saved[field] === null || saved[field] === undefined || saved[field] === pesos;
  return saved.currency === "MXN" && untouched ? { ...saved, currency: base.currency, [field]: base[field] } : saved;
}

/** Precio original en pesos de una fila de la cotización, por su clave. */
export function originalPesos(key) {
  const row = EXTERNAL_ITEMS.find((item) => item.id === key) ?? TAG_BOM.find((part) => "part:" + part.ref === key);
  return row?.priceMxn ?? null;
}

// Estimates for the building planner. Prices: hardware/lista-de-compras.md, 29 December 2026.
import { MXN_PER_USD } from "./purchase-data.js";

// Shop prices are in pesos. Every result is in US dollars.
const IMPORT_TAX = 1.335; // estimate for couriers from China, not confirmed
const RECEIVER = (248 + 64 + 15 + 48 + 6) / MXN_PER_USD; // XIAO, battery, motor, small parts, filament

export function countTags({ floors, exits, info, stairs, elevators, doors, signs }) {
  const perFloor = stairs + elevators + doors + signs;
  return { perFloor, total: exits + info + floors * perFloor };
}

export function tagCost(n) {
  if (!n) return { xiao: 0, board: 0 };
  const xiao = n >= 25 ? 199.89 : n >= 10 ? 229.56 : 248;
  const parts = (n >= 10 ? 6.11 : 7.01) * IMPORT_TAX + 6 / MXN_PER_USD; // imported parts, plus a reed switch bought locally
  // The own board pays shipping (30 USD) and a programmer (160 MXN) once
  return { xiao: (n * (xiao + 20)) / MXN_PER_USD, board: n * parts + 30 + 160 / MXN_PER_USD };
}

export const receiverCost = (n) => n * RECEIVER;

// Average current in microamps: a line fitted to Nordic's power profiler figures.
// `interval` in seconds between signals.
export const current = (interval) => 14.022 / (interval + 0.005) + 2;

const GUIDING = 0.25; // seconds between signals while a receiver guides to the tag
const CAPACITY = 1000 * 0.7; // mAh, minus 30 % for losses

export function batteryLife(interval, guidingMinutes) {
  const share = guidingMinutes / 1440;
  const average = current(interval) * (1 - share) + current(Math.min(GUIDING, interval)) * share;
  return { average, years: (CAPACITY * 1000) / average / 8760 };
}

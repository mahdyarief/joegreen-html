// Free-use persistence (plan: docs/plan/guided-journey/auto-save.md).
// Restores mutable mock exports in place at boot when not in journey mode, and debounces saves to localStorage.
import { orders, orderLogs, replacementClaims } from "./orders.js";
import { plannings, salesOrders } from "./production-plannings.js";
import { validations } from "./production-plan-reports.js";
import { items, bundles, inventoryMovements, mobileBatches } from "./stock.js";
import { adjustments } from "./adjustments.js";
import { brokenProducts } from "./broken-product.js";
import { roles } from "./roles.js";
import { accounts } from "./accounts.js";
import { customers } from "./customers.js";
import { projects } from "./projects.js";
import { products } from "./products.js";
import { trucks } from "./trucks.js";
import { yards } from "./yards.js";
import { bcMapping } from "./bc-mapping.js";
import { concreteDensity } from "./concrete-density.js";
import { systemSettings, deliveryBlackouts, userGuides, bcIntegrationLogs, bcDetails } from "./settings.js";
import { notifications } from "./notifications.js";

export const STATE_KEY = "jg-proto-state";
export const MODE_KEY = "jg-mode";
export const SEED_VERSION = 1;

const ARRAYS = {
  orders, orderLogs, replacementClaims, plannings, salesOrders,
  items, bundles, inventoryMovements, mobileBatches, adjustments,
  brokenProducts, roles, accounts, customers, projects, products,
  trucks, yards, systemSettings, deliveryBlackouts, userGuides,
  bcIntegrationLogs, notifications,
};
const OBJECTS = { bcMapping, bcDetails, concreteDensity };
const MAPS = { validations };

let timer = 0, quotaBlocked = false, quotaHandler = null;

export const isJourneyMode = () =>
  (typeof location !== "undefined" && new URLSearchParams(location.search).has("scenario"))
  || (typeof sessionStorage !== "undefined" && sessionStorage.getItem(MODE_KEY) === "journey");

export function onQuotaError(fn) {
  quotaHandler = fn;
}

export function restoreState() {
  if (typeof localStorage === "undefined" || isJourneyMode()) return false;
  let parsed = null;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return false;
    parsed = JSON.parse(raw);
  } catch {
    localStorage.removeItem(STATE_KEY);
    return false;
  }
  if (!parsed || parsed.seed !== SEED_VERSION || typeof parsed.data !== "object" || !parsed.data) {
    localStorage.removeItem(STATE_KEY);
    return false;
  }
  const { arrays = {}, objects = {}, maps = {} } = parsed.data;
  for (const [key, target] of Object.entries(ARRAYS)) {
    if (Array.isArray(arrays[key])) target.splice(0, target.length, ...arrays[key]);
  }
  for (const [key, target] of Object.entries(OBJECTS)) {
    if (objects[key] && typeof objects[key] === "object" && !Array.isArray(objects[key])) {
      for (const k of Object.keys(target)) delete target[k];
      Object.assign(target, objects[key]);
    }
  }
  for (const [key, target] of Object.entries(MAPS)) {
    if (Array.isArray(maps[key])) {
      target.clear();
      for (const entry of maps[key]) if (Array.isArray(entry) && entry.length === 2) target.set(entry[0], entry[1]);
    }
  }
  return true;
}

export function saveNow() {
  if (typeof localStorage === "undefined" || quotaBlocked || isJourneyMode()) return false;
  try {
    const data = {
      arrays: ARRAYS,
      objects: OBJECTS,
      maps: Object.fromEntries(Object.entries(MAPS).map(([k, m]) => [k, Array.from(m.entries())])),
    };
    localStorage.setItem(STATE_KEY, JSON.stringify({ seed: SEED_VERSION, data }));
    return true;
  } catch {
    quotaBlocked = true;
    quotaHandler?.("Changes can no longer be saved, reset data");
    return false;
  }
}

export function scheduleSave() {
  if (typeof localStorage === "undefined" || quotaBlocked || isJourneyMode()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; saveNow(); }, 300);
}

export function resetAllData() {
  clearTimeout(timer);
  timer = 0;
  quotaBlocked = false;
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(STATE_KEY);
  localStorage.removeItem("jg-stock-sync-v1");
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith("jg-mobile-")) localStorage.removeItem(k);
  }
}

if (typeof addEventListener === "function") {
  addEventListener("pagehide", () => {
    if (timer) { clearTimeout(timer); timer = 0; saveNow(); }
  });
}

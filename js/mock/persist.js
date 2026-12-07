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
import { panelTypes } from "./panel-types.js";
import { wireTypes } from "./wire-types.js";
import { trucks } from "./trucks.js";
import { yards } from "./yards.js";
import { bcMapping } from "./bc-mapping.js";
import { concreteDensity, initialShiftVolumeLimitM3 } from "./concrete-density.js";
import { systemSettings, deliveryBlackouts, userGuides, bcIntegrationLogs, bcDetails } from "./settings.js";
import { notifications } from "./notifications.js";

export const STATE_KEY = "jg-proto-staging-2026-12-07";
export const MODE_KEY = "jg-mode";
export const SEED_VERSION = 9; // 9: volume orders from delivered BSO lines; 8: BC Integration Log labels from the backend Log Center; 7: BC mapping panelCodes, product grooveCount / wireTail

const ARRAYS = {
  orders, orderLogs, replacementClaims, plannings, salesOrders,
  items, bundles, inventoryMovements, mobileBatches, adjustments,
  brokenProducts, roles, accounts, customers, projects, products, panelTypes, wireTypes,
  trucks, yards, systemSettings, deliveryBlackouts, userGuides,
  bcIntegrationLogs, notifications,
};
const OBJECTS = { bcMapping, bcDetails, concreteDensity };
const MAPS = { validations };

let timer = 0, quotaBlocked = false, quotaHandler = null;

export const isJourneyMode = () =>
  typeof location !== "undefined" && new URLSearchParams(location.search).has("scenario");

export function onQuotaError(fn) {
  quotaHandler = fn;
}

function upgradeProjectSeed(data) {
  const saved = data.arrays ?? {};
  const priorProjects = new Map((Array.isArray(saved.projects) ? saved.projects : []).map(project => [project.id, project]));
  const priorCustomers = new Map((Array.isArray(saved.customers) ? saved.customers : []).map(customer => [customer.id, customer]));
  const joinedProjects = projects.map(project => priorProjects.get(project.id) ?? project);
  const stagedProjectIds = new Set(projects.map(project => project.id));
  joinedProjects.push(...[...priorProjects.values()].filter(project => !stagedProjectIds.has(project.id)));
  const customerIds = new Set(joinedProjects.map(project => project.CustomerId ?? project.customerId));
  const joinedCustomers = new Map(customers.map(customer => [customer.id, customer]));
  for (const [id, customer] of priorCustomers) {
    if (customerIds.has(id)) joinedCustomers.set(id, customer);
  }
  return { ...data, arrays: { ...saved, projects: joinedProjects, customers: [...joinedCustomers.values()] } };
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
  if (!parsed || ![1, SEED_VERSION].includes(parsed.seed) || typeof parsed.data !== "object" || !parsed.data) {
    localStorage.removeItem(STATE_KEY);
    return false;
  }
  restoreMockSnapshot(parsed.seed === 1 ? upgradeProjectSeed(parsed.data) : parsed.data);
  return true;
}

// Mock only: Free Use and the Journey 1 tab handoff share the same snapshot format.
export function mockSnapshot() {
  return { arrays: ARRAYS, objects: OBJECTS, maps: Object.fromEntries(
    Object.entries(MAPS).map(([key, map]) => [key, [...map]]),
  ) };
}

export function restoreMockSnapshot({ arrays = {}, objects = {}, maps = {} }) {
  for (const [key, target] of Object.entries(ARRAYS)) {
    if (Array.isArray(arrays[key])) target.splice(0, target.length, ...arrays[key]);
  }
  for (const [key, target] of Object.entries(OBJECTS)) {
    if (objects[key] && typeof objects[key] === "object" && !Array.isArray(objects[key])) {
      for (const k of Object.keys(target)) delete target[k];
      Object.assign(target, objects[key]);
    }
  }
  concreteDensity.shiftVolumeLimitM3 ??= initialShiftVolumeLimitM3;
  for (const [key, target] of Object.entries(MAPS)) {
    if (Array.isArray(maps[key])) {
      target.clear();
      for (const entry of maps[key]) if (Array.isArray(entry) && entry.length === 2) target.set(entry[0], entry[1]);
    }
  }
  // JSON loses object identity. Reports and both scanners must update the same bundle.
  const stockById = new Map(bundles.map(bundle => [bundle.id, bundle]));
  for (const plan of plannings) {
    plan.bundles = plan.bundles.map(bundle => {
      const stock = stockById.get(bundle.id);
      if (!stock) return bundle;
      if (bundle.qrPrintedAt) stock.qrPrintedAt ??= bundle.qrPrintedAt;
      if (bundle.validationLocked) {
        stock.validationLocked = true;
        if (!["IN_STOCK", "STOCK_OUT"].includes(stock.status)) stock.status = "INVALID";
      }
      return stock;
    });
  }
}

export function saveNow() {
  if (typeof localStorage === "undefined" || quotaBlocked || isJourneyMode()) return false;
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({ seed: SEED_VERSION, data: mockSnapshot() }));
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

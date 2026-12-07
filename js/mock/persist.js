// Free-use persistence (plan: docs/plan/guided-journey/auto-save.md).
// Restores mutable mock exports in place at boot when not in journey mode, and debounces saves to localStorage.
import { orders, orderLogs, replacementClaims } from "./orders.js";
import { plannings, products as planningProducts, refreshPlanningVolumeSnapshot, salesOrders } from "./production-plannings.js";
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
import { trucks } from "./trucks.js";
import { yards } from "./yards.js";
import { bcMapping } from "./bc-mapping.js";
import { concreteDensity, initialShiftVolumeLimitM3 } from "./concrete-density.js";
import { systemSettings, deliveryBlackouts, userGuides, bcIntegrationLogs, bcDetails } from "./settings.js";
import { notifications } from "./notifications.js";

export const STATE_KEY = "jg-proto-state";
export const MODE_KEY = "jg-mode";
export const SEED_VERSION = 1;

const ARRAYS = {
  orders, orderLogs, replacementClaims, plannings, salesOrders,
  items, bundles, inventoryMovements, mobileBatches, adjustments,
  brokenProducts, roles, accounts, customers, projects, products, panelTypes,
  trucks, yards, systemSettings, deliveryBlackouts, userGuides,
  bcIntegrationLogs, notifications,
};
const OBJECTS = { bcMapping, bcDetails, concreteDensity };
const MAPS = { validations };

// Mock only: replace the old Yard L wrapping fixture in saved previews, preserving user edits.
const yardLSeedName = yards.find(yard => yard.id === "yard-12").name;
const legacyYardLName = "Yard with an exceptionally long operational configuration name for checking responsive wrapping and readable table alignment ".padEnd(150, "x");
const planningProductById = new Map(planningProducts.map(product => [product.id, product]));

// Mock only: repair the old planning fixture dimensions when reopening a saved preview.
function restorePlanningDimensions() {
  for (const order of salesOrders) {
    for (const line of order.lines) {
      const product = planningProductById.get(line.ProductMasterId);
      if (!product || line.snapProductCode !== product.code || line.diameterMm !== 7 || line.snapWidthMm !== 640) continue;
      Object.assign(line, { thicknessMm: product.thicknessMm, diameterMm: product.diameterMm,
        snapWidthMm: product.widthMm, snapDisplaySpecification: product.displaySpecification });
    }
  }
  for (const plan of plannings) {
    const corrected = new Map();
    for (const source of plan.sources) {
      const product = planningProductById.get(source.ProductMasterId);
      if (!product || source.diameterMm !== 7 || source.widthMm !== 640
        || source.itemCodeSnapshot?.slice(2, 12) !== product.code.slice(2, 12)) continue;
      const { thicknessMm, diameterMm, widthMm, displaySpecification } = product;
      Object.assign(source, { thicknessMm, diameterMm, widthMm, displaySpecification });
      corrected.set(source.id, { thicknessMm, diameterMm });
    }
    if (!corrected.size) continue;
    const byLane = new Map(plan.poLines.filter(line => corrected.has(line.ProductionPlanningSourceId))
      .map(line => [line.ProductionPlanningLaneId, corrected.get(line.ProductionPlanningSourceId)]));
    for (const lane of plan.lanes) Object.assign(lane, byLane.get(lane.id));
    refreshPlanningVolumeSnapshot(plan);
  }
}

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
  restoreMockSnapshot(parsed.data);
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
  const yardL = yards.find(yard => yard.id === "yard-12" && yard.name === legacyYardLName);
  if (yardL) yardL.name = yardLSeedName;
  for (const [key, target] of Object.entries(OBJECTS)) {
    if (objects[key] && typeof objects[key] === "object" && !Array.isArray(objects[key])) {
      for (const k of Object.keys(target)) delete target[k];
      Object.assign(target, objects[key]);
    }
  }
  concreteDensity.shiftVolumeLimitM3 ??= initialShiftVolumeLimitM3;
  if (Array.isArray(arrays.plannings) || Array.isArray(arrays.salesOrders)) restorePlanningDimensions();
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

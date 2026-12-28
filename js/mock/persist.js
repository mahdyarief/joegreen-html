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
import { packingOptions } from "./packing-options.js";
import { trucks } from "./trucks.js";
import { yards } from "./yards.js";
import { itemLengthSettings } from "./bc-mapping.js";
import { concreteDensity, initialShiftVolumeLimitM3 } from "./concrete-density.js";
import { systemSettings, deliveryBlackouts, userGuides, bcIntegrationLogs, bcDetails } from "./settings.js";
import { notifications, addNotificationSamples } from "./notifications.js";
import { snapshotChanges } from "./persist-changes.js";
import { addPlanningSamples } from "./staging-planning-sample.js";
import { beforeBcProductionSeed, beforeExtraSeed, beforeReplacementSeed, beforeWireBlockSeed, earlierPlanningSeed, master, previousProductionSeed, singleOrderPlanningSeed, stockHistorySeed, ungroupedPlanningSeed, unscannedPlanningSeed } from "./staging-data.js";
import { addReplacementClaimSample, addSelfCollectionOrder } from "./staging-replacement-claims.js";
import { addMultiOrderPlan } from "./staging-multi-order-plan.js";
import { groupSingleOrderPlans } from "./staging-grouped-plans.js";
import { addProductionProgress } from "./staging-production-progress.js";
import { addVariedOrderPlan } from "./staging-varied-order-plan.js";
import { addBcProductionOrderSample, applyBcProductionLaneSamples } from "./bc-production-order-sample.js";
import { addFullYardPlan, addFullYardWireBlock, addLaneLengthPlan, addMixedTypePlan, applyFullYardCementTypes, applyFullYardExtraSample } from "./staging-lane-length-plan.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { reconcileConfirmedOrders } from "../lib/sales-order-source.js";
import { applyPanelProductNames } from "../lib/panel-types.js";
import { applyDefaultPacking } from "../lib/packing-instruction.js";

export const STATE_KEY = "jg-proto-staging-2026-12-07";
export const MODE_KEY = "jg-mode";
export const SEED_VERSION = 27; // Mock only: the existing M2-02 stock bundle now demonstrates an EXTRA PO.
const planningSeedVersions = new Set([11, 12]);

const ARRAYS = {
  orders, orderLogs, replacementClaims, plannings, salesOrders,
  items, bundles, inventoryMovements, mobileBatches, adjustments,
  brokenProducts, roles, accounts, customers, projects, products, panelTypes, wireTypes, packingOptions,
  trucks, yards, systemSettings, deliveryBlackouts, userGuides,
  bcIntegrationLogs, notifications,
};
// Keep the existing key to recover standard lengths from older browser snapshots.
const OBJECTS = { bcMapping: itemLengthSettings, bcDetails, concreteDensity };
const MAPS = { validations };
const changes = snapshotChanges(mockSnapshot());
const beforeExtraChanges = snapshotChanges({ ...mockSnapshot(), arrays: { ...ARRAYS, ...beforeExtraSeed } });
const beforeWireBlockChanges = snapshotChanges({ ...mockSnapshot(), arrays: { ...ARRAYS, ...beforeWireBlockSeed } });
// Mock only: seeds 22 and 25 reference the orders and claims before the replacement sample.
const beforeReplacementArrays = { ...beforeReplacementSeed.arrays, replacementClaims: beforeReplacementSeed.replacementClaims };
const beforeReplacementChanges = snapshotChanges({ ...mockSnapshot(), arrays: { ...ARRAYS,
  ...beforeWireBlockSeed, ...beforeReplacementArrays } });
const beforeReplacementWithWireBlockChanges = snapshotChanges({
  ...mockSnapshot(), arrays: { ...ARRAYS, ...beforeExtraSeed, ...beforeReplacementArrays },
});
const defaultPanelDescriptions = new Map(panelTypes.filter(row => row.description).map(row => [row.code, row.description]));
// Mock only: older compact saves encode unchanged rows by their position in the original seed.
const retiredType = { code: "G8T10", label: "G8T10 Lintel & Stiffener", productPrefix: "PG", active: true };
const legacyPanelTypes = [...panelTypes, retiredType];
const beforeBc = { ...ARRAYS, ...beforeBcProductionSeed.arrays, panelTypes: legacyPanelTypes };
const earlierFormat = seed => snapshotChanges({
  ...mockSnapshot(), arrays: { ...beforeBc, ...seed, orderLogs: previousProductionSeed.arrays.orderLogs,
    inventoryMovements: stockHistorySeed.inventoryMovements },
  maps: { validations: stockHistorySeed.validations },
});
const earlierChanges = earlierFormat(earlierPlanningSeed);
const unscannedChanges = earlierFormat(unscannedPlanningSeed);
const previousChanges = snapshotChanges({ ...mockSnapshot(), ...previousProductionSeed,
  arrays: { ...beforeBc, ...previousProductionSeed.arrays } });
const formats = new Map([
  [11, earlierChanges], [12, earlierChanges], [13, earlierFormat(singleOrderPlanningSeed)],
  [14, earlierFormat(ungroupedPlanningSeed)], [15, unscannedChanges], [16, previousChanges],
  [17, snapshotChanges({ ...mockSnapshot(), arrays: beforeBc })],
  [18, snapshotChanges({ ...mockSnapshot(), arrays: { ...ARRAYS, ...beforeExtraSeed, panelTypes: legacyPanelTypes } })],
  [19, beforeWireBlockChanges],
  [20, beforeWireBlockChanges],
  [21, beforeWireBlockChanges],
  [22, beforeReplacementChanges],
  [23, beforeWireBlockChanges],
  [24, beforeExtraChanges],
  [25, beforeReplacementWithWireBlockChanges],
  [26, beforeExtraChanges],
  [SEED_VERSION, changes],
]);

let timer = 0, saveFailed = false, quotaHandler = null;

function hasHashParam(name) {
  if (typeof location === "undefined") return false;
  const hash = location.hash || "";
  const query = hash.split("?")[1] || "";
  return new URLSearchParams(query).has(name);
}

export const isJourneyMode = () =>
  typeof location !== "undefined" && new URLSearchParams(location.search).has("scenario");

export const isSamplePreviewMode = () => hasHashParam("sample");

const shouldSkipPersist = () => isJourneyMode() || isSamplePreviewMode();

// Tracks whether the current page is already in Preview mode, so a transition
// from normal mode can flush a pending save before Preview blocks writes.
let wasSampleMode = isSamplePreviewMode();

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
  // Opening a ?sample= URL directly still restores the normal saved data; only
  // journey mode skips restore. Preview never saves (see shouldSkipPersist).
  if (typeof localStorage === "undefined" || isJourneyMode()) return false;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed?.changes && formats.has(parsed.seed)) {
      const restored = restoreMockSnapshot(parsed);
      if (parsed.seed !== SEED_VERSION) saveNow();
      return restored;
    }
    if ([15, 16, 17, 18].includes(parsed?.seed) && parsed.data && typeof parsed.data === "object") {
      const { arrays, objects, maps } = formats.get(parsed.seed).expand({});
      restoreMockSnapshot({
        seed: parsed.seed, arrays: { ...arrays, ...parsed.data.arrays },
        objects: { ...objects, ...parsed.data.objects }, maps: { ...maps, ...parsed.data.maps },
      });
      saveNow();
      return true;
    }
    if (parsed && [1, SEED_VERSION].includes(parsed.seed) && parsed.data && typeof parsed.data === "object") {
      restoreMockSnapshot(parsed.seed === 1 ? upgradeProjectSeed(parsed.data) : parsed.data);
      saveNow();
      return true;
    }
  } catch {
    // Invalid browser data cannot be restored against this seed.
  }
  localStorage.removeItem(STATE_KEY);
  return false;
}

export function mockSnapshot() {
  return { arrays: ARRAYS, objects: OBJECTS, maps: Object.fromEntries(
    Object.entries(MAPS).map(([key, map]) => [key, [...map]]),
  ) };
}

// Mock only: Free Use and the Journey tab handoff store their changes against the same seed.
export function compactSnapshot() {
  return { seed: SEED_VERSION, changes: changes.diff(mockSnapshot()) };
}

export function restoreMockSnapshot(snapshot) {
  const upgradePlanning = planningSeedVersions.has(snapshot.seed);
  const format = formats.get(snapshot.seed);
  if (snapshot.changes && !format) return false;
  const { arrays = {}, objects = {}, maps = {} } = snapshot.changes ? format.expand(snapshot.changes) : snapshot;
  for (const [key, target] of Object.entries(ARRAYS)) {
    if (Array.isArray(arrays[key])) target.splice(0, target.length, ...arrays[key]);
  }
  // Older saves with read notifications contain only the original staging rows.
  addNotificationSamples();
  if (upgradePlanning) restoreSamplePo();
  reconcileConfirmedOrders({ orders, salesOrders });
  const savedLengths = objects.bcMapping?.standardLengths;
  if (Array.isArray(savedLengths)) itemLengthSettings.standardLengths = [...savedLengths];
  for (const [key, target] of Object.entries(OBJECTS)) {
    if (key === "bcMapping") continue;
    if (objects[key] && typeof objects[key] === "object" && !Array.isArray(objects[key])) {
      for (const k of Object.keys(target)) delete target[k];
      Object.assign(target, objects[key]);
    }
  }
  // Earlier previews could save the withdrawn mix setting alongside valid densities.
  delete concreteDensity.mixByPanelType;
  concreteDensity.shiftVolumeLimitM3 ??= initialShiftVolumeLimitM3;
  for (const [key, target] of Object.entries(MAPS)) {
    if (Array.isArray(maps[key])) {
      target.clear();
      for (const entry of maps[key]) if (Array.isArray(entry) && entry.length === 2) target.set(entry[0], entry[1]);
    }
  }
  if (upgradePlanning) addPlanningSamples(master, { orders, salesOrders }, { plannings, items, bundles }, { extended: true });
  if (snapshot.changes && snapshot.seed < 15) {
    addMultiOrderPlan(master, { orders, salesOrders }, { plannings, items, bundles }, yards);
    groupSingleOrderPlans(master, { orders, salesOrders }, { plannings, items, bundles, inventoryMovements }, yards);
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
  if (snapshot.seed === 15 || (snapshot.changes && snapshot.seed < 16)) {
    addProductionProgress({ plannings, items, inventoryMovements }, { orders, salesOrders }, validations);
  }
  if (formats.has(snapshot.seed) && snapshot.seed < 17) {
    addVariedOrderPlan(master, { orders, salesOrders, orderLogs }, { plannings, items, bundles }, yards,
      previousProductionSeed.arrays.orders);
  }
  if (formats.has(snapshot.seed) && snapshot.seed < 18) {
    addBcProductionOrderSample(master, { orders, salesOrders, orderLogs }, { plannings, items, bundles }, yards);
  }
  if (snapshot.seed < 19) upgradeLegacyPanelTypes();
  if (formats.has(snapshot.seed) && snapshot.seed < 20) {
    addLaneLengthPlan(master, { orders, salesOrders, orderLogs }, { plannings, items, bundles }, yards);
  }
  if (formats.has(snapshot.seed) && snapshot.seed < 21) {
    addMixedTypePlan(master, { orders, salesOrders, orderLogs }, { plannings, items, bundles }, yards);
  }
  if (formats.has(snapshot.seed) && snapshot.seed < 22) {
    addFullYardPlan(master, { orders, salesOrders, orderLogs }, { plannings, items, bundles }, yards);
  }
  if (formats.has(snapshot.seed) && (snapshot.seed < 23 || snapshot.seed === 25)) {
    addSelfCollectionOrder(master, { orders, salesOrders, orderLogs });
    replacementClaims.splice(0, replacementClaims.length);
    addReplacementClaimSample(master, { orders, salesOrders, orderLogs }, replacementClaims);
  }
  if (formats.has(snapshot.seed) && snapshot.seed < 24) addFullYardWireBlock(master, { plannings, items, bundles });
  applyFullYardCementTypes(plannings);
  restorePanelDescriptions();
  applyDefaultPacking(plannings);
  // Same order as staging-data.js: a different key order would save the whole plan as changed.
  if (snapshot.seed < 27) applyFullYardExtraSample({ plannings, bundles });
  applyBcProductionLaneSamples(plannings);
  return true;
}

function upgradeLegacyPanelTypes() {
  const index = panelTypes.findIndex(row => row.code === "G8T10");
  if (index >= 0) panelTypes.splice(index, 1);
  for (const product of products) {
    if (product.panelType === "G8T10") product.panelType = "G2R1";
  }
  delete concreteDensity.byPanelType.G8T10;
}

function restorePanelDescriptions() {
  for (const row of panelTypes) {
    const description = defaultPanelDescriptions.get(row.code);
    if (description && !Object.hasOwn(row, "description")) row.description = description;
  }
  applyPanelProductNames(products);
}

function restoreSamplePo() {
  const sampleOrders = new Set(earlierPlanningSeed.orders.map(order => order.id));
  const poByOrder = new Map();
  for (const order of orders) {
    if (!sampleOrders.has(order.id)) continue;
    Object.assign(order, sampleCustomerPo(order));
    poByOrder.set(order.id, order.customerPoNumber);
  }
  for (const release of salesOrders) {
    if (!release.customerPoNumber && poByOrder.has(release.id)) release.customerPoNumber = poByOrder.get(release.id);
  }
  for (const plan of plannings) {
    for (const source of plan.sources) {
      if (!source.customerPoNumber && poByOrder.has(source.OrderId)) source.customerPoNumber = poByOrder.get(source.OrderId);
    }
  }
}

export function saveNow() {
  if (typeof localStorage === "undefined") return false;
  // Entering Preview: flush a pending normal save before Preview blocks writes.
  // The saved snapshot is the normal data already in memory, not sample data.
  const enteringPreview = isSamplePreviewMode() && !wasSampleMode;
  if (enteringPreview) {
    wasSampleMode = true;
    if (timer) { clearTimeout(timer); timer = 0; }
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(compactSnapshot()));
      saveFailed = false;
      return true;
    } catch (error) {
      if (!saveFailed) {
        const problem = error.name === "QuotaExceededError" ? "Browser storage is full." : "Browser storage is unavailable.";
        quotaHandler?.(`${problem} Your latest changes are still in this tab.`);
      }
      saveFailed = true;
      return false;
    }
  }
  wasSampleMode = isSamplePreviewMode();
  if (shouldSkipPersist()) return false;
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(compactSnapshot()));
    saveFailed = false;
    return true;
  } catch (error) {
    if (!saveFailed) {
      const problem = error.name === "QuotaExceededError" ? "Browser storage is full." : "Browser storage is unavailable.";
      quotaHandler?.(`${problem} Your latest changes are still in this tab.`);
    }
    saveFailed = true;
    return false;
  }
}

export function scheduleSave() {
  if (typeof localStorage === "undefined") return;
  const enteringPreview = isSamplePreviewMode() && !wasSampleMode;
  if (enteringPreview) {
    if (timer) { clearTimeout(timer); timer = 0; }
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(compactSnapshot()));
      saveFailed = false;
    } catch (error) {
      if (!saveFailed) {
        const problem = error.name === "QuotaExceededError" ? "Browser storage is full." : "Browser storage is unavailable.";
        quotaHandler?.(`${problem} Your latest changes are still in this tab.`);
      }
      saveFailed = true;
    }
  }
  wasSampleMode = isSamplePreviewMode();
  if (shouldSkipPersist()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; saveNow(); }, 300);
}

export function resetAllData() {
  clearTimeout(timer);
  timer = 0;
  saveFailed = false;
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(STATE_KEY);
  localStorage.removeItem("jg-stock-sync-v1");
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith("jg-mobile-")) localStorage.removeItem(k);
  }
}

if (typeof addEventListener === "function") {
  addEventListener("hashchange", () => {
    // Entering Preview: flush any pending normal save before Preview blocks writes.
    if (isSamplePreviewMode() && !wasSampleMode && timer) {
      clearTimeout(timer); timer = 0;
      try { localStorage.setItem(STATE_KEY, JSON.stringify(compactSnapshot())); saveFailed = false; } catch {}
    }
    wasSampleMode = isSamplePreviewMode();
  });
  addEventListener("pagehide", () => {
    if (timer) { clearTimeout(timer); timer = 0; saveNow(); }
  });
}

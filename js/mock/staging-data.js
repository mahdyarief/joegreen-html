import { stagingActivity, read, numeric } from "./staging-preview.js";
import { master } from "./staging-master-data.js";
import { yards } from "./yards.js";
import { stagingOrders, stagingProduction } from "./staging-transactions.js";
import { addPlanningSamples } from "./staging-planning-sample.js";
import { addMultiOrderPlan } from "./staging-multi-order-plan.js";
import { groupSingleOrderPlans } from "./staging-grouped-plans.js";
import { addProductionProgress } from "./staging-production-progress.js";
import { addVariedOrderPlan } from "./staging-varied-order-plan.js";
import { addBcProductionOrderSample } from "./bc-production-order-sample.js";
import { addReplacementClaimSample, addSelfCollectionOrder } from "./staging-replacement-claims.js";
import { addFullYardPlan, addFullYardWireBlock, addLaneLengthPlan, addMixedTypePlan, applyFullYardCementTypes, applyFullYardExtraSample, fullYardSampleCode } from "./staging-lane-length-plan.js";
import { reconcileConfirmedOrders } from "../lib/sales-order-source.js";
import { applyPanelProductNames } from "../lib/panel-types.js";
import { applyDefaultPacking } from "../lib/packing-instruction.js";
import { normalizePlanningSources } from "../lib/product-dimension.js";

export { master };
export const orderData = stagingOrders(master);
export const production = stagingProduction(master);
const capturePlanningSeed = () => structuredClone({ orders: orderData.orders, salesOrders: orderData.salesOrders,
  plannings: production.plannings, items: production.items, bundles: production.bundles });
addPlanningSamples(master, orderData, production);
reconcileConfirmedOrders(orderData);
// Mock only: the old compact save references these array positions before the extra examples are added.
export const earlierPlanningSeed = capturePlanningSeed();
addPlanningSamples(master, orderData, production, { extended: true });
export const singleOrderPlanningSeed = capturePlanningSeed();
addMultiOrderPlan(master, orderData, production, yards);
export const ungroupedPlanningSeed = capturePlanningSeed();
groupSingleOrderPlans(master, orderData, production, yards);
// Mock only: open older compact saves against the original stock and plan state before adding demo receipts.
export const unscannedPlanningSeed = capturePlanningSeed();
export const stockHistorySeed = structuredClone({ inventoryMovements: production.inventoryMovements, validations: production.validations });
const validations = new Map(production.validations);
addProductionProgress(production, orderData, validations);
production.validations = [...validations];
// Mock only: older saves refer to the exact order and production rows from before the varied shift was added.
export const previousProductionSeed = {
  arrays: { ...capturePlanningSeed(), orderLogs: structuredClone(orderData.orderLogs),
    inventoryMovements: structuredClone(production.inventoryMovements) },
  maps: { validations: structuredClone(production.validations) },
};
addVariedOrderPlan(master, orderData, production, yards);
// Mock only: browser saves from seed 17 refer to the catalog and workflow before the Production sample.
export const beforeBcProductionSeed = {
  arrays: { ...capturePlanningSeed(), ...structuredClone({ products: master.products, projects: master.projects,
    customers: master.customers, orderLogs: orderData.orderLogs }) },
};
addBcProductionOrderSample(master, orderData, production, yards);
// Appended last: saves from seed 19 keep their array positions and gain this plan through the upgrade below.
addLaneLengthPlan(master, orderData, production, yards);
addMixedTypePlan(master, orderData, production, yards);
addFullYardPlan(master, orderData, production, yards);
// Mock only: capture the seed-22 shape (no self-collection order, no claims) before the replacement sample, appended last.
export const beforeReplacementSeed = { arrays: structuredClone({ orders: orderData.orders,
  salesOrders: orderData.salesOrders, orderLogs: orderData.orderLogs }), replacementClaims: [] };
addSelfCollectionOrder(master, orderData);
addReplacementClaimSample(master, orderData, orderData.replacementClaims ??= []);
applyDefaultPacking(production.plannings);
// Mock only: older compact saves reference the M2 plan before the short wired stock bundle was appended.
export const beforeWireBlockSeed = {
  plannings: production.plannings.map(plan => plan.code === fullYardSampleCode ? structuredClone(plan) : plan),
  items: [...production.items], bundles: [...production.bundles],
};
addFullYardWireBlock(master, production);
applyFullYardCementTypes(production.plannings);
applyDefaultPacking(production.plannings);
// Mock only: preserve compact browser saves from before the M2-02 stock bundle became an Extra sample.
export const beforeExtraSeed = {
  plannings: production.plannings.map(plan => plan.code === fullYardSampleCode ? structuredClone(plan) : plan),
  bundles: production.bundles.map(bundle => bundle.ProductionPlanning?.code === fullYardSampleCode ? structuredClone(bundle) : bundle),
};
applyFullYardExtraSample(production);
normalizePlanningSources(production.plannings, master.products);
export const activity = stagingActivity(master.projects, orderData.orders);
applyPanelProductNames(master.products);
// Source: staging tb_system_setting.
export const systemSettings = read("tb_system_setting").map(row => numeric(row, "id"));

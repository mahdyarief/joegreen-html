import { allocateLanes, processAutoBundles } from "../pages/inventories/production-planning-logic.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { delivery, deliveryPanelLines, setupAdditionalPlanningSources, setupDelivery } from "./order-to-delivery-setup.js";

// Mock only: YRD-J L02 has 13.345 m of capacity in js/mock/yards.js (yard-10).
export const cuttingExample = {
  yardId: "yard-10", yardCode: "YRD-J", laneCode: "YRD-J-L02", shift: "NIGHT",
  panelLines: deliveryPanelLines,
};

// Project 1 allows these products (js/mock/projects.js), with lengths from their Product Master rules (js/mock/products.js).
// The quantities fit the existing net capacities and exercise full bundles and smaller bundles in the same row.
const additionalOrderLines = [
  { ProductMasterId: "product-3", lengthMm: 550, quantity: 12 },
  { ProductMasterId: "product-3", lengthMm: 500, quantity: 11 },
  { ProductMasterId: "product-6", lengthMm: 600, quantity: 2 },
  { ProductMasterId: "product-6", lengthMm: 500, quantity: 28 },
];

// Product IDs come from js/mock/products.js. Use standard lengths from js/mock/bc-mapping.js.
const stockLines = [
  // workflow/transcript.md [1:20:11] and requirement.md §4: reserve 3–4 spare panels for breakage or repacking.
  { productId: "product-3", lengthMm: 3000, quantity: 4, packingInstruction: "Set aside for replacement of broken panels." },
  { productId: "product-11", lengthMm: 3300, quantity: 3 },
  { productId: "product-11", lengthMm: 3000, quantity: 2 },
  { productId: "product-16", lengthMm: 3300, quantity: 5 },
  { productId: "product-16", lengthMm: 3000, quantity: 5 },
];

// Mock only: stage a second processed plan for released order lines and stock in the same slot.
export async function setupCuttingList(context) {
  const { api } = context;
  await setupDelivery("plan", cuttingExample)(context);
  const { YardConfigurationId, productionDueDate, shift } = await api.productionPlannings.get(delivery.planId);
  const [products, yard] = await Promise.all([
    api.productionPlannings.products(), api.productionPlannings.yardLanes(YardConfigurationId, { productionDueDate, shift }),
  ]);
  const orderSources = await setupAdditionalPlanningSources(api, productionDueDate, additionalOrderLines);
  const stockSources = stockLines.map(({ productId, lengthMm, quantity, packingInstruction }) => {
    const product = products.find(row => row.id === productId);
    const { thicknessMm, diameterMm, widthMm, dryWeightPerM2, minPcsPerBundle, maxPcsPerBundle } = product;
    return {
      id: crypto.randomUUID(), sourceType: "WITHOUT_SO", ProductMasterId: product.id,
      itemCodeSnapshot: generateItemCode(product.code, lengthMm), productNameSnapshot: product.name,
      displaySpecification: product.displaySpecification, lengthMm, plannedQty: quantity,
      thicknessMm, diameterMm, widthMm, dryWeightPerM2, minPcsPerBundle, maxPcsPerBundle,
      ...(packingInstruction ? { packingInstruction } : {}),
    };
  });
  const sources = [...orderSources, ...stockSources];
  const bundles = processAutoBundles(sources.map(source => ({
    ...source, quantity: source.plannedQty, itemCode: source.itemCodeSnapshot, kind: source.sourceType,
  })));
  const { lanes, unallocated } = allocateLanes(bundles, yard.lanes.filter(lane => lane.ready));
  await api.productionPlannings.create({
    status: "PROCESSED", productionDueDate, shift, YardConfigurationId, sources,
    lanes: lanes.filter(lane => lane.bundles.length), unallocated: unallocated.length,
  });
}

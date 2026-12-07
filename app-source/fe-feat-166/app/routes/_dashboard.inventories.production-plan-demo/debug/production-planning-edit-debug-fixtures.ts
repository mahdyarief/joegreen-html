import type { RealPlanningEditData, RealPlanningSavedSource } from "~/sdk";
import { generateItemCode } from "~/lib/utils";
import { createProductionPlanningDebugFixture } from "./production-planning-debug-fixtures";
import { completePreviewOccupancy, debugLaneOccupancy, previewLaneOptions } from "./lane-occupancy-preview";

export const editDebugScenarios = [
  { value: "laneFull", label: "Lane - Saved Draft Becomes Full", purpose: "A saved Lane is now fully occupied by another Processed plan. Review Draft data has changed and click Reset calculations. Sources, requested PCS, date and Yard remain; bundles, Lane selections and Extra clear. Recalculate using the other lanes. This is local sample data, not real occupancy validation." },
  { value: "normal", label: "Saved Draft", purpose: "Restore 13 PCS / 4 bundles, including one Extra bundle, without recalculating." },
  { value: "remaining", label: "SO remaining reduced", purpose: "Requested 4 PCS stays unchanged while remaining becomes 3. Reset and correct the quantity." },
  { value: "product", label: "Product unavailable", purpose: "The Without SO product is unavailable. Reset, remove the source and choose an eligible product." },
  { value: "lane", label: "Lane unavailable", purpose: "One saved Lane needs configuration. Reset and allocate to other configured lanes." },
  { value: "capacity", label: "Lane capacity reduced", purpose: "One saved Lane now has 8 m, below its 9 m allocation. Reset and allocate again." },
  { value: "compatible", label: "Compatible changes", purpose: "Remaining still covers the request and a Lane without Extra has more capacity. Keep the saved allocation; no Reset." },
  { value: "mixed", label: "Multiple changes", purpose: "SO remaining is below the request, the Without SO product is unavailable and one Lane needs configuration. Review all issues, Reset once, correct Sources and allocate again." },
] as const;

export type EditDebugScenario = typeof editDebugScenarios[number]["value"];
const id = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

/** Local edit-data contract fixtures only. No API/cache, writer or alternate Reset rules. */
export function createPlanningEditDebugFixture(scenario: EditDebugScenario) {
  const supporting = createProductionPlanningDebugFixture("normal");
  // Preserve display samples while matching the response's UUID identity format.
  const productIds = new Map(supporting.products.map((row, index) => [row.id, id(200 + index)]));
  supporting.products.forEach(row => { row.id = productIds.get(row.id)!; });
  const requests = new Map<string, number>();
  let lineIndex = 0;
  for (const rows of supporting.orderLines.values()) for (const row of rows) {
    const requested = supporting.requestedPcs.get(row.id);
    row.id = id(300 + lineIndex++);
    row.ProductMasterId = productIds.get(row.ProductMasterId!)!;
    if (requested !== undefined) requests.set(row.id, requested);
  }
  supporting.requestedPcs = requests;
  supporting.yard.id = id(400);
  supporting.lanes.forEach((row, index) => { row.BcResourceId = id(410 + index); });
  const product = supporting.products[0];
  const sources: RealPlanningSavedSource[] = supporting.orders.map((order, index) => {
    const line = supporting.orderLines.get(order.id)![0];
    return {
      id: id(index + 1), sourceType: "SO", OrderId: order.id, OrderItemId: line.id,
      ProductMasterId: product.id, productCodeSnapshot: product.code,
      itemCodeSnapshot: line.itemCode!, productNameSnapshot: product.name,
      lengthMm: 2250, plannedQty: 4, thicknessMm: 100, diameterMm: 64,
      minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: product.maxPcsPerBundle,
      widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2!.toFixed(2),
      densityUsedKgPerM3: product.concreteDensityKgPerM3!, isDensityEstimated: false,
      concreteVolumeM3: null, orderCode: order.orderCode, customerPoNumber: order.customerPoNumber ?? null,
      displayOrder: 1, Project: { id: id(30 + index), code: order.Project!.code!, name: order.Project!.name! },
      Customer: { id: id(40 + index), company: order.Project!.Customer!.company! },
    };
  });
  const customProduct = supporting.products[1];
  sources.push({ ...sources[0], id: id(3), sourceType: "WITHOUT_SO", OrderId: null, OrderItemId: null,
    ProductMasterId: customProduct.id, productCodeSnapshot: customProduct.code,
    itemCodeSnapshot: generateItemCode(customProduct.code, 2250), productNameSnapshot: customProduct.name,
    dryWeightPerM2: customProduct.dryWeightPerM2!.toFixed(2),
    orderCode: null, customerPoNumber: null, displayOrder: null, Project: null, Customer: null });
  sources.push({ ...sources[2], id: id(4), sourceType: "EXTRA", ProductMasterId: product.id,
    productCodeSnapshot: product.code, productNameSnapshot: product.name,
    dryWeightPerM2: product.dryWeightPerM2!.toFixed(2), plannedQty: 1, lengthMm: 1000,
    itemCodeSnapshot: generateItemCode(product.code, 1000), minPcsPerBundle: null, maxPcsPerBundle: null });
  supporting.withoutSo = [{ ...supporting.withoutSo[0], id: `without-so:${customProduct.id}:2250`,
    ProductMasterId: customProduct.id, itemCode: sources[2].itemCodeSnapshot,
    snapProductCode: customProduct.code, snapProductName: customProduct.name,
    dryWeightPerM2: customProduct.dryWeightPerM2, panelType: "XS_T_SHAPE" }];
  for (const source of sources) source.concreteVolumeM3 = (
    Number(source.dryWeightPerM2) * (source.widthMm! / 1000) * (source.lengthMm / 1000)
    * source.plannedQty / source.densityUsedKgPerM3
  ).toFixed(6);

  const data: RealPlanningEditData = {
    draft: {
      id: id(100), code: "DEBUG-PP-2611-00001", version: 1, productionDueDate: "2026-11-23",
      YardConfigurationId: supporting.yard.id, sources,
      lanes: supporting.lanes.slice(0, 3).map((lane, index) => ({
        id: id(10 + index), BcResourceId: lane.BcResourceId, laneCode: lane.no, capacityMm: lane.capacityMm!,
      })),
      bundleGroups: sources.map((source, index) => ({
        ProductionPlanningSourceId: source.id, ProductionPlanningLaneId: id(index === 3 ? 10 : 10 + index),
        piecesCount: source.plannedQty, bundleCount: 1,
      })),
    },
    current: {
      salesOrders: supporting.orders.map(order => ({ id: order.id, deliveryStartDate: "2026-11-23",
        deliveryEndDate: "2026-11-27", customerRegistrationNumber: order.Project?.Customer?.registrationNumber ?? null })),
      sources: sources.map(source => ({
        ProductionPlanningSourceId: source.id, ProductMasterId: source.ProductMasterId,
        itemCode: source.itemCodeSnapshot, lengthMm: source.lengthMm,
        quantity: source.sourceType === "SO" ? 8 : null,
        qtyProductionPlanned: source.sourceType === "SO" ? 2 : null,
        qtyRemainingToPlan: source.sourceType === "SO" ? 6 : null,
        thicknessMm: source.thicknessMm, diameterMm: source.diameterMm,
        panelType: source.ProductMasterId === customProduct.id ? "XS_T_SHAPE" : "XS_L_SHAPE",
        minPcsPerBundle: source.minPcsPerBundle, maxPcsPerBundle: source.maxPcsPerBundle,
        minLengthMm: source.sourceType === "SO" ? null : product.minLengthMm,
        maxLengthMm: source.sourceType === "SO" ? null : product.maxLengthMm,
        lengthStepMm: source.sourceType === "SO" ? null : product.lengthStepMm,
        widthMm: source.widthMm, dryWeightPerM2: source.dryWeightPerM2,
        concreteDensityKgPerM3: source.densityUsedKgPerM3, densityUsedKgPerM3: source.densityUsedKgPerM3,
        isDensityEstimated: false, concreteVolumeM3: source.concreteVolumeM3,
      })),
      yard: { id: supporting.yard.id, name: supporting.yard.name, status: "ACTIVE" },
      lanes: supporting.lanes.slice(0, 3).map((lane, index) => ({
        ProductionPlanningLaneId: id(10 + index), laneStatus: "CONFIGURED", capacityMm: lane.capacityMm,
        ...debugLaneOccupancy(lane.capacityMm),
      })),
      volumeState: "COMPLETE", concreteVolumeM3: sources.reduce((sum, source) => sum + Number(source.concreteVolumeM3), 0).toFixed(6),
    },
    validation: { requiresReset: false, issues: [] },
  };
  const issue = (path: string, message: string) => { data.validation.issues.push({ path, message }); };
  if (scenario === "laneFull") {
    const lane = supporting.lanes[0];
    supporting.previewOccupancy = {
      [lane.no]: { occupiedMm: lane.capacityMm!, availableMm: 0, occupiedGroupKey: "100:64" },
    };
    supporting.lanes.push({ ...supporting.lanes[1], BcResourceId: id(420), no: "M-REPLACEMENT", name: "Debug Replacement Lane" });
    issue("draft.lanes.0", "This saved Lane is now full. Reset calculations and choose lanes with available capacity.");
  }
  if (scenario === "remaining" || scenario === "mixed") {
    Object.assign(data.current.sources[0], { qtyProductionPlanned: 5, qtyRemainingToPlan: 3 });
    Object.assign(supporting.orderLines.get(supporting.orders[0].id)![0], { qtyProductionPlanned: 5, qtyRemainingToPlan: 3 });
    issue("draft.sources.0.plannedQty", `The remaining quantity for order ${sources[0].orderCode}, item ${sources[0].itemCodeSnapshot} is now 3 PCS. Change the requested quantity to at most 3 PCS.`);
  }
  if (scenario === "product" || scenario === "mixed") {
    Object.assign(data.current.sources[2], { ProductMasterId: null, itemCode: null, thicknessMm: null,
      diameterMm: null, panelType: null, minPcsPerBundle: null, maxPcsPerBundle: null,
      widthMm: null, dryWeightPerM2: null, concreteDensityKgPerM3: null, densityUsedKgPerM3: 1000,
      isDensityEstimated: true, concreteVolumeM3: null, minLengthMm: null, maxLengthMm: null, lengthStepMm: null });
    data.current.volumeState = "PARTIAL";
    data.current.concreteVolumeM3 = data.current.sources.reduce((sum, source) => sum + Number(source.concreteVolumeM3), 0).toFixed(6);
    issue("draft.sources.2", "A selected source is no longer eligible. Review Sources before continuing.");
    issue("draft.sources.2", "This source does not have a valid item code. Review its source data.");
    issue("draft.sources.2", "Required technical data for this source is unavailable. Review Sources.");
    issue("draft.sources.2", "The bundle division is invalid. Review Sources and run Auto Bundle again.");
    // Remove only the Without SO selection; the saved SO snapshots remain independent.
    supporting.withoutSo = [];
    supporting.products = supporting.products.filter(option => option.id !== customProduct.id);
  }
  if (scenario === "lane" || scenario === "capacity" || scenario === "mixed") {
    const laneIndex = 1; // Lane 1 hosts Extra; isolate this scenario from the Extra eligibility rule.
    if (scenario === "lane" || scenario === "mixed") {
      Object.assign(data.current.lanes[laneIndex], { laneStatus: "NEEDS_CONFIGURATION", capacityMm: null });
      Object.assign(supporting.lanes[laneIndex], { laneStatus: "NEEDS_CONFIGURATION", capacityMm: null, disabledReason: "This Lane must be configured again before it can be used." });
      issue("draft.lanes.1", "This Lane must be configured again before it can be used.");
    } else {
      data.current.lanes[laneIndex].capacityMm = 8000;
      supporting.lanes[laneIndex].capacityMm = 8000;
      issue("draft.lanes.1", "The allocation exceeds a selected Lane's capacity. Review Auto Lane.");
    }
    supporting.lanes.push({ ...supporting.lanes[0], BcResourceId: id(420), no: "M-REPLACEMENT", name: "Debug Replacement Lane" });
  } else if (scenario === "compatible") {
    Object.assign(data.current.sources[0], { qtyProductionPlanned: 3, qtyRemainingToPlan: 5 });
    Object.assign(supporting.orderLines.get(supporting.orders[0].id)![0], { qtyProductionPlanned: 3, qtyRemainingToPlan: 5 });
    data.current.lanes[1].capacityMm = 12000;
    supporting.lanes[1].capacityMm = 12000;
  }
  supporting.previewOccupancy = completePreviewOccupancy(supporting.lanes, supporting.previewOccupancy);
  supporting.lanes = previewLaneOptions(supporting.lanes, supporting.previewOccupancy);
  data.current.lanes = data.current.lanes.map((lane, index) => {
    const option = supporting.lanes.find(option => option.BcResourceId === data.draft.lanes[index].BcResourceId)!;
    return { ...lane, ...debugLaneOccupancy(option.capacityMm, supporting.previewOccupancy?.[option.no]) };
  });
  data.validation.requiresReset = data.validation.issues.length > 0;
  return { scenario, data, supporting, expected: {
    requiresReset: data.validation.requiresReset, savedPcs: 13, savedBundles: 4, savedLanes: 3,
    resetRegularPcs: 12, resetExtraCount: 0, preserveRequestedPcs: 4,
  } };
}

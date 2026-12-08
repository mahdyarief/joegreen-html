import { read, numeric, iso } from "./staging-preview.js";
import { concreteDensity } from "./concrete-density.js";
import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { allocateLanes, processAutoBundles } from "../pages/inventories/production-planning-logic.js";
import { planningVolumeLine, summarizeConcreteVolume } from "../pages/inventories/production-planning-volume.js";

// Mock only: use the staged stock plan's lane, panel dimensions and scan relationship to simulate a short run.
export function stockPlanningSample({ productById, yardById, actors, items }) {
  const reference = read("tb_production_planning").find(row => row.sourceCategory === "WITHOUT_SALES_ORDER");
  const row = read("tb_production_planning_source").find(source => source.ProductionPlanningId === reference.id);
  const lane = read("tb_production_planning_lane").find(row => row.ProductionPlanningId === reference.id);
  const refPo = read("tb_production_planning_po").find(row => row.ProductionPlanningId === reference.id);
  const refPoLine = read("tb_production_planning_po_line").find(row => row.ProductionPlanningPoId === refPo.id);
  const referenceBundles = read("tb_production_planning_bundle").filter(row => row.ProductionPlanningPoLineId === refPoLine.id);
  const scannedIds = new Set(read("tb_inventory_movement_bundle").map(row => row.ProductionPlanningBundleId));
  const product = productById.get(row.ProductMasterId);
  const yard = yardById.get(reference.YardConfigurationId);
  const source = { ...numeric(row, "lengthMm widthMm dryWeightPerM2 thicknessMm diameterMm"),
    OrderId: null, OrderItemId: null, panelType: product.panelType, displayOrder: 1,
    minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: product.maxPcsPerBundle,
    plannedQty: 3 * product.maxPcsPerBundle + product.minPcsPerBundle,
    densityUsedKgPerM3: undefined, isDensityEstimated: false,
    concreteDensityKgPerM3: concreteDensity.byPanelType[product.panelType], fallbackDensityKgPerM3: concreteDensity.fallback };
  const laneOption = { id: lane.id, BcResourceId: lane.BcResourceId, laneCode: lane.laneCodeSnapshot, capacityMm: Number(lane.capacityMm) };
  const auto = processAutoBundles([{ ...source, quantity: source.plannedQty, kind: source.sourceType }]);
  const { lanes } = allocateLanes(auto, [laneOption]);
  const volume = summarizeConcreteVolume([planningVolumeLine(source)], true);
  const identities = [refPo.id, refPoLine.id, ...referenceBundles.map(bundle => bundle.id)];
  const createdAt = iso(reference.createdAt);
  const plan = buildPlanningDetail({ id: reference.id, code: mockPlanningCode(createdAt, 1), status: "PROCESSED", version: 1,
    shift: reference.shift, productionDueDate: reference.productionDueDate, YardConfigurationId: yard.id,
    yardCode: yard.code, yardName: yard.name, createdAt, ProcessedByAccount: actors.get(reference.ProcessedByAccountId),
    CreatedByAccount: actors.get(reference.CreatedByAccountId),
  }, { sources: [source], laneRows: lanes, volume, items, findProduct: id => productById.get(id), makeId: () => identities.shift() });
  plan.pos.forEach(po => { po.bcProductionOrderCreateStatus = 3; });
  // A single bundle was received before the mock lane was validated. The rest were never produced.
  plan.bundles.forEach(bundle => {
    const inStock = scannedIds.has(bundle.id);
    Object.assign(bundle, { status: inStock ? "IN_STOCK" : "INVALID", hasBeenStockedIn: inStock, validationLocked: true,
      qrGenerated: true, qrPrintedAt: iso(lane.qrPrintedAt) });
  });
  const validation = { note: lane.stockInValidationNote, validatedAt: iso(lane.stockInValidatedAt),
    validatedBy: actors.get(lane.StockInValidatedByAccountId), returnedBySource: {} };
  return { plan, validation: [`${plan.id}:${lane.id}`, validation] };
}

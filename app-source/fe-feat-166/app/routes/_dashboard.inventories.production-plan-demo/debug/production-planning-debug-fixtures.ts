import type { RealPlanningLaneOption, RealPlanningYardOption } from "~/sdk";
import type { PlanningOrder, SalesOrderLine } from "~/lib/production-plan-demo-bundles";
import { generateItemCode } from "~/lib/utils";
import type { WithoutSoSource } from "../planning-state";
import type { ProductionPlanningDebugScenario } from "./production-planning-debug";
import { completePreviewOccupancy, debugLaneOccupancy, previewLaneOptions, type PreviewLaneOccupancy } from "./lane-occupancy-preview";

/** Display metadata sampled from LOCAL Product Master; all identities below are synthetic. */
export const debugProducts = [
  { id: "debug-product-l-joint", code: "PL1006404300XXXXN00", name: "Joe Green Wall Panel - L Joint (NW)", panelType: "XS_L_SHAPE", thicknessMm: 100, diameterMm: 64, widthMm: 300, dryWeightPerM2: 148.36, minLengthMm: 100, maxLengthMm: 3350, lengthStepMm: 50, concreteDensityKgPerM3: 2370, minPcsPerBundle: 4, maxPcsPerBundle: 6 },
  { id: "debug-product-t-joint", code: "PT1006404300XXXXN00", name: "Joe Green Wall Panel - T Joint (NW)", panelType: "XS_T_SHAPE", thicknessMm: 100, diameterMm: 64, widthMm: 300, dryWeightPerM2: 143.81, minLengthMm: 100, maxLengthMm: 3350, lengthStepMm: 50, concreteDensityKgPerM3: 2370, minPcsPerBundle: 4, maxPcsPerBundle: 6 },
  { id: "debug-product-waterproof", code: "PW1004007600XXXXN00", name: "Joe Green Wall Panel - Water Proofing Hollow (N)", panelType: "XS_WATERPROOF", thicknessMm: 100, diameterMm: 40, widthMm: 600, dryWeightPerM2: 198.75, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, concreteDensityKgPerM3: null, minPcsPerBundle: 4, maxPcsPerBundle: 6 },
] satisfies DebugProduct[];

export type DebugProduct = {
  id: string; code: string; name: string;
  panelType: SalesOrderLine["panelType"];
  thicknessMm: number; diameterMm: number; widthMm: number | null;
  dryWeightPerM2: number | null; concreteDensityKgPerM3: number | null;
  minLengthMm: number; maxLengthMm: number; lengthStepMm: number;
  minPcsPerBundle: number; maxPcsPerBundle: number;
};

type DebugExpectation = {
  sourceCount: number; regularPcs: number; regularBundles: number;
  volume: "COMPLETE" | "ESTIMATED" | "NOT_CALCULATED";
  allocation: "COMPLETE" | "INCOMPLETE";
  canReachSummary: boolean; canSimulateProcess: boolean;
  exceededLimit?: "sources" | "lanes" | "bundles";
};

export type ProductionPlanningDebugFixture = {
  scenario: ProductionPlanningDebugScenario;
  orders: PlanningOrder[];
  orderLines: Map<number, SalesOrderLine[]>;
  /** Requested PCS stays separate from full ordered and committed quantities. */
  requestedPcs: Map<string, number>;
  withoutSo: WithoutSoSource[];
  products: DebugProduct[];
  yard: RealPlanningYardOption;
  lanes: RealPlanningLaneOption[];
  previewOccupancy?: Record<string, PreviewLaneOccupancy>;
  expected: DebugExpectation;
};

function order(id: number, long: boolean): PlanningOrder {
  return {
    id, orderCode: `DEBUG-SO-${id}`, customerPoNumber: long ? "DEBUG-CUSTOMER-PO-" + "REFERENCE-".repeat(12) : `DEBUG-PO-${id}`,
    Project: { code: `DEBUG-PROJECT-${id}`, name: long ? "Debug Project " + "Long Project Name ".repeat(8) : "Debug Construction Project",
      Customer: { registrationNumber: `DEBUG-CUSTOMER-${id}`, company: long ? "Debug Company " + "Long Company Name ".repeat(8) : "Debug Construction Company" } },
  };
}

function line(product: DebugProduct, header: PlanningOrder, index: number, quantity: number, planned: number, length: number): SalesOrderLine {
  return {
    id: `debug-so-line-${header.id}-${index}`, ItemId: null, ProductMasterId: product.id,
    orderId: header.id, orderCode: header.orderCode, displayOrder: index,
    itemCode: generateItemCode(product.code, length), snapProductCode: product.code,
    snapProductName: product.name, snapDisplaySpecification: `${product.thicknessMm} mm / ${product.diameterMm} mm / ${product.widthMm ?? "-"} mm`,
    category: "PANEL", quantity, qtyProductionPlanned: planned, qtyRemainingToPlan: quantity - planned,
    lengthMm: length, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, panelType: product.panelType,
    minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: product.maxPcsPerBundle,
    snapWidthMm: product.widthMm, snapDryWeightPerM2: product.dryWeightPerM2,
    concreteDensityKgPerM3: product.concreteDensityKgPerM3,
  };
}

/** Fresh copies per selection; no API, cache, persistence or precomputed allocation. */
export function createProductionPlanningDebugFixture(scenario: ProductionPlanningDebugScenario): ProductionPlanningDebugFixture {
  const long = scenario === "long", boundary = scenario === "boundary";
  const occupancy = scenario === "laneMixed" || scenario === "laneFull";
  const reduce = scenario === "reduce" || scenario === "reduceLong" || occupancy;
  const products: DebugProduct[] = debugProducts.map(product => ({ ...product,
    name: long ? `${product.name} — ${"Long Product Display Name ".repeat(6)}` : product.name,
  }));
  const selectedProduct = products[scenario === "estimated" ? 2 : 0];
  if (scenario === "notCalculated") selectedProduct.dryWeightPerM2 = null;
  const orders = [order(900001, long), order(900002, long)];
  if (scenario === "reduceLong") orders.forEach((header, index) => {
    header.orderCode = `DEBUG-SO-LONG-REFERENCE-20261127-${index + 1}`.padEnd(35, "X");
  });
  const orderLines = new Map<number, SalesOrderLine[]>(), requestedPcs = new Map<string, number>();
  for (const header of orders) {
    const rows = Array.from({ length: boundary ? 50 : 1 }, (_, index) => line(selectedProduct, header, index + 1, boundary ? 80 : reduce ? 20 : 8, boundary ? 10 : 2, boundary ? 1000 : 2250));
    if (scenario === "reduceLong") rows.forEach(row => { row.itemCode = `${row.itemCode}-DEBUG-WRAP-01`.slice(0, 33); });
    for (const row of rows) requestedPcs.set(row.id, boundary ? 60 : reduce ? 12 : 4);
    if (!boundary) {
      // Excluded rows exercise remaining=0 and an unselected remainder candidate.
      rows.push(line(selectedProduct, header, 2, 8, 8, 2250));
      rows.push(line(selectedProduct, header, 3, 7, 0, 2250));
    }
    orderLines.set(header.id, rows);
  }
  const withoutSo: WithoutSoSource[] = boundary ? [] : [{
    kind: "WITHOUT_SO", id: `without-so:${selectedProduct.id}:2250`, ProductMasterId: selectedProduct.id,
    category: "PANEL", itemCode: generateItemCode(selectedProduct.code, 2250),
    snapProductCode: selectedProduct.code, snapProductName: selectedProduct.name, snapDisplaySpecification: "100 mm panel",
    lengthMm: 2250, qtyToPlan: reduce ? 12 : 4, thicknessMm: selectedProduct.thicknessMm, diameterMm: selectedProduct.diameterMm,
    panelType: selectedProduct.panelType, minPcsPerBundle: 4, maxPcsPerBundle: 6,
    widthMm: selectedProduct.widthMm, dryWeightPerM2: selectedProduct.dryWeightPerM2,
    concreteDensityKgPerM3: selectedProduct.concreteDensityKgPerM3,
  }];
  const lanes = Array.from({ length: boundary ? 100 : 3 }, (_, index): RealPlanningLaneOption => {
    const capacityMm = occupancy ? 100000 : boundary ? 60000 : scenario === "capacity" ? 8000 : reduce ? 30000 : scenario === "extraSpace" ? 40000 : 10000;
    return {
      BcResourceId: `debug-resource-${index + 1}`,
      no: long ? `DEBUG-YARD-NORTH-PRODUCTION-LANE-${String(index + 1).padStart(3, "0")}` : `M-${String(index + 1).padStart(3, "0")}`,
      name: `Debug Lane ${index + 1}`, laneStatus: "CONFIGURED",
      capacityMm, ...debugLaneOccupancy(capacityMm), disabledReason: null,
    };
  });
  if (!boundary) lanes.push(
    { BcResourceId: "debug-resource-new", no: "M-NEW", name: "Debug New Lane", laneStatus: "NEW", capacityMm: null, ...debugLaneOccupancy(null), disabledReason: "Configure this lane before use." },
    { BcResourceId: "debug-resource-returning", no: "M-RETURNING", name: "Debug Returning Lane", laneStatus: "NEEDS_CONFIGURATION", capacityMm: null, ...debugLaneOccupancy(null), disabledReason: "Reconfigure this returning lane before use." },
  );
  let previewOccupancy: Record<string, PreviewLaneOccupancy> | undefined;
  if (occupancy) {
    lanes.push({ ...lanes[0], BcResourceId: "debug-resource-full", no: "M-FULL", name: "Debug Full Lane" });
    previewOccupancy = {
      "M-001": { occupiedMm: 0, availableMm: 100000, occupiedGroupKey: null },
      "M-002": { occupiedMm: 60000, availableMm: 40000, occupiedGroupKey: "100:64" },
      "M-003": { occupiedMm: 60000, availableMm: 40000, occupiedGroupKey: "150:64" },
      "M-FULL": { occupiedMm: 100000, availableMm: 0, occupiedGroupKey: "100:64" },
    };
    // Twenty-one visible cards in Mixed Availability, including the disabled Full option.
    for (let index = 4; index <= 18; index++) {
      const no = `M-${String(index).padStart(3, "0")}`;
      lanes.push({ ...lanes[0], BcResourceId: `debug-resource-${index}`, no, name: `Debug Lane ${index}` });
      const occupiedMm = index % 3 === 0 ? 60000 : index % 3 === 1 ? 25000 : 0;
      previewOccupancy[no] = { occupiedMm, availableMm: 100000 - occupiedMm,
        occupiedGroupKey: occupiedMm === 0 ? null : index % 3 === 0 ? "150:64" : "100:64" };
    }
    if (scenario === "laneFull") for (const code of Object.keys(previewOccupancy)) {
      previewOccupancy[code] = { occupiedMm: 100000, availableMm: 0, occupiedGroupKey: "100:64" };
    }
  }
  previewOccupancy = completePreviewOccupancy(lanes, previewOccupancy);
  return {
    scenario, orders, orderLines, requestedPcs, withoutSo, products,
    yard: { id: "debug-yard-configuration", code: "M1", name: long ? "Debug Yard " + "Long Yard Name ".repeat(8) : "Debug Manual Yard" },
    lanes: previewLaneOptions(lanes, previewOccupancy), previewOccupancy,
    expected: { sourceCount: boundary ? 100 : 3, regularPcs: boundary ? 6000 : reduce ? 36 : 12, regularBundles: boundary ? 1000 : reduce ? 6 : 3,
      volume: scenario === "estimated" ? "ESTIMATED" : scenario === "notCalculated" ? "NOT_CALCULATED" : "COMPLETE",
      allocation: scenario === "capacity" || scenario === "laneFull" ? "INCOMPLETE" : "COMPLETE",
      canReachSummary: !["capacity", "laneFull"].includes(scenario), canSimulateProcess: !["capacity", "laneFull", "estimated", "notCalculated"].includes(scenario) },
  };
}

/** Derive independent over-limit samples without adding more top-level scenarios. */
export function createBoundaryOverflowFixture(limit: "sources" | "lanes" | "bundles") {
  const fixture = createProductionPlanningDebugFixture("boundary");
  const firstOrder = fixture.orders[0];
  const rows = fixture.orderLines.get(firstOrder.id)!;
  if (limit === "sources") {
    const header = order(900003, false);
    const additional = line(fixture.products[0], header, 1, 80, 10, 1000);
    fixture.orders.push(header);
    fixture.orderLines.set(header.id, [additional]);
    fixture.requestedPcs.set(additional.id, 60);
    fixture.expected.sourceCount = 101;
    fixture.expected.regularPcs = 6060;
    fixture.expected.regularBundles = 1010;
  } else if (limit === "lanes") {
    fixture.lanes.push({ ...fixture.lanes[0], BcResourceId: "debug-resource-101", no: "M-101" });
  } else {
    fixture.requestedPcs.set(rows[0].id, 61);
    fixture.expected.regularPcs = 6001;
    fixture.expected.regularBundles = 1001;
  }
  fixture.previewOccupancy = completePreviewOccupancy(fixture.lanes, fixture.previewOccupancy);
  fixture.lanes = previewLaneOptions(fixture.lanes, fixture.previewOccupancy);
  fixture.expected.exceededLimit = limit;
  // More options are allowed; the selector/allocator caps the selected lanes.
  fixture.expected.canReachSummary = limit === "lanes";
  fixture.expected.canSimulateProcess = limit === "lanes";
  return fixture;
}

import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { planningVolumeLine, summarizeConcreteVolume } from "../pages/inventories/production-planning-volume.js";
import { generatePanelCode, panelSpecification } from "../pages/master-data/product-logic.js";
import { products as masterProducts } from "./products.js";
export const uuid = n => `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const dateOffset = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
export const products = masterProducts.slice(0, 10).map(({ id, thicknessMm, diameterMm, hollowCount, widthMm, wiredCode }, i) => {
  // Panel geometry comes from js/mock/products.js (products). Preserve the historical XS, X2 and X3 item variants.
  const panel = { panelType: ["XS", "X2", "X3"][i % 3], thicknessMm, diameterMm, hollowCount, widthMm, wireType: "WIRED", wiredCode };
  return { id, ...panel, code: generatePanelCode(panel), name: `JOE Green Wall Panel ${i + 1}`, category: "PANEL", status: "PUBLISHED", displaySpecification: panelSpecification(panel), unitOfMeasure: "PCS", unitWeightKg: 80, minLengthMm: 1000, maxLengthMm: 6000, lengthStepMm: 100, minPcsPerBundle: 4, maxPcsPerBundle: 6, dryWeightPerM2: 50, concreteDensityKgPerM3: i === 9 ? null : 2400 };
});
export const yards = Array.from({ length: 3 }, (_, i) => ({ id: uuid(i + 1), code: `YARD-${i + 1}`, name: `Production Yard ${i + 1}`, lanes: Array.from({ length: 9 }, (_, j) => ({ id: uuid(100 + i * 10 + j), BcResourceId: uuid(100 + i * 10 + j), laneCode: `L${String(j + 1).padStart(2, "0")}`, capacityMm: j === 7 ? 1000 : 360000, otherUsedMm: 0, ready: j !== 5, status: j === 5 ? "NOT_READY" : "READY" })) }));
export const salesOrders = Array.from({ length: 26 }, (_, i) => ({ id: i + 1, orderCode: `SO-2026-${String(i + 1).padStart(4, "0")}`, customerPoNumber: `PO-${i + 1}`, status: "order_confirmed", deliveryStartDate: dateOffset(i - 13), deliveryEndDate: dateOffset(i - 11), Project: { id: i % 14 + 1, code: `PRJ-${i % 14 + 1}`, name: `Green Project ${i % 14 + 1}`, Customer: { id: `customer-${i % 5 + 1}`, code: `C-${i % 5 + 1}`, company: `Green Construction ${i % 5 + 1}` } },
  lines: Array.from({ length: i === 0 ? 25 : 2 + i % 4 }, (_, j) => { const p = products[j % products.length]; const quantity = 24 + j * 2; return { id: (i + 1) * 100 + j + 1, orderId: i + 1, displayOrder: j + 1, ProductMasterId: p.id, itemCode: generateItemCode(p.code, 3000), snapProductCode: p.code, snapProductName: p.name, snapDisplaySpecification: p.displaySpecification, category: "PANEL", lengthMm: 3000, quantity, qtyProductionPlanned: 0, qtyRemainingToPlan: quantity, thicknessMm: p.thicknessMm, diameterMm: p.diameterMm, minPcsPerBundle: p.minPcsPerBundle, maxPcsPerBundle: p.maxPcsPerBundle, snapWidthMm: p.widthMm, snapDryWeightPerM2: p.dryWeightPerM2, concreteDensityKgPerM3: p.concreteDensityKgPerM3 }; }) }));
export const planningToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

export const plannings = Array.from({ length: 26 }, (_, i) => {
  const isLaneReportSeed = i >= 22;
  const laneIndex = i === 25 ? 1 : 0;
  const order = salesOrders[i % salesOrders.length], line = order.lines[laneIndex], product = products[laneIndex];
  const yard = yards[isLaneReportSeed ? 0 : i % yards.length], id = uuid(1000 + i);
  const status = i < 14 || isLaneReportSeed ? "PROCESSED" : "DRAFT";
  const count = i === 0 ? 24 : isLaneReportSeed ? [7, 4, 10, 6][i - 22] : 4;
  const withoutSO = i === 25 || (i % 3 === 2 && !isLaneReportSeed);
  const sources = [{ id: `${id}-source`, sourceType: withoutSO ? "WITHOUT_SO" : "SO", OrderId: withoutSO ? null : order.id, OrderItemId: withoutSO ? null : line.id, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, displaySpecification: product.displaySpecification, lengthMm: 3000, plannedQty: count * 6, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: i === 21 ? null : product.concreteDensityKgPerM3, isDensityEstimated: false, concreteVolumeM3: i === 21 ? null : String(count * .12), orderCode: withoutSO ? null : order.orderCode, customerPoNumber: withoutSO ? null : order.customerPoNumber, displayOrder: 1, Project: withoutSO ? null : order.Project, Customer: withoutSO ? null : order.Project.Customer }];
  if (i % 3 === 1) sources.push({ ...sources[0], id: `${id}-extra`, sourceType: "EXTRA", OrderId: null, OrderItemId: null, orderCode: null, customerPoNumber: null, Project: null, Customer: null, plannedQty: 6 });
  const lanes = [{ ...yard.lanes[laneIndex], id: uuid(2000 + i), thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, usedMm: (count + sources.length - 1) * 18000, balanceMm: 360000 - (count + sources.length - 1) * 18000 }];
  const pos = [{ id: `${id}-po`, poType: "REGULAR", ProductionPlanningLaneId: lanes[0].id, bcProdOrderNo: status === "PROCESSED" ? `BC-PO-${i + 1}` : null, bcProductionOrderCreateStatus: 3 }];
  const poLines = sources.map((s, j) => ({ id: `${id}-pol-${j}`, ProductionPlanningPoId: pos[0].id, ProductionPlanningSourceId: s.id, ProductionPlanningLaneId: lanes[0].id, allocatedQty: s.plannedQty, bundleCount: s.plannedQty / 6 }));
  const bundles = poLines.flatMap((pl, j) => Array.from({ length: pl.bundleCount }, (_, k) => ({ id: uuid(10000 + i * 100 + j * 30 + k), ProductionPlanningPoLineId: pl.id, bundleCode: `PP-${i + 1}-B${j * 30 + k + 1}`, piecesCount: 6, status: status === "DRAFT" ? "QR_GENERATED" : i % 3 === 0 ? "IN_STOCK" : i % 3 === 1 && k === 0 ? "IN_STOCK" : "QR_GENERATED", File: null })));
  if (i === 22) Object.assign(bundles.at(-1), { status: "PENDING_QR", qrGenerated: false });
  if (status === "PROCESSED" && sources[0].sourceType === "SO") { line.qtyProductionPlanned += sources[0].plannedQty; line.quantity = Math.max(line.quantity, line.qtyProductionPlanned); line.qtyRemainingToPlan = line.quantity - line.qtyProductionPlanned; }
  return { id, code: `PP-${new Date().toISOString().slice(0, 7).replace("-", "")}-${String(i + 1).padStart(3, "0")}`, status, version: 1, shift: i === 24 ? "NIGHT" : "DAY", productionDueDate: isLaneReportSeed ? planningToday() : `${new Date().toISOString().slice(0, 7)}-${String(i % 27 + 1).padStart(2, "0")}`, YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name, sourceCategory: withoutSO ? "WITHOUT_SALES_ORDER" : sources.length > 1 ? "SALES_ORDER_CUSTOM" : "SALES_ORDER_ONLY", totalPcs: sources.reduce((s, r) => s + r.plannedQty, 0), totalBundles: bundles.length, salesOrderCount: sources.filter(s => s.sourceType === "SO").length, laneCount: 1, totalPanelLengthMm: sources.reduce((s, r) => s + r.plannedQty * r.lengthMm, 0), concreteVolumeM3: i === 21 ? null : (count + sources.length - 1) * .12, volumeState: i === 21 ? "PARTIAL" : "COMPLETE", qrStatus: i % 2 ? "NOT_GENERATED" : "GENERATED", sources, lanes, pos, poLines, bundles, exportStatus: lanes.map(l => ({ id: l.id, laneCode: l.laneCode, exportStatus: i % 2 ? "PENDING" : "READY", ExportUploadId: null })), CreatedByAccount: { id: 1, fullName: "Admin Joe Green" }, createdAt: new Date().toISOString(), permissions: { canEdit: status === "DRAFT", canDelete: status === "DRAFT" && ![15, 16].includes(i) }, requiresReset: i === 20 };
});

// A single Day report demonstrates each lifecycle state, with a separate Night plan on L01.
export const laneLifecycleDemo = plannings[22];
for (const bundle of laneLifecycleDemo.bundles) {
  if (bundle.status !== "PENDING_QR") bundle.status = "QR_GENERATED";
}
const demoLaneStates = [
  [1, ["QR_GENERATED", "QR_GENERATED"], 1],
  [2, ["IN_STOCK", "QR_GENERATED"], 2],
  [3, ["IN_STOCK"], 1],
  [4, ["IN_STOCK", "INVALID"], 2],
  [6, ["PENDING_QR", "PENDING_QR"], 0],
];
for (const [laneIndex, statuses, printedCount] of demoLaneStates) {
  const configuredLane = yards[0].lanes[laneIndex];
  const product = products[laneIndex % 3];
  const lengthMm = 3000;
  const prefix = `${laneLifecycleDemo.id}-demo-${laneIndex}`;
  const usedMm = lengthMm * 6 * statuses.length;
  const lane = { ...configuredLane, id: uuid(2050 + laneIndex), thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, usedMm, balanceMm: configuredLane.capacityMm - usedMm };
  const source = {
    id: `${prefix}-source`, sourceType: "WITHOUT_SO", ProductMasterId: product.id,
    productNameSnapshot: product.name, itemCodeSnapshot: generateItemCode(product.code, lengthMm),
    displaySpecification: product.displaySpecification, lengthMm, plannedQty: 6 * statuses.length,
    thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm,
    dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: product.concreteDensityKgPerM3,
  };
  const po = { id: `${prefix}-po`, ProductionPlanningLaneId: lane.id, poType: "REGULAR", bcProdOrderNo: `BC-PO-23-${lane.laneCode}`, bcProductionOrderCreateStatus: 3 };
  const line = { id: `${prefix}-line`, ProductionPlanningPoId: po.id, ProductionPlanningSourceId: source.id, ProductionPlanningLaneId: lane.id, allocatedQty: source.plannedQty, bundleCount: statuses.length };
  laneLifecycleDemo.lanes.push(lane);
  laneLifecycleDemo.sources.push(source);
  laneLifecycleDemo.pos.push(po);
  laneLifecycleDemo.poLines.push(line);
  laneLifecycleDemo.exportStatus.push({ id: lane.id, laneCode: lane.laneCode, exportStatus: "READY", ExportUploadId: null });
  laneLifecycleDemo.bundles.push(...statuses.map((status, index) => ({
    id: uuid(13000 + laneIndex * 10 + index), ProductionPlanningPoLineId: line.id,
    bundleCode: `PP-23-${lane.laneCode}-B${index + 1}`, piecesCount: 6, status, File: null,
    qrGenerated: status !== "PENDING_QR", qrPrintedAt: index < printedCount ? laneLifecycleDemo.createdAt : null,
    validationLocked: laneIndex === 4,
  })));
  laneLifecycleDemo.totalPcs += source.plannedQty;
  laneLifecycleDemo.totalPanelLengthMm += usedMm;
}
laneLifecycleDemo.laneCount = laneLifecycleDemo.lanes.length;
laneLifecycleDemo.totalBundles = laneLifecycleDemo.bundles.length;

// Snapshots use the same dry-mass/density calculation as the real wizard.
export function refreshPlanningVolumeSnapshot(planning) {
  const volume = summarizeConcreteVolume(planning.sources.map(planningVolumeLine), true);
  planning.concreteVolumeM3 = volume.availableM3;
  planning.volumeState = volume.unavailableLines ? "PARTIAL" : "COMPLETE";
  planning.sources.forEach((source, i) => {
    source.concreteVolumeM3 = volume.rows[i].volumeM3 == null ? null : String(volume.rows[i].volumeM3);
    source.isDensityEstimated = volume.rows[i].isDensityEstimated ?? false;
  });
}

for (const planning of plannings) {
  const extraLines = planning.poLines.filter(line => planning.sources.find(source => source.id === line.ProductionPlanningSourceId)?.sourceType === "EXTRA");
  if (extraLines.length) {
    const extraPo = { ...planning.pos[0], id: `${planning.id}-extra-po`, poType: "EXTRA", ProductionPlanningLaneId: null, bcProdOrderNo: planning.status === "PROCESSED" ? `BC-PO-${planning.code}-EXTRA` : null };
    planning.pos.push(extraPo); extraLines.forEach(line => line.ProductionPlanningPoId = extraPo.id);
  }
  refreshPlanningVolumeSnapshot(planning);
}

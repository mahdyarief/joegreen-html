import { planningYards } from "./planning-master-data.js";
import { laneUsageForSlot, hasGeneratedQr } from "./production-plannings.js";
import { plannings, salesOrders } from "../mock/production-plannings.js";
import { validations } from "../mock/production-plan-reports.js";
import { auth } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
import { plannedBundlePieces } from "./stock-bundle-quantity.js";
import { applyLaneValidation } from "../lib/production-lane-validation.js";

function reportQrBundles(plan) {
  const laneById = new Map(plan.lanes.map(lane => [lane.id, lane]));
  const lineById = new Map(plan.poLines.map(line => [line.id, line]));
  const sourceById = new Map(plan.sources.map(source => [source.id, source]));
  return plan.bundles.flatMap(bundle => {
    const line = lineById.get(bundle.ProductionPlanningPoLineId);
    const lane = laneById.get(line?.ProductionPlanningLaneId);
    if (!lane) return [];
    const source = sourceById.get(line.ProductionPlanningSourceId);
    const generated = hasGeneratedQr(bundle);
    return [{
      id: bundle.id, poLineId: line.id, plannedPcs: plannedBundlePieces(bundle), bundleCode: bundle.bundleCode, laneId: lane.id, laneCode: lane.laneCode,
      itemCode: source?.itemCodeSnapshot, orderCode: source?.orderCode, piecesCount: bundle.piecesCount, customer: source?.Customer?.company,
      generated, printable: generated && bundle.status !== "INVALID", printedAt: bundle.qrPrintedAt ?? null,
      status: bundle.status,
    }];
  });
}

const stockedOnce = bundle => bundle.hasBeenStockedIn || ["IN_STOCK", "STOCK_OUT"].includes(bundle.status);

function preStockStatus(bundles) {
  if (bundles.some(bundle => bundle.qrPrintedAt)) return "QR_PRINTED";
  return bundles.some(hasGeneratedQr) ? "QR_GENERATED" : "QR_NOT_GENERATED";
}

export function deriveReport(p) {
  const bundlesByLine = new Map();
  for (const bundle of p.bundles) {
    const bundles = bundlesByLine.get(bundle.ProductionPlanningPoLineId) ?? [];
    bundles.push(bundle);
    bundlesByLine.set(bundle.ProductionPlanningPoLineId, bundles);
  }
  const sourceById = new Map(p.sources.map(source => [source.id, source]));
  const lanes = p.lanes.map(lane => {
    const lines = p.poLines.filter(line => line.ProductionPlanningLaneId === lane.id);
    const validation = validations.get(`${p.id}:${lane.id}`);
    const sources = lines.map(line => {
      const source = sourceById.get(line.ProductionPlanningSourceId);
      const bundles = bundlesByLine.get(line.id) ?? [];
      const stocked = bundles.filter(stockedOnce);
      const stockInPcs = stocked.reduce((sum, bundle) => sum + bundle.piecesCount, 0);
      const covered = stocked.reduce((sum, bundle) => sum + Math.max(0,
        Math.min(bundle.piecesCount, plannedBundlePieces(bundle)) - (bundle.adjustmentReturnedPcs ?? 0)), 0);
      const gapPcs = Math.max(0, line.allocatedQty - covered);
      const accounted = bundles.filter(bundle => stockedOnce(bundle) || bundle.adjustedBy);
      const unscannedPcs = validation ? 0 : Math.max(0, line.allocatedQty - accounted.reduce((sum, bundle) => sum + plannedBundlePieces(bundle), 0));
      const customReturn = stocked.reduce((n, b) => n + Math.max(0, plannedBundlePieces(b) - b.piecesCount), 0);
      const adjustmentReturn = bundles.reduce((n, b) => n + (b.adjustmentReturnedPcs ?? 0), 0);
      const validationReturn = validation?.returnedBySource?.[source.id] ?? 0;
      const returns = source.sourceType === "SO" ? {
        customReturn, adjustmentReturn, validationReturn,
        returnedPcs: customReturn + adjustmentReturn + validationReturn,
      } : { returnedPcs: null };
      return {
        ...source, poLineId: line.id, ...returns, itemCode: source.itemCodeSnapshot, productName: source.productNameSnapshot,
        plannedBundles: line.bundleCount, plannedPcs: line.allocatedQty,
        stockInBundles: stocked.length, stockInPcs, gapBundles: line.bundleCount - stocked.length, gapPcs,
        stockOutBundles: bundles.filter(bundle => bundle.status === "STOCK_OUT").length,
        invalidBundles: bundles.filter(bundle => bundle.status === "INVALID").length,
        unscannedPcs, pendingPcs: unscannedPcs,
        pendingCodes: validation ? [] : bundles.filter(b => !stockedOnce(b) && !b.adjustedBy && b.status !== "INVALID").map(b => b.bundleCode),
      };
    });
    const sum = key => sources.reduce((total, source) => total + source[key], 0);
    const plannedBundles = sum("plannedBundles");
    const stockInBundles = sum("stockInBundles");
    const gapBundles = sum("gapBundles");
    const bundles = lines.flatMap(line => bundlesByLine.get(line.id) ?? []);
    let laneStatus = preStockStatus(bundles);
    if (plannedBundles && gapBundles === 0) laneStatus = "COMPLETED";
    else if (validation) laneStatus = "NOT_COMPLETED";
    else if (stockInBundles > 0) laneStatus = "ON_CHECKING";
    return {
      ...lane, plannedBundles, plannedPcs: sum("plannedPcs"), stockInBundles, stockInPcs: sum("stockInPcs"),
      stockOutBundles: sum("stockOutBundles"), invalidBundles: sum("invalidBundles"),
      gapBundles, gapPcs: sum("gapPcs"), laneStatus, reportStatus: laneStatus, canValidate: p.status === "PROCESSED" && !validation && sources.some(s => s.pendingCodes.length > 0 || s.pendingPcs > 0),
      validation, returnedPcs: sum("returnedPcs"), pendingPcs: sum("pendingPcs"),
      pendingCodes: sources.flatMap(s => s.pendingCodes),
      validationKey: JSON.stringify(sources.map(s => [s.poLineId, s.pendingCodes, s.pendingPcs, s.returnedPcs])),
      sources,
    };
  }).sort((a, b) => a.laneCode.localeCompare(b.laneCode));
  const sum = key => lanes.reduce((total, lane) => total + lane[key], 0);
  const plannedBundles = sum("plannedBundles");
  const stockInBundles = sum("stockInBundles");
  const completed = lanes.filter(lane => lane.laneStatus === "COMPLETED").length;
  const notCompleted = lanes.filter(lane => lane.laneStatus === "NOT_COMPLETED").length;
  const onChecking = lanes.filter(lane => lane.laneStatus === "ON_CHECKING").length;
  let status = p.status === "DRAFT" ? "DRAFT" : preStockStatus(p.bundles);
  if (p.status !== "DRAFT" && (stockInBundles > 0 || notCompleted > 0)) {
    if (completed === lanes.length) status = "FULL_STOCK_IN";
    else if (completed + notCompleted === lanes.length) status = "PARTIAL_STOCK_IN";
    else status = "ON_CHECKING";
  }
  return {
    id: p.id, code: p.code, productionDueDate: p.productionDueDate, shift: p.shift ?? "DAY", yardCode: p.yardCode,
    YardConfigurationId: p.YardConfigurationId, soCount: p.salesOrderCount, laneCount: lanes.length,
    completed, notCompleted, onChecking, plannedBundles, stockInBundles, gapBundles: sum("gapBundles"),
    stockOutBundles: sum("stockOutBundles"), invalidBundles: sum("invalidBundles"),
    percentageStockIn: plannedBundles ? stockInBundles / plannedBundles * 100 : null, status, lanes,
  };
}
const filtered = (f = {}) => {
  const rows = plannings.filter(p => p.status === "DRAFT" || p.status === "PROCESSED").map(deriveReport).filter(r => (!f.dueDateFrom || r.productionDueDate >= f.dueDateFrom) && (!f.dueDateTo || r.productionDueDate <= f.dueDateTo) && (!f.status || r.status === f.status) && (!f.yard || r.YardConfigurationId === f.yard) && (!f.search || r.code.toLowerCase().includes(f.search.toLowerCase())));
  const bySlot = new Map();
  for (const row of rows) {
    const key = [row.productionDueDate, row.shift, row.YardConfigurationId].join("|");
    const current = bySlot.get(key);
    if (!current || (current.status !== "PROCESSED" && row.status === "PROCESSED")) bySlot.set(key, row);
  }
  return [...bySlot.values()].sort((a,b) => b.productionDueDate.localeCompare(a.productionDueDate));
};
export const productionPlanReports = {
  laneUsage({ productionDueDate, shift, yardId }) {
    const yard = planningYards({ historical: true }).find(yard => yard.id === yardId);
    if (!yard) return fail("Select a valid yard.");
    const rows = laneUsageForSlot(yard, productionDueDate, shift, { yardOnly: true, includeDraft: true });
    for (const lane of rows) {
      lane.conflict = (lane.plans || []).length > 1;
      lane.conflictOwners = (lane.plans || []).map(plan => plan.code);
      const processedPlans = (lane.plans || []).filter(plan => plan.status === "PROCESSED");
      if (processedPlans.length > 1) {
        lane.plannedMm = processedPlans[0].plannedMm;
        lane.otherUsedMm = 0;
      }
    }
    return delay(rows);
  },
  list: (f = {}) => delay(paginate(filtered(f), f)),
  summary(f) { const rows = filtered(f), sum = key => rows.reduce((n,r) => n + r[key], 0), plannedBundles = sum("plannedBundles"), stockInBundles = sum("stockInBundles"); return delay({ plannedBundles, stockInBundles, gapBundles: sum("gapBundles"), percentageStockIn: plannedBundles ? stockInBundles / plannedBundles * 100 : null }); },
  get: id => { const p = plannings.find(p => p.id === id && (p.status === "DRAFT" || p.status === "PROCESSED")); return p ? delay({ ...deriveReport(p), qrBundles: reportQrBundles(p) }) : fail("Production plan report not found."); },
  async markQrPrinted(id, bundleIds) {
    const plan = plannings.find(plan => plan.id === id && plan.status === "PROCESSED");
    if (!plan) throw new Error("Production plan report not found.");
    const printable = new Set(reportQrBundles(plan).filter(bundle => bundle.printable).map(bundle => bundle.id));
    const selected = new Set(bundleIds);
    if (!selected.size || [...selected].some(bundleId => !printable.has(bundleId))) {
      throw new Error("Bundle QR availability changed. Refresh the report.");
    }
    const printedAt = new Date().toISOString();
    plan.bundles.forEach(bundle => { if (selected.has(bundle.id)) bundle.qrPrintedAt = printedAt; });
    return delay({ printedAt, count: selected.size });
  },
  async validateLane(id, laneId, { note, expectedStockInBundles, expectedKey, confirmEmpty }) {
    const p = plannings.find(p => p.id === id && p.status === "PROCESSED"), lane = p && deriveReport(p).lanes.find(l => l.id === laneId);
    if (!p) throw new Error("Production plan report not found.");
    if (!lane || !lane.canValidate || (expectedKey != null && expectedKey !== lane.validationKey) || lane.stockInBundles !== expectedStockInBundles) throw Object.assign(new Error("Lane data has changed. Refresh the report."), { status: 409 });
    if (!lane.stockInBundles && (confirmEmpty !== true || !expectedKey)) throw new Error("Confirm closing this lane without any Stock In.");
    if (!note?.trim() || note.trim().length > 1000) throw new Error("Required, up to 1,000 characters. Saved with your name and validation time.");
    const returnedBySource = applyLaneValidation(p, lane, salesOrders);
    validations.set(`${id}:${laneId}`, { note: note.trim(), returnedBySource, validatedAt: new Date().toISOString(), validatedBy: { id: auth.user?.id, fullName: auth.user?.fullName } });
    return delay({ message: "Lane validated successfully." });
  },
};

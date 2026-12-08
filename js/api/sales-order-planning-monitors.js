import { plannings, salesOrders } from "../mock/production-plannings.js";
import { deriveReport } from "./production-plan-reports.js";
import { plannedBundlePieces } from "./stock-bundle-quantity.js";
import { isOpenSalesOrder, salesOrderFor } from "./released-sales-orders.js";
import { delay, fail, paginate } from "./_util.js";
const statusOf = line => line.qtyRemainingToPlan === 0 ? "FULL" : line.qtyProductionPlanned === 0 ? "NOT_PLANNED" : "PARTIAL";
const includes = (v, s) => String(v ?? "").toLowerCase().includes((s ?? "").toLowerCase());
function overview(o) { const statuses = o.lines.map(statusOf); return { ...o, panelLines: statuses.length, full: statuses.filter(s => s === "FULL").length, partial: statuses.filter(s => s === "PARTIAL").length, notPlanned: statuses.filter(s => s === "NOT_PLANNED").length, planningStatus: statuses.every(s => s === "FULL") ? "FULL" : statuses.every(s => s === "NOT_PLANNED") ? "NOT_PLANNED" : "PARTIAL" }; }
function allocations(line) {
  return plannings.filter(plan => plan.status === "PROCESSED").flatMap(plan => {
    const sources = plan.sources.filter(source => source.OrderId === line.orderId && source.OrderItemId === line.id);
    if (!sources.length) return [];
    const report = deriveReport(plan);
    return sources.flatMap(source => plan.poLines.filter(row => row.ProductionPlanningSourceId === source.id).map(row => {
      const lane = report.lanes.find(lane => lane.id === row.ProductionPlanningLaneId);
      const po = plan.pos.find(po => po.id === row.ProductionPlanningPoId);
      const shortfall = plan.bundles.filter(bundle => bundle.ProductionPlanningPoLineId === row.id && (bundle.hasBeenStockedIn || ["IN_STOCK", "STOCK_OUT"].includes(bundle.status)))
        .reduce((sum, bundle) => sum + Math.max(0, plannedBundlePieces(bundle) - bundle.piecesCount), 0);
      const adjustmentReturns = plan.bundles.filter(bundle => bundle.ProductionPlanningPoLineId === row.id)
        .reduce((sum, bundle) => sum + (bundle.adjustmentReturnedPcs ?? 0), 0);
      const returnedPcs = shortfall + adjustmentReturns + (lane?.sources.find(entry => entry.id === source.id)?.returnedPcs ?? 0);
      return { id: row.id, planningId: plan.id, planningCode: plan.code, bcProdOrderNo: po?.bcProdOrderNo,
        yardCode: plan.yardCode, laneCode: lane?.laneCode, allocatedQty: row.allocatedQty,
        returnedPcs, currentPlannedPcs: row.allocatedQty - returnedPcs };
    }));
  });
}
export const salesOrderPlanningMonitors = {
  list({ search, companyName, projectName, planningStatus, ...paging } = {}) {
    const matches = salesOrders.filter(isOpenSalesOrder).map(overview).filter(order =>
      [order.orderCode, order.sourceOrderCode, order.customerPoNumber].some(value => includes(value, search))
      && includes(order.Project?.Customer?.company, companyName) && includes(order.Project?.name, projectName)
      && (!planningStatus || order.planningStatus === planningStatus));
    return delay(paginate(matches, paging));
  },
  get: id => { const o = salesOrderFor(id); return isOpenSalesOrder(o) ? delay(overview(o)) : fail("Sales Order not found."); },
  lines(id, { itemCode, planningStatus, ...paging } = {}) { const o = salesOrderFor(id); if (!isOpenSalesOrder(o)) return fail("Sales Order not found."); return delay(paginate(o.lines.map(l => ({ ...l, planningStatus: statusOf(l), allocations: allocations(l) })).filter(l => includes(l.itemCode ?? l.snapProductCode, itemCode) && (!planningStatus || l.planningStatus === planningStatus)), paging)); },
};

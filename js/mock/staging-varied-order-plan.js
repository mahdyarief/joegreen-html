import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { availableSampleLanes, planningSampleAllocation, planningSampleSource, sampleIds, storePlanningSample } from "./staging-planning-sample.js";

// Mock only: project and order line references come from staging bsoDeliveredLines via volumeOrders.
// The sampled quantities make the same item share a lane, split another length, and exercise four panel types.
const selections = [
  ["C004/04", [[5, 6], [3, 12]]],
  ["C006/07", [[1, 5], [2, 8]]],
  ["D012/07", [[2, 11], [5, 8], [4, 6]]],
  ["G023/01", [[1, 9], [2, 12]]],
  ["I005/04", [[3, 8], [6, 16]]],
];
const createdAt = "2026-12-29T02:00:00Z";
const confirmedAt = "2026-12-29T05:00:00Z";
const productionDueDate = "2026-12-30";
const shift = "DAY";
const code = mockPlanningCode(confirmedAt, 9);
const roundKg = weight => Math.round(weight * 100) / 100;

export function addVariedOrderPlan({ products, projects, accounts }, orderData, production, yards, references = orderData.orders) {
  const yard = yards.find(row => row.code === "M2" && row.status === "ACTIVE");
  const makeId = sampleIds(0, shift, 0x0400);
  const id = makeId();
  if (!yard || production.plannings.some(plan => plan.id === id)) return;

  const actor = production.plannings[0]?.ProcessedByAccount;
  if (!actor) return;
  const nextOrderId = Math.max(0, ...orderData.orders.map(order => order.id)) + 1;
  const findProduct = productId => products.find(row => row.id === productId);
  const orders = [];
  for (const [projectCode, selected] of selections) {
    const reference = references.find(order => order.Project?.code === projectCode);
    const project = projects.find(row => row.id === reference?.ProjectId);
    if (!reference || project?.status !== "ACTIVE" || project.bsoStatus !== "IN_PROGRESS") return;
    const orderId = nextOrderId + orders.length;
    const prefix = `${projectCode}/2026/12/`;
    const sequence = Math.max(0, ...orderData.orders.filter(order => order.orderCode.startsWith(prefix))
      .map(order => Number(order.orderCode.slice(prefix.length)) || 0)) + 1;
    const Items = [];
    for (const [displayOrder, quantity] of selected) {
      const item = reference.Items.find(row => row.displayOrder === displayOrder);
      const product = item && findProduct(item.ProductMasterId);
      if (product?.status !== "PUBLISHED" || product.deletedAt || quantity > item.quantity
        || !project.allowedProducts.some(entry => entry.ProductMasterId === item.ProductMasterId
          && entry.bsoLineSummary.some(line => line.isActiveFromBc))) return;
      Items.push({ ...item, id: `vol-${orderId}-${Items.length + 1}`, OrderId: orderId, displayOrder: Items.length + 1,
        quantity, totalWeightKg: roundKg(quantity * item.snapDryWeightPerM2 * item.snapWidthMm * item.lengthMm / 1e6), qtyProductionPlanned: 0 });
    }
    const order = { ...reference, id: orderId, orderCode: `${prefix}${String(sequence).padStart(6, "0")}`,
      createdAt, updatedAt: confirmedAt, firstConfirmedAt: confirmedAt, status: "order_confirmed", rejectNote: null,
      deliveryStartDate: productionDueDate, deliveryEndDate: productionDueDate, truckCount: 1, Items,
      totalWeightKg: roundKg(Items.reduce((sum, item) => sum + item.totalWeightKg, 0)),
      customerPoSuffix: `SSG${orderId.toString(36).toUpperCase().padStart(6, "0")}`, customerPoNumber: null,
    };
    orders.push({ ...order, ...sampleCustomerPo(order), bcSalesOrderNo: mockBcSalesOrderNo(order) });
  }

  const salesOrders = orders.map(releasedSalesOrder);
  const sources = salesOrders.flatMap(order => order.lines.map(line => planningSampleSource(order, line, line.quantity)));
  const lanes = availableSampleLanes(production.plannings, yard, productionDueDate, shift);
  const allocation = planningSampleAllocation(sources, lanes);
  if (!allocation) return;

  const plan = buildPlanningDetail({ id, code, version: 1, status: "PROCESSED", shift, productionDueDate,
    YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name, createdAt: confirmedAt,
    ProcessedByAccount: actor, CreatedByAccount: actor,
  }, { sources, ...allocation, items: production.items, findProduct, makeId });
  orderData.orders.push(...orders);
  orderData.salesOrders.push(...salesOrders);
  // Source: tb_order_status_log and the Admin create / send / confirm flow in volumeOrders.
  let logId = Math.max(0, ...orderData.orderLogs.map(log => typeof log.id === "number" ? log.id : 0));
  const history = [["order_created", null], ["order_sent", "order_created"], ["order_confirmed", "order_sent"]];
  for (const order of orders) {
    const creator = accounts.find(account => account.id === order.CreatedByAccountId) ?? actor;
    for (const [toStatus, fromStatus] of history) {
      const confirmation = toStatus === "order_confirmed";
      const { id: accountId, fullName } = confirmation ? actor : creator;
      orderData.orderLogs.push({ id: ++logId, OrderId: order.id, fromStatus, toStatus, ActionByAccountId: accountId,
        ActionByAccount: { id: accountId, fullName }, createdAt: confirmation ? confirmedAt : createdAt,
        eventType: "1", OrderReplacementClaimId: null, actorRole: "Admin" });
    }
  }
  storePlanningSample(plan, orderData, production);
}

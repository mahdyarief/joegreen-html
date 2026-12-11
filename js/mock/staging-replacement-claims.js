// Mock only: sample replacement claims for /orders/order-replacement (plan docs/plan/orders/order-replacement.md).
// Source: staging has 0 rows in tb_order_replacement_claim(_item), so the rows are built on real staging / BC Production
// orders below, following backend-feat-166 schemas: claim code is null until approval, then
// RPLC-{orderCode}-{approvalSequence} per order (ApproveOrderReplacementClaimUseCase.ts:241-243); the self-collection
// order reuses the BSO-JGMPL23-00053 / C042/02 pickup lines from staging bsoDeliveredLines, as order 25 does.
// Counted report rows (UNDER_REVIEW/APPROVED/REJECTED/CANCELLED, PANEL) are exactly 8 so the guided-journey claims
// (chapters 1.28-1.31, created at runtime) stay on page 1 of the complaint report (pageSize 10, newest first).
import { index, numeric, read } from "./staging-preview.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";

const round2 = n => Math.round(n * 100) / 100;
const CUSTOMER_CREATOR_ROLE = "019bc01c-0bd3-734b-954f-f1c82c5b73bf"; // See js/mock/users.js preview id there.
const creatorId = `preview-${CUSTOMER_CREATOR_ROLE}`;
const reviewerId = "019d420c-c93f-72cf-bd67-f8f92ebb7333"; // First ACTIVE Admin account (Teddy) in staging tb_account.

// Source: order 25 (C042/02, BSO-JGMPL23-00053) items in js/mock/staging-order-volume.js from bsoDeliveredLines.
export function addSelfCollectionOrder(master, orderData) {
  if (orderData.orders.some(row => row.fulfillmentMethod === "SELF_COLLECTION")) return null;
  const project = master.projects.find(row => row.code === "C042/02" && row.bcBlanketOrderNo === "BSO-JGMPL23-00053");
  if (!project) return null;
  const productById = index(master.products), customer = index(master.customers).get(project.CustomerId);
  const linesFor = read("bsoDeliveredLines").map(row => numeric(row, "lineNo length quantity outstandingQuantity"))
    .filter(row => row.documentNo === project.bcBlanketOrderNo);
  const items = [];
  for (const itemNo of ["PS20064146003300N00", "PC20064146002550N00", "PC20064146004000W30"]) {
    const line = linesFor.find(row => row.itemNo === itemNo), product = productById.get(line?.ProductMasterId);
    if (!line || !product) return null;
    const area = product.widthMm * line.length / 1e6, quantity = Math.max(1, Math.floor((line.quantity - line.outstandingQuantity) / area));
    items.push({ line, product, quantity, totalWeightKg: round2(product.dryWeightPerM2 * area * quantity) });
  }
  const id = Math.max(...orderData.orders.map(row => row.id)) + 1;
  const sequence = Math.max(0, ...orderData.orders.filter(row => row.orderCode.startsWith("C042/02/"))
    .map(row => Number(row.orderCode.slice("C042/02/2026/12/".length)) || 0)) + 1;
  const createdAt = "2026-12-17T03:00:00Z", confirmedAt = "2026-12-17T05:00:00Z";
  const creator = master.accounts.find(row => row.id === "019d4215-2348-7797-ab56-3954050ab14a") ?? master.accounts[0];
  const Items = items.map(({ line, product, quantity, totalWeightKg }, i) => ({
    id: `sc-${id}-${i + 1}`, OrderId: id, ProductMasterId: product.id, category: product.category,
    snapProductCode: product.code, snapProductName: product.name, snapDescription: product.description,
    snapDisplaySpecification: product.displaySpecification, snapWidthMm: product.widthMm, snapDryWeightPerM2: product.dryWeightPerM2,
    lengthMm: line.length, snapUnitOfMeasure: null, snapUnitWeightKg: null, quantity, totalWeightKg,
    itemCode: line.itemNo, qtyOut: 0, fulfillmentStatus: "PENDING", displayOrder: i + 1,
    BcBlanketSalesOrderLineId: line.id, bcBlanketOrderNo: line.documentNo, bcBlanketOrderLineNo: line.lineNo,
    bcBlanketOrderLineItemNo: line.itemNo, qtyProductionPlanned: 0, ProductMaster: product,
  }));
  const order = { id, orderCode: `C042/02/2026/12/${String(sequence).padStart(6, "0")}`, ProjectId: project.id,
    Project: { id: project.id, code: project.code, name: project.name, Customer: customer },
    TruckId: null, CreatedByAccountId: creator.id, status: "order_confirmed", rejectNote: null, lorryCrane: false,
    totalWeightKg: round2(Items.reduce((sum, item) => sum + item.totalWeightKg, 0)),
    deliveryStartDate: "2026-12-18", deliveryEndDate: "2026-12-18", accessoryCollectionDate: null,
    shippingName: project.shipToContact, shippingCompany: customer?.company || null, shippingAddress: project.siteAddress,
    postalCode: project.postalCode ?? customer?.postalCode ?? null, actualDeliveryDate: null,
    createdAt, updatedAt: confirmedAt, isCustomerEditAllowed: false, truckSize: null, isFulfilled: false, truckCount: null,
    fulfillmentMethod: "SELF_COLLECTION", truckBelowToleranceTon: null, truckAboveToleranceTon: null, truckMaxLoadTon: null,
    bcBlanketOrderNo: project.bcBlanketOrderNo, customerPoSuffix: `SSG${id.toString(36).toUpperCase().padStart(6, "0")}`,
    orderCreationMode: "COMBINE", deliveryPeriod: "DAY", firstConfirmedAt: confirmedAt, bcSalesOrderNo: null,
    Items };
  const row = { ...order, ...sampleCustomerPo(order), bcSalesOrderNo: mockBcSalesOrderNo(order) };
  orderData.orders.push(row);
  orderData.salesOrders.push(releasedSalesOrder(row));
  let logId = Math.max(...orderData.orderLogs.map(log => log.id)) + 1;
  const actor = { id: creator.id, fullName: creator.fullName.trim() };
  for (const [fromStatus, toStatus, at] of [[null, "order_created", createdAt], ["order_created", "order_sent", createdAt], ["order_sent", "order_confirmed", confirmedAt]]) {
    orderData.orderLogs.push({ id: logId++, OrderId: id, fromStatus, toStatus, note: null, ActionByAccountId: actor.id,
      actorRole: "Admin", createdAt: at, eventType: "1", OrderReplacementClaimId: null, ActionByAccount: actor });
  }
  return row;
}

const claimId = n => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const itemId = (claimNo, itemNo) => `22222222-2222-4222-8222-${String(claimNo).padStart(4, "0")}${String(itemNo).padStart(8, "0")}`;
const rejectReasons = {
  rejectedDamage: "The delivery note confirms the shipment, but does not show the panel damage.",
  rejectedProof: "Photo proof does not show the claimed surface defect; please resubmit with clearer photos.",
};
// Specs follow the plan's 14-claim footer: 5 statuses x both types, >=3 projects, one 3-item claim, one on the
// self-collection order above. Order anchors are staging confirmed orders / BC Production orders 71-75.
// Counted PANEL rows are exactly 7: claims 4/6/13 claim ACCESSORY items only (orders 65/45/43), so they stay out of
// the default PANEL complaint report. 7 seeded + 2 journey claims keep the report on page 1 (pageSize 10) while
// claim 7 carries 3 items (2 panel + 1 accessory) and claim 12 sits on the self-collection order.
const SPECS = [
  { n: 1, order: 61, type: "PHYSICAL_REPLACEMENT", status: "SUBMITTED", createdAt: "2026-12-11T04:00:00Z", items: [["vol-61-2", "SURFACE_FLATNESS", 2]] },
  { n: 2, order: 35, type: "PHYSICAL_REPLACEMENT", status: "SUBMITTED", createdAt: "2026-12-03T04:00:00Z", items: [["vol-35-2", "CRACK_BROKEN_PANEL", 3]] },
  { n: 3, order: 72, type: "CREDIT", status: "SUBMITTED", createdAt: "2026-12-31T04:00:00Z", items: [["bc-prod-72-1", "CHIPPED_EDGES", 2]] },
  { n: 4, order: 65, type: "PHYSICAL_REPLACEMENT", status: "UNDER_REVIEW", createdAt: "2026-12-22T04:00:00Z", items: [["vol-65-3", "TOO_COARSE", 6], ["vol-65-4", "SLOW_SETTING", 4]] },
  { n: 5, order: 30, type: "CREDIT", status: "UNDER_REVIEW", createdAt: "2026-12-10T04:00:00Z", items: [["vol-30-3", "POROUS_SURFACE", 3]] },
  { n: 6, order: 45, type: "PHYSICAL_REPLACEMENT", status: "APPROVED", createdAt: "2026-12-20T04:00:00Z", reviewedAt: "2026-12-21T04:00:00Z", items: [["vol-45-4", "NOT_STICKY", 10, 6]] },
  { n: 7, order: 41, type: "PHYSICAL_REPLACEMENT", status: "APPROVED", createdAt: "2026-12-08T04:00:00Z", reviewedAt: "2026-12-09T04:00:00Z", items: [["vol-41-2", "CRACK_BROKEN_PANEL", 3, 3], ["vol-41-5", "STAINED_SURFACE", 2, 2], ["vol-41-6", "NOT_STICKY", 4, 4]] },
  { n: 8, order: 71, type: "CREDIT", status: "APPROVED", createdAt: "2026-12-31T05:00:00Z", reviewedAt: "2026-12-31T06:00:00Z", items: [["bc-prod-71-1", "POROUS_SURFACE", 2, 1]] },
  { n: 9, order: 35, type: "PHYSICAL_REPLACEMENT", status: "APPROVED", createdAt: "2026-12-06T04:00:00Z", reviewedAt: "2026-12-07T04:00:00Z", items: [["vol-35-3", "SHORT_DELIVERY", 2, 2]],
    deliveryNote: { OrderItemId: "vol-35-3", itemCode: "PX20000006001350W30", orderedPcs: 25, shippedPcs: 23, shortPcs: 2 } },
  { n: 10, order: 27, type: "CREDIT", status: "REJECTED", createdAt: "2026-12-10T05:00:00Z", reviewedAt: "2026-12-11T05:00:00Z", rejectReason: "rejectedDamage", items: [["vol-27-1", "CRACK_BROKEN_PANEL", 6]] },
  { n: 11, order: 38, type: "PHYSICAL_REPLACEMENT", status: "REJECTED", createdAt: "2026-12-08T05:00:00Z", reviewedAt: "2026-12-09T05:00:00Z", rejectReason: "rejectedProof", items: [["vol-38-5", "TOO_COARSE", 3], ["vol-38-6", "SLOW_SETTING", 2]] },
  { n: 12, order: "SELF_COLLECTION", type: "PHYSICAL_REPLACEMENT", status: "CANCELLED", createdAt: "2026-12-19T04:00:00Z", items: [["scItem1", "CHIPPED_EDGES", 2]] },
  { n: 13, order: 43, type: "CREDIT", status: "CANCELLED", createdAt: "2026-12-30T04:00:00Z", items: [["vol-43-1", "TOO_COARSE", 12]] },
  { n: 14, order: 13, type: "CREDIT", status: "SUBMITTED", createdAt: "2026-12-14T04:00:00Z", items: [["vol-13-2", "SURFACE_FLATNESS", 2]] },
];

export function addReplacementClaimSample(master, orderData, claims) {
  if (claims.length) return claims;
  const orderById = new Map(orderData.orders.map(row => [row.id, row]));
  const selfCollection = orderData.orders.find(row => row.fulfillmentMethod === "SELF_COLLECTION");
  const approvedByOrder = new Map();
  for (const spec of SPECS) {
    const order = spec.order === "SELF_COLLECTION" ? selfCollection : orderById.get(spec.order);
    if (!order) continue;
    // SHORT_DELIVERY (ORD-09): the mock delivery note ships every panel line in full except the claimed one.
    if (spec.deliveryNote && !order.sampleDelivery) {
      order.sampleDelivery = { planId: "PP-20261202-002", planCode: "PP-20261202-002", salesOrderNo: order.bcSalesOrderNo,
        lines: order.Items.filter(item => item.category === "PANEL").map(item => item.id === spec.deliveryNote.OrderItemId
          ? { ...spec.deliveryNote } : { OrderItemId: item.id, itemCode: item.itemCode, orderedPcs: item.quantity, shippedPcs: item.quantity, shortPcs: 0 }) };
    }
    const approved = spec.status === "APPROVED";
    const sequence = approved ? (approvedByOrder.get(order.id) ?? 0) + 1 : null;
    if (approved) approvedByOrder.set(order.id, sequence);
    const items = spec.items.map(([orderItemKey, reasonCode, claimQty, approvedQty], i) => {
      const orderItemId = orderItemKey === "scItem1" ? order.Items[0].id : orderItemKey;
      const ordered = order.Items.find(row => row.id === orderItemId);
      return { id: itemId(spec.n, i + 1), OrderItemId: orderItemId, claimQty, approvedQty: approvedQty ?? 0,
        displayOrder: i + 1, reasonCode, Photos: [],
        DeliveryNote: spec.deliveryNote?.OrderItemId === orderItemId
          ? { ...spec.deliveryNote, salesOrderNo: order.sampleDelivery.salesOrderNo, planCode: order.sampleDelivery.planCode } : null };
    });
    claims.push({ id: claimId(spec.n), OrderId: order.id, code: approved ? `RPLC-${order.orderCode}-${sequence}` : null,
      approvalSequence: sequence, type: spec.type, status: spec.status, createdAt: spec.createdAt,
      reviewedAt: spec.reviewedAt ?? null, rejectReason: spec.rejectReason ? rejectReasons[spec.rejectReason] : null,
      CreatedByAccountId: creatorId, ReviewedByAccountId: approved || spec.status === "REJECTED" ? reviewerId : null,
      customerPoNumber: order.customerPoNumber, items });
  }
  return claims;
}

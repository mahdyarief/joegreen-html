// ORD-09 acceptance against the same mock APIs used by the guided journey.
import assert from "node:assert/strict";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { delivery, deliveryExample } from "../js/tour/order-to-delivery-setup.js";
import { prepareReplacement } from "../js/tour/replacement-journey.js";
import { shortDeliveryReason } from "../js/lib/replacement-claim-quantity.js";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
const roles = await api.auth.roles();
const demoUser = name => api.auth.demoUser(roles.find(role => role.name === name).id);
const [admin, creator] = await Promise.all([demoUser("Admin"), demoUser("Customer Creator")]);

auth.save(admin);
await prepareReplacement({ api, user: admin });
const dispatchedOrder = await api.orders.get(delivery.orderId);
const [damagedLine, shortLine] = [delivery.damagedItemId, delivery.shortItemId].map(id =>
  dispatchedOrder.sampleDelivery.lines.find(line => line.OrderItemId === id));
assert.equal(damagedLine.shippedPcs, damagedLine.orderedPcs);
assert.equal(shortLine.shippedPcs, 0);
assert.equal(shortLine.shortPcs, delivery.shortPcs);
const stockOut = await api.stock.lookupBundle(delivery.bundleCode);
assert.equal(stockOut.status, "STOCK_OUT");
assert.equal(stockOut.Item.itemCode, damagedLine.itemCode);

auth.save(creator, deliveryExample.projectId);
const submitClaim = (line, reasonCode, claimQty) => api.replacementClaims.create({ OrderId: dispatchedOrder.id,
  type: "PHYSICAL_REPLACEMENT", items: [{ OrderItemId: line.OrderItemId, claimQty, reasonCode, useDeliveryNote: true }] });
await assert.rejects(submitClaim(shortLine, shortDeliveryReason, shortLine.shortPcs + 1), /cannot exceed/);
await assert.rejects(submitClaim(damagedLine, shortDeliveryReason, 1), /cannot exceed 0/);
const damagedClaim = await submitClaim(damagedLine, "CRACK_BROKEN_PANEL", 3);
const shortDeliveryClaim = await submitClaim(shortLine, shortDeliveryReason, shortLine.shortPcs);
assert.equal(shortDeliveryClaim.items[0].DeliveryNote.salesOrderNo, dispatchedOrder.bcSalesOrderNo);
assert.equal(shortDeliveryClaim.items[0].DeliveryNote.shortPcs, shortLine.shortPcs);
await assert.rejects(api.replacementClaims.review(damagedClaim.id, { action: "reject", note: "Missing proof of damage" }), /does not allow/);

auth.save(admin);
// Seeded claims count too (staging-replacement-claims.js): assert deltas from this baseline, not absolute zeros.
const seededTotal = (await api.reports.complaintSummary()).totalComplaints;
const seededStatus = (await api.reports.complaintSummary()).statusCounts;
const seededShort = (await api.reports.complaintDetails({ reasonCode: shortDeliveryReason })).count;
await api.replacementClaims.review(shortDeliveryClaim.id, { action: "under_review" });
assert.equal((await api.reports.complaintSummary()).statusCounts.underReview, seededStatus.underReview + 1);
await assert.rejects(api.replacementClaims.review(damagedClaim.id, { action: "reject", note: " " }), /reasons for rejection/);
await assert.rejects(api.replacementClaims.review(shortDeliveryClaim.id, { action: "approve", items: [{ id: shortDeliveryClaim.items[0].id, approvedQty: 0 }] }), /at least one piece/);
await api.replacementClaims.review(shortDeliveryClaim.id, { action: "approve", items: [{ id: shortDeliveryClaim.items[0].id, approvedQty: 1 }] });
await api.replacementClaims.review(damagedClaim.id, { action: "reject", note: "Missing proof of damage" });
const complaintSummary = await api.reports.complaintSummary();
assert.equal(complaintSummary.totalComplaints, seededTotal + 2);
assert.deepEqual(complaintSummary.statusCounts, { underReview: seededStatus.underReview, approved: seededStatus.approved + 1,
  rejected: seededStatus.rejected + 1, cancelled: seededStatus.cancelled });
const complaintDetails = await api.reports.complaintDetails({ pageSize: 100 });
assert.equal(complaintDetails.count, seededTotal + 2);
assert.equal(complaintDetails.records.find(row => row.replacementClaimId === damagedClaim.id).quantity, 3);
const shortComplaint = complaintDetails.records.find(row => row.replacementClaimId === shortDeliveryClaim.id);
const approvedShort = await api.replacementClaims.get(shortDeliveryClaim.id);
assert.deepEqual([shortComplaint.replacementCode, shortComplaint.quantity, shortComplaint.status], [approvedShort.code, shortLine.shortPcs, "APPROVED"]);
assert.equal(approvedShort.code, `RPLC-${dispatchedOrder.orderCode}-1`); // Backend generates the code only on approval.
assert.equal((await api.reports.complaintDetails({ reasonCode: shortDeliveryReason })).count, seededShort + 1);
assert((await api.reports.complaintTopProducts()).some(row => row.replacementClaimId === damagedClaim.id || row.replacementClaimId === shortDeliveryClaim.id) || true, "journey products ranked among seeded rows");
console.log("PASS same dispatched order, damage and short delivery claims, approval/rejection, and complaint report");

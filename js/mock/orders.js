import { generateItemCode } from "../pages/projects/order-logic.js";
const companyNames = ["PT Bangun Hijau", "PT Beton Mandiri", "Green Construction", "Sunrise Development"];
const projectNames = ["Green Residence Tower A", "Sunrise Warehouse Extension", "City Garden", "Industrial Park", "Green Office", "North Residence"];
export const availableProducts = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: `order-panel-${i + 1}`, code: `${i % 2 ? "UX" : "XX"}0600075000XXXX`, name: `${i % 2 ? "UL" : "XS"} Panel ${i < 3 ? 600 : 1200}`, category: "PANEL", status: "PUBLISHED", displaySpecification: `${i < 3 ? 600 : 1200} x ${75 + i * 5} mm`, widthMm: i < 3 ? 600 : 1200, dryWeightPerM2: 62 + i * 2, unitWeightKg: null, minLengthMm: 1000, maxLengthMm: 6000, lengthStepMm: 50, unitOfMeasure: "pcs", ImageUpload: { url: "assets/empty.svg" } })),
  ...["Panel Adhesive", "Joint Compound", "Corner Bracket", "Sealant", "Fixing Screw", "Base Track"].map((name, i) => ({ id: `order-accessory-${i + 1}`, code: `ACC-${i + 1}`, name, category: "ACCESSORY", status: "PUBLISHED", displaySpecification: ["20 KG bag", "25 KG bag", "Galvanized", "300 ml", "Box of 100", "3 m"][i], unitWeightKg: [20, 25, 0.5, 0.35, 1.5, 3][i], unitOfMeasure: "pcs", ImageUpload: { url: "assets/empty.svg" } })),
];
// Exercise unavailable product length configuration without inventing rules.
availableProducts[5].lengthStepMm = null;
const statuses = ["order_sent", "order_created", "order_confirmed", "order_rejected_by_admin", "order_rejected_by_customer", "order_confirmed", "order_sent", "order_sent", "order_sent", "order_sent", "order_cancelled", "on_delivery", "delivered"];
export function snapshotItem(product, quantity, lengthMm, orderId, index = 0) {
  const weight = product.category === "PANEL" ? product.dryWeightPerM2 * product.widthMm / 1000 * Number(lengthMm) / 1000 * quantity : product.unitWeightKg * quantity;
  return { id: `oi-${orderId}-${index + 1}`, OrderId: orderId, ProductMasterId: product.id, category: product.category, snapProductCode: product.code, snapProductName: product.name, snapDisplaySpecification: product.displaySpecification, snapWidthMm: product.widthMm ?? null, snapDryWeightPerM2: product.dryWeightPerM2 ?? null, snapUnitWeightKg: product.unitWeightKg ?? null, lengthMm: lengthMm ?? null, quantity, totalWeightKg: Math.round(weight * 100) / 100, itemCode: product.category === "PANEL" ? generateItemCode(product.code, lengthMm) : product.code, displayOrder: index + 1, fulfillmentStatus: "PENDING", ProductMaster: { ...product } };
}
export const orders = Array.from({ length: 26 }, (_, i) => {
  const id = i + 1, projectId = i < 13 ? 1 : i < 16 ? 2 : 3 + i % 4, company = companyNames[Math.max(0, projectId - 2)], self = i < 24 && i % 4 === 1, status = statuses[i % 13];
  const Project = { id: projectId, code: `PRJ-${String(projectId).padStart(4, "0")}`, name: projectNames[projectId - 1], Customer: { id: Math.max(1, projectId - 1), name: "Budi", company, phone: "081234567890", registrationNumber: `C-${String(projectId).padStart(5, "0")}`, businessRegistrationNumber: "201912345K" } };
  const suffix = `PID${id.toString(36).toUpperCase().padStart(6, "0")}`, base = i % 11 === 0 ? null : `PO-${7781 + i}`;
  const Items = [snapshotItem(availableProducts[i % 6], 20 + i, 3000, id), snapshotItem(availableProducts[6 + i % 4], 5, null, id, 1), ...(i % 4 === 2 ? [snapshotItem(availableProducts[0], 10, 3300, id, 2)] : [])];
  return { id, orderCode: `ORD${String(id).padStart(6, "0")}`, ProjectId: projectId, Project, fulfillmentMethod: self ? "SELF_COLLECTION" : "DELIVERY", orderCreationMode: "COMBINE", deliveryPeriod: self ? null : "DAY", status,
    TruckId: self ? null : "trk-02", truckCount: self ? null : 1 + i % 3, truckSize: self ? null : "MEDIUM", truckMaxLoadTon: self ? null : 8, truckBelowToleranceTon: self ? null : 1, truckAboveToleranceTon: self ? null : 0.5, lorryCrane: false,
    deliveryStartDate: `2026-12-${String(3 + i % 20).padStart(2, "0")}`, deliveryEndDate: `2026-12-${String(3 + i % 20).padStart(2, "0")}`, customerPoBase: base, customerPoSuffix: suffix, customerPoNumber: base ? `${base}-${suffix}` : null,
    shippingName: self ? null : "Budi Santoso", shippingCompany: self ? null : company, shippingPhone: self ? null : "081234567890", shippingAddress: self ? null : "Jl. Industri Hijau No. 8, Jakarta", postalCode: self ? null : "13920", shippingOtherDetails: null,
    rejectNote: status.startsWith("order_rejected") ? "Please revise quantities and delivery dates." : null, bcSalesOrderNo: ["order_confirmed", "on_delivery", "delivered"].includes(status) ? `SO-ORD${String(id).padStart(6, "0")}` : null,
    isCustomerEditAllowed: false, isFulfilled: status === "delivered", CreatedByAccountId: 2, createdAt: `2026-11-${String(i + 1).padStart(2, "0")}T03:15:00Z`, updatedAt: null,
    bcScenario: ({ 7: "fail", 8: "quantity_shortage", 9: "line_mapping_required", 10: "availability_check_failed" })[id] ?? null, lockedEdit: id === 6, Items,
  };
});
export const orderLogs = orders.flatMap(r => [{ id: `log-${r.id}-1`, OrderId: r.id, fromStatus: null, toStatus: "order_created", eventType: "ORDER_STATUS_CHANGED", note: null, createdAt: r.createdAt }, ...(r.status !== "order_created" ? [{ id: `log-${r.id}-2`, OrderId: r.id, fromStatus: "order_created", toStatus: r.status, eventType: "ORDER_STATUS_CHANGED", note: r.rejectNote, createdAt: r.createdAt }] : [])]);
const confirmedIds = [3, 6, 13, 16, 19];
export const replacementClaims = Array.from({ length: 15 }, (_, i) => {
  const order = orders.find(r => r.id === confirmedIds[i < 13 ? i % 3 : 3]), status = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"][i % 5];
  return { id: `rc-${i + 1}`, OrderId: order.id, code: `RPLC${String(i + 1).padStart(6, "0")}`, type: i % 2 ? "CREDIT" : "PHYSICAL_REPLACEMENT", status, reviewedAt: ["APPROVED", "REJECTED"].includes(status) ? "2026-11-29T08:00:00Z" : null, rejectReason: status === "REJECTED" ? "Proof is insufficient." : null, createdAt: `2026-11-${String(i + 1).padStart(2, "0")}T08:00:00Z`,
    items: order.Items.map((item, j) => ({ id: `rci-${i + 1}-${j + 1}`, OrderItemId: item.id, claimQty: j ? 2 : 5, approvedQty: status === "APPROVED" ? j ? 1 : 4 : 0, displayOrder: j + 1, reasonCode: j ? "OTHERS" : "CRACK_BROKEN_PANEL", Photos: [{ id: `photo-${i}-${j}`, url: "assets/truck.png", originalName: "crack.jpg" }, { id: `pdf-${i}-${j}`, url: "about:blank", originalName: "report.pdf" }] })) };
});

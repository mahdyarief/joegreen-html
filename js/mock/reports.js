import { todayInput } from "../lib/format.js";
import { replacementClaimReasonOptions } from "../pages/orders/replacement-claim-reasons.js";

export const reportCustomers = Array.from({ length: 5 }, (_, i) => ({ id: `customer-${i + 1}`, name: ["Budi Santoso", "Andi Wijaya", "Siti Rahma", "David Tan", "Lim Wei"][i], company: ["PT Bangun Hijau", "Green Construction", "Nusantara Builders", "Sunrise Development", "Eco Living"][i] }));
export const reportProducts = Array.from({ length: 12 }, (_, i) => ({ id: `product-${i + 1}`, code: `JG-${String(i + 1).padStart(3, "0")}`, name: i === 0 ? "JOE Green Lightweight Panel with Extended Operational Specification" : i < 8 ? `JOE Green Panel ${75 + i * 5}mm` : `JOE Green ${["Adhesive", "Joint Compound", "Mortar", "Accessories"][i - 8]}`, category: i < 8 ? "PANEL" : "ACCESSORY" }));
const dayAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(8, 0, 0, 0); return d; };
export const reportOrders = Array.from({ length: 45 }, (_, i) => {
  const date = dayAgo(i * 2), delivery = new Date(date); delivery.setDate(delivery.getDate() + 4);
  const lines = [0, 1, 2].map(j => { const p = reportProducts[(i * 3 + j) % reportProducts.length]; return { productId: p.id, itemCode: p.code, productName: p.name, m2: Number(((i + 1) * (j + 2) * 1.35).toFixed(2)), pieces: (i + 1) * (j + 2) }; });
  return { id: i + 1, orderCode: `SO-${String(i + 1).padStart(4, "0")}`, orderDate: date.toISOString(), customer: reportCustomers[i % 5], project: { id: i % 5 + 1, name: `Green Project ${i % 5 + 1}`, code: `PRJ-${i % 5 + 1}` }, products: lines.map(l => l.productName), productIds: lines.map(l => l.productId), lines,
    totalM2: Number(lines.reduce((s, l) => s + l.m2, 0).toFixed(2)), totalPieces: lines.reduce((s, l) => s + l.pieces, 0), status: ["order_created", "order_sent", "order_confirmed", "on_delivery", "delivered", "order_rejected_by_admin", "order_rejected_by_customer", "order_cancelled"][i % 8], deliveryStartDate: todayInput(delivery), deliveryEndDate: todayInput(delivery) };
});
export const complaints = Array.from({ length: 40 }, (_, i) => {
  const category = i % 4 ? "PANEL" : "ACCESSORY", options = replacementClaimReasonOptions[category];
  const reason = options[(Math.floor(i / 4) + i) % options.length], product = reportProducts[category === "PANEL" ? i % 8 : 8 + Math.floor(i / 4) % 4];
  const now = new Date(), d = i < 30 ? new Date(now.getFullYear(), now.getMonth(), i % Math.min(28, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) + 1, 8) : new Date(now.getFullYear(), now.getMonth() - 1, i - 29, 8);
  return { id: String(i + 1), replacementClaimId: String(Math.floor(i / 2) + 1), OrderId: String(i + 1), orderCode: `SO-${String(i + 1).padStart(4, "0")}`, replacementCode: i % 3 ? `RPLC-SO-${i + 1}-1` : null, createdAt: d.toISOString(), CustomerId: reportCustomers[i % 5].id, customerCompany: reportCustomers[i % 5].company, ProjectId: i % 5 + 1, projectName: `Green Project ${i % 5 + 1}`, ProductMasterId: product.id, ItemId: category === "PANEL" ? `item-${i % 8 + 1}` : null, productKey: `${product.id}:${category === "PANEL" ? "3000" : ["BAG", "PC", "null"][Math.floor(i / 4) % 3]}`, category, productName: product.name, productCode: product.code, uom: category === "PANEL" ? "PCS" : ["BAG", "PC", null][Math.floor(i / 4) % 3], reasonCode: reason.value, reasonLabel: reason.label, quantity: i % 7 + 1, status: ["UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"][Math.floor(i / 3) % 4] };
});

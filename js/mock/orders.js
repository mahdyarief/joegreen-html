import { generateItemCode } from "../pages/projects/order-logic.js";
import { orderData } from "./staging-data.js";

// Source: staging tb_order, tb_order_item and tb_order_status_log.
export const { orders, orderLogs } = orderData;
// Source: seeded on staging / BC Production orders in staging-replacement-claims.js (staging claim tables are empty).
export const replacementClaims = orderData.replacementClaims;

export function snapshotItem(product, quantity, lengthMm, orderId, index = 0) {
  const weight = product.category === "PANEL" ? product.dryWeightPerM2 * product.widthMm / 1000 * Number(lengthMm) / 1000 * quantity : product.unitWeightKg * quantity;
  return { id: `oi-${orderId}-${index + 1}`, OrderId: orderId, ProductMasterId: product.id, category: product.category, snapProductCode: product.code, snapProductName: product.name, snapDisplaySpecification: product.displaySpecification, snapWidthMm: product.widthMm ?? null, snapDryWeightPerM2: product.dryWeightPerM2 ?? null, snapUnitWeightKg: product.unitWeightKg ?? null, lengthMm: lengthMm ?? null, quantity, totalWeightKg: Math.round(weight * 100) / 100, itemCode: product.category === "PANEL" ? generateItemCode(product.code, lengthMm) : product.code, displayOrder: index + 1, fulfillmentStatus: "PENDING", ProductMaster: { ...product } };
}

import { brokenProducts } from "../mock/broken-product.js";
import { bundles, items, inventoryMovements, persistStock } from "../mock/stock.js";
import { auth } from "../auth.js";
import { recordStockMovement } from "../lib/stock-movement-record.js";
import { delay, paginate } from "./_util.js";
import { brokenProductReasons } from "../pages/inventories/broken-product-logic.js";
export const brokenProduct = {
  list: ({ keyword = "", status, dateFrom, dateTo, ...paging } = {}) => delay(paginate(brokenProducts.filter(r => [r.batchId, r.productCode, r.productName, r.itemCode].some(v => v.toLowerCase().includes(keyword.toLowerCase())) && (!status || r.status === status) && (!dateFrom || r.date >= dateFrom) && (!dateTo || r.date <= dateTo)).sort((a,b)=>b.date.localeCompare(a.date)), paging)),
  async create({ bundleCode, brokenQuantity, reason, remarks, attachmentName }, actor = auth.user) {
    const b = bundles.find(b => b.bundleCode === bundleCode);
    if (!b) throw new Error("Bundle not found");
    const qty = Number(brokenQuantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > b.piecesCount) throw new Error(`Broken quantity must be between 1 and ${b.piecesCount}.`);
    if (!brokenProductReasons(b.ProductMaster.category).some(([code]) => code === reason)) throw new Error("Please select reason");
    const item = items.find(i => i.id === b.Item?.id);
    if (b.status === "IN_STOCK" && item && qty > item.stockPcs) throw new Error("Insufficient stock for the selected bundle.");
    const row = { id: crypto.randomUUID(), date: new Date().toISOString().slice(0,10), batchId: b.Batch.batchCode, bundleId: b.id, bundleCode: b.bundleCode, itemCode: b.Item.itemCode, productCode: b.ProductMaster.displaySpecification, productName: b.ProductMaster.name, totalBroken: qty, piecesPerBundle: b.piecesCount, replacementFile: null, status: "Reported", reason, remarks, attachmentName };
    if (b.status === "IN_STOCK" && item) {
      recordStockMovement(inventoryMovements, { ...b, piecesCount: qty }, item, "OUT", actor, { refType: "BROKEN_PRODUCT", refId: row.id, refCode: b.bundleCode, adjustmentReason: reason });
      persistStock();
    }
    brokenProducts.unshift(row);
    return delay(row);
  },
};

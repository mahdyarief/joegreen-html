import { items, bundles, inventoryMovements, persistStock } from "../mock/stock.js";
import { auth } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
export const stock = {
  items: ({ search = "", lowStockOnly, ...paging } = {}) => delay(paginate(items.filter(i => i.itemCode.toLowerCase().includes(search.toLowerCase()) && (!lowStockOnly || lowStockOnly === "false" || i.stockPcs < 10)), paging)),
  item: id => { const row = items.find(i => i.id === id); return row ? delay(row) : fail("Item not found"); },
  lookupBundle: code => { const row = bundles.find(b => b.bundleCode === code || b.id === code || b.Batch?.batchCode === code); return row ? delay(row) : fail("Bundle not found"); },
  qrBundle: code => stock.lookupBundle(code),
  async submitMovement(direction, ids) {
    if (!["IN", "OUT"].includes(direction) || !ids.length || ids.length > 100 || new Set(ids).size !== ids.length) throw new Error("Select 1 to 100 unique bundles.");
    if (ids.some(id => bundles.find(b => b.id === id)?.bundleCode.includes("TIMEOUT"))) throw Object.assign(new Error("Submission is unconfirmed."), { unknown: true });
    const results = ids.map(id => {
      const b = bundles.find(r => r.id === id), item = items.find(i => i.id === b?.Item.id), eligible = b && (direction === "IN" ? ["QR_GENERATED", "STOCK_OUT"].includes(b.status) : b.status === "IN_STOCK");
      if (!eligible || b.validationLocked && direction === "IN") return { bundleId: id, status: "FAILED", reason: "INVALID_STATUS", reasonMessage: `Bundle is not eligible for Stock ${direction === "IN" ? "In" : "Out"}.` };
      if (direction === "OUT" && item.stockPcs < b.piecesCount) return { bundleId: id, status: "FAILED", reason: "INSUFFICIENT_STOCK", reasonMessage: "Insufficient stock." };
      const qtyBefore = item.stockPcs; item.stockPcs += (direction === "IN" ? 1 : -1) * b.piecesCount; b.status = direction === "IN" ? "IN_STOCK" : "STOCK_OUT";
      b.hasBeenStockedIn = true;
      if (item.ProductMaster.category === "PANEL") item.totalAreaM2 = Number((item.stockPcs * item.lengthMm / 1000 * item.ProductMaster.widthMm / 1000).toFixed(4));
      inventoryMovements.unshift({ id: inventoryMovements.length + 1, movementCode: `MV-${Date.now()}-${id.slice(-4)}`, ItemId: item.id, movementType: direction, qty: b.piecesCount, qtyBefore, qtyAfter: item.stockPcs, refType: "PRODUCTION_PLANNING", refId: b.ProductionPlanning.id, refCode: b.ProductionPlanning.code, createdAt: new Date().toISOString(), CreatedByAccount: { id: auth.user?.id ?? 1, fullName: auth.user?.fullName ?? "Admin Joe Green" } });
      return { bundleId: id, status: "SUCCESS" };
    });
    const successCount = results.filter(r => r.status === "SUCCESS").length;
    if (successCount) persistStock();
    return delay({ total: ids.length, successCount, failedCount: ids.length - successCount, results });
  },
  inventoryMovements({ itemId, search = "", createdAt, timezone = "Asia/Jakarta", page = 1, pageSize = 10 }) {
    const localDate = value => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
    const rows = inventoryMovements.filter(r => r.ItemId === itemId && (!search || (search.toUpperCase().startsWith("MV-") ? r.movementCode.toLowerCase().startsWith(search.toLowerCase()) : r.refCode.toLowerCase().includes(search.toLowerCase()))) && (!createdAt || localDate(r.createdAt) === createdAt)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const result = paginate(rows, { page, pageSize }); return delay({ count: rows.length, records: result.data, page, pageSize, pageNum: Math.ceil(rows.length / pageSize) });
  },
};

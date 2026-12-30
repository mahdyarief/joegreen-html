import { items, bundles, inventoryMovements, persistStock } from "../mock/stock.js";
import { auth } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
import { canChangeBundleQuantity, bundleQuantityChange, applyBundleQuantityChange, maxPackedPieces, planContextForBundle, plannedBundlePieces, maxResultPieces } from "./stock-bundle-quantity.js";
import { formatPackingInstruction, packingForLane } from "../lib/packing-instruction.js";
import { writeStockMovement, queueProductionOutput, stockMovementView, undoPreview, undoStockMovement, retryBcProductionEntry } from "./stock-movement-actions.js";
export const needsPlanPrint = b => Boolean(b.ProductionPlanningPoLineId && !b.AdjustmentId &&
  b.status === "QR_GENERATED" && !b.hasBeenStockedIn && !b.qrPrintedAt);
const scanRows = () => inventoryMovements.filter(row => row.BundleId && !row.undoOf);
const businessDate = (value, timeZone) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(value));
export const stock = {
  items: ({ search = "", lowStockOnly, ...paging } = {}) => delay(paginate(items.filter(i => i.itemCode.toLowerCase().includes(search.toLowerCase()) && (!lowStockOnly || lowStockOnly === "false" || i.stockPcs < 10)), paging)),
  item: id => { const row = items.find(i => i.id === id); return row ? delay(row) : fail("Item not found"); },
  lookupBundle(code, actor = auth.user) {
    const key = String(code).trim().toUpperCase();
    const row = bundles.find(bundle => [bundle.bundleCode, bundle.id, bundle.Batch?.batchCode].some(value => value?.toUpperCase() === key));
    if (!row) return fail("Bundle not found");
    const { source, lane } = planContextForBundle(row);
    const packingInstruction = source ? formatPackingInstruction(packingForLane(lane, source)) : null;
    return delay({ ...row, needsPlanPrint: needsPlanPrint(row), linkedToSo: source?.sourceType === "SO", canChangeQuantity: canChangeBundleQuantity(row, actor), maxPackedPieces: maxPackedPieces(source), maxResultPieces: maxResultPieces(row), isExtraOnly: source?.sourceType === "EXTRA", packingInstruction });
  },
  qrBundle: code => stock.lookupBundle(code),
  async submitMovement(direction, ids, actor = auth.user, edits = {}) {
    if (!["IN", "OUT"].includes(direction) || !ids.length || ids.length > 100 || new Set(ids).size !== ids.length) throw new Error("Select 1 to 100 unique bundles.");
    if (ids.some(id => bundles.find(b => b.id === id)?.bundleCode.includes("TIMEOUT"))) throw Object.assign(new Error("Submission is unconfirmed."), { unknown: true });
    const results = ids.map(id => {
      const b = bundles.find(r => r.id === id), item = items.find(i => i.id === b?.Item?.id), eligible = b && (direction === "IN" ? ["QR_GENERATED", "STOCK_OUT"].includes(b.status) : b.status === "IN_STOCK");
      if (!eligible || b.validationLocked && direction === "IN") return { bundleId: id, status: "FAILED", reason: "INVALID_STATUS", reasonMessage: `Bundle is not eligible for Stock ${direction === "IN" ? "In" : "Out"}.` };
      if (direction === "IN" && needsPlanPrint(b)) return { bundleId: id, status: "FAILED", reason: "QR_NOT_PRINTED", reasonMessage: "Print or download this plan label before Stock In." };
      // S8: same rule as mobile; a bundle without a BC order and not produced by an adjustment cannot be stocked in.
      if (direction === "IN" && !b.bcProdOrderNo && !b.AdjustmentId) return { bundleId: id, status: "FAILED", reason: "BC_MAPPING_INCOMPLETE", reasonMessage: "This bundle is missing production data. Please contact the admin." };
      if (!item) return { bundleId: id, status: "FAILED", reason: "NOT_FOUND", reasonMessage: "This bundle has no stock item." };
      if (direction === "OUT" && item.stockPcs < b.piecesCount) return { bundleId: id, status: "FAILED", reason: "INSUFFICIENT_STOCK", reasonMessage: "Insufficient stock." };
      let quantityChange;
      try {
        if (direction === "OUT" && edits[id]) throw new Error("Quantity adjustment is available during Stock In.");
        const change = bundleQuantityChange(b, edits[id], actor);
        if (change) quantityChange = applyBundleQuantityChange(b, change);
      } catch (error) {
        return { bundleId: id, status: "FAILED", reason: "QUANTITY_ADJUSTMENT_INVALID", reasonMessage: error.message };
      }
      const previousBundleStatus = b.status;
      const previouslyStockedIn = Boolean(b.hasBeenStockedIn || b.status === "STOCK_OUT" || b.status === "IN_STOCK");
      const adjustmentRef = b.AdjustmentId ? { refType: "ADJUSTMENT", refId: b.AdjustmentId, refCode: b.batchCode } : {};
      const movement = writeStockMovement(b, item, direction, actor, {
        previousBundleStatus, previouslyStockedIn, ...adjustmentRef, ...(quantityChange ? { quantityChange } : {}),
      });
      b.status = direction === "IN" ? "IN_STOCK" : "STOCK_OUT";
      b.hasBeenStockedIn = true;
      if (direction === "IN" && !previouslyStockedIn) queueProductionOutput(b, movement);
      return { bundleId: id, status: "SUCCESS", ...(quantityChange ? { quantityChange } : {}) };
    });
    const successCount = results.filter(r => r.status === "SUCCESS").length;
    if (successCount) persistStock();
    return delay({ total: ids.length, successCount, failedCount: ids.length - successCount, results });
  },
  undoPreview,
  undoStockMovement,
  retryBcProductionEntry,
  scanHistoryUsers() {
    if (!auth.has("inventory.scan_report.read_all")) return fail("You do not have permission to view other users.");
    const users = new Map();
    for (const row of scanRows()) {
      if (row.CreatedByAccount) users.set(String(row.CreatedByAccount.id), row.CreatedByAccount);
    }
    return delay([...users.values()].sort((a, b) => a.fullName.localeCompare(b.fullName)));
  },
  scanHistory({ dateFrom, dateTo, userId, timezone, page = 1, pageSize = 10 }) {
    if (!auth.has(["inventory.scan_report.read_own", "inventory.scan_report.read_all"])) return fail("You do not have permission to view scan history.");
    const actorId = auth.has("inventory.scan_report.read_all") ? userId : auth.user.id;
    const matches = scanRows().filter(row => {
      const date = businessDate(row.createdAt, timezone);
      return date >= dateFrom && date <= dateTo && (!actorId || String(row.CreatedByAccount?.id) === String(actorId));
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const result = paginate(matches, { page, pageSize });
    return delay({ ...result, data: result.data.map(row => ({
      ...row, bundleCode: bundles.find(bundle => bundle.id === row.BundleId)?.bundleCode,
      itemName: items.find(item => item.id === row.ItemId)?.ProductMaster?.name,
    })) });
  },
  inventoryMovements({ itemId, search = "", createdAt, timezone = "Asia/Jakarta", page = 1, pageSize = 10 }) {
    const localDate = value => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
    const bundleCodes = new Map(bundles.filter(b => b.Item?.id === itemId).map(b => [b.id, b.bundleCode]));
    const rows = inventoryMovements.filter(r => r.ItemId === itemId && (!search || bundleCodes.get(r.BundleId)?.toUpperCase() === search.toUpperCase() || (search.toUpperCase().startsWith("MV-") ? r.movementCode.toLowerCase().startsWith(search.toLowerCase()) : r.refCode.toLowerCase().includes(search.toLowerCase()))) && (!createdAt || localDate(r.createdAt) === createdAt)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const result = paginate(rows, { page, pageSize }); return delay({ count: rows.length, records: result.data.map(r => ({ ...stockMovementView(r), bundleCode: bundleCodes.get(r.BundleId) })), page, pageSize, pageNum: Math.ceil(rows.length / pageSize) });
  },
};

import { adjustments as records } from "../mock/adjustments.js";
import { items, bundles, persistStock } from "../mock/stock.js";
import { auth, hasPermission } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
import { adjustmentSourceError, normalizeResultRows, calculateAdjustmentGroupPreview, canAllocateResultLengthsToSourcePanels, ADJUSTMENT_ALLOCATION_ERROR, resultLengthError, groupMaxPieces, bundlePiecesError } from "../pages/inventories/adjustment-logic.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { adjustmentShortfall, allocateAdjustmentPieces, applyAdjustmentShortfall } from "./adjustment-shortfall.js";
import { writeStockMovement } from "./stock-movement-actions.js";
import { salesOrderFor, isOpenSalesOrder } from "./released-sales-orders.js";
import { maxResultPieces, planSourceForBundle } from "./stock-bundle-quantity.js";
import { products } from "../mock/products.js";

// Mock only: lets a check build a record as saved before 2026-12-30 (an original adjusted before Stock In), so the
// code that reads, stocks in and validates those records stays covered. The forms and api.adjustments cannot set it.
let legacySource = false;
export function createLegacyAdjustment(input, actor = auth.user) {
  legacySource = true; // read by prepareAdjustment, which runs before create's first await
  try { return adjustments.create(input, actor); } finally { legacySource = false; }
}

function prepareAdjustment(groups) {
  if (!groups?.length) throw new Error("Please scan at least one source bundle");
  const seen = new Set();
  const deductions = new Map();
  const returns = new Map();
  return groups.map(group => {
    const sourceBundles = group.sourceBundleIds.map(id => bundles.find(bundle => bundle.id === id));
    if (!sourceBundles.length || sourceBundles.some(bundle => !bundle)) throw new Error("Source bundle not found");
    const statusError = sourceBundles.map(bundle => legacySource && bundle.status === "QR_GENERATED" ? "" : adjustmentSourceError(bundle.status)).find(Boolean);
    if (statusError) throw new Error(statusError);
    for (const bundle of sourceBundles) {
      if (seen.has(bundle.id)) throw new Error("This bundle has already been scanned");
      seen.add(bundle.id);
      if (bundle.ProductMaster.id !== group.ProductMasterId || bundle.Item.lengthMm !== group.sourceLengthMm || bundle.Item.id !== sourceBundles[0].Item.id) {
        throw new Error("Scanned bundle data is incomplete");
      }
      const item = items.find(row => row.id === bundle.Item.id);
      if (!item) throw new Error("This bundle has no stock item.");
      if (bundle.status === "IN_STOCK") {
        const quantity = (deductions.get(item.id) ?? 0) + bundle.piecesCount;
        if (quantity > item.stockPcs) throw new Error("Insufficient stock for the selected source bundles.");
        deductions.set(item.id, quantity);
      }
    }
    const input = group.results ?? [];
    if (input.some(row => !Number.isSafeInteger(row.lengthMm) || row.lengthMm < 1 || row.lengthMm > group.sourceLengthMm
      || !row.bundles?.length || row.bundles.some(bundle => !Number.isSafeInteger(bundle.qty) || bundle.qty < 1
        || !Number.isSafeInteger(bundle.piecesCount) || bundle.piecesCount < 1))) {
      throw new Error("Please complete New Item Configuration");
    }
    // PM-INV-07 / PM-INV-08: the same rules as the forms, so a stale or direct request cannot skip them.
    const product = products.find(row => row.id === group.ProductMasterId) ?? sourceBundles[0].ProductMaster;
    const maxPieces = groupMaxPieces(sourceBundles.map(bundle => ({ maxResultPieces: maxResultPieces(bundle), isExtraOnly: planSourceForBundle(bundle)?.sourceType === "EXTRA" })));
    for (const row of input) {
      const error = resultLengthError(product, row.lengthMm) || row.bundles.map(bundle => bundlePiecesError(maxPieces, bundle.piecesCount)).find(Boolean);
      if (error) throw new Error(error);
    }
    const results = normalizeResultRows(input);
    const summary = calculateAdjustmentGroupPreview(group.sourceLengthMm, sourceBundles, results);
    if (summary.offcutLengthMm < 0 || !canAllocateResultLengthsToSourcePanels(group.sourceLengthMm, summary.sourceTotalPieces, results)) {
      throw new Error(ADJUSTMENT_ALLOCATION_ERROR);
    }
    const shortfall = adjustmentShortfall(sourceBundles, group.sourceLengthMm, results, summary);
    const reason = String(group.reason ?? "").trim();
    if (shortfall?.needsReason && !reason) throw new Error("Enter a reason for a short repack, recut or crushing.");
    const outputs = results.flatMap(result => result.bundles.map(config => ({
      lengthMm: result.lengthMm,
      config,
      allocations: Array.from({ length: config.qty }, () => result.lengthMm === group.sourceLengthMm ? allocateAdjustmentPieces(shortfall, config.piecesCount) : []),
    })));
    for (const { line, pieces } of shortfall?.allocations ?? []) {
      if (!line) continue;
      const quantity = (returns.get(line.id) ?? 0) + pieces;
      if (quantity > line.qtyProductionPlanned) throw new Error("Sales Order quantities changed. Refresh the source bundles.");
      returns.set(line.id, quantity);
    }
    return { ...group, sourceBundles, outputs, summary, reason, shortfall };
  });
}

export const adjustments = {
  list({ searchNewItemCode = "", searchSourceItemCode = "", searchReason = "", ...paging } = {}) {
    const reasonNeedle = searchReason.trim().toLowerCase();
    const rows = records.map(r => ({
      ...r,
      newItemCodes: [...new Set(r.groups.flatMap(g => g.resultConfigs.map(c => c.itemCode)))],
      newBatchCodes: [...new Set(r.groups.flatMap(g => g.resultConfigs.map(c => c.batchCode)))],
      sourceItemCodes: [...new Set(r.groups.map(g => g.sourceItem.itemCode))],
      reasons: [...new Set(r.groups.map(g => g.reason).filter(Boolean))],
    })).filter(r =>
      (!searchNewItemCode || r.newItemCodes.some(c => c.toLowerCase().startsWith(searchNewItemCode.toLowerCase())))
      && (!searchSourceItemCode || r.sourceItemCodes.some(c => c.toLowerCase().startsWith(searchSourceItemCode.toLowerCase())))
      && (!reasonNeedle || r.reasons.some(reason => reason.toLowerCase().includes(reasonNeedle)))
    );
    return delay(paginate(rows, paging));
  },
  get(id) {
    const row = records.find(record => record.id === id);
    if (!row) return fail("Adjustment not found");
    const current = new Map(bundles.map(bundle => [bundle.id, bundle]));
    return delay({ ...row,
      groups: row.groups.map(group => ({ ...group,
        sourceBundles: group.sourceBundles.map(bundle => ({ ...bundle, status: current.get(bundle.QrBundleId)?.status,
          laneCode: current.get(bundle.QrBundleId)?.Lane?.laneCode ?? null })),
        returnedTo: (group.returnedTo ?? []).map(entry => ({ ...entry, open: isOpenSalesOrder(salesOrderFor(entry.orderId)) })),
      })),
      generatedBundles: (row.generatedBundles ?? []).map(bundle => current.get(bundle.id) ?? bundle),
    });
  },
  async create({ groups }, actor = auth.user) {
    if (!hasPermission(actor, "inventory.repacking.create")) throw new Error("Adjustment permission required.");
    const checked = prepareAdjustment(groups);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const code = `RPK-${createdAt.slice(2, 7).replace("-", "")}-${String(records.length + 1).padStart(4, "0")}`;
    const generatedBundles = [];
    const detailGroups = checked.map((group, index) => {
      const source = group.sourceBundles[0];
      const resultConfigs = group.outputs.map(({ config, lengthMm, allocations }) => {
        const batchId = crypto.randomUUID();
        const batchCode = `${code}-${index + 1}-${lengthMm}`;
        const itemCode = generateItemCode(source.Item.itemCode, lengthMm);
        let item = items.find(row => row.itemCode === itemCode);
        if (!item) {
          item = { ...items.find(row => row.id === source.Item.id), id: crypto.randomUUID(), lengthMm, itemCode, stockPcs: 0, totalAreaM2: 0 };
          items.push(item);
        }
        const rows = allocations.map(adjustmentAllocations => {
          const row = {
            id: crypto.randomUUID(),
            bundleCode: `${batchCode}-B${generatedBundles.length + 1}`,
            QrBatchId: batchId, Batch: { id: batchId, batchCode }, batchCode,
            AdjustmentId: id, adjustmentAllocations, Item: { id: item.id, itemCode, lengthMm },
            ProductMaster: source.ProductMaster, ProductionPlanning: source.ProductionPlanning,
            Lane: source.Lane, piecesCount: config.piecesCount, status: "QR_GENERATED", createdAt, File: null,
          };
          bundles.push(row);
          generatedBundles.push(row);
          return { id: row.id, bundleCode: row.bundleCode };
        });
        return {
          resultBatchId: batchId, QrBatchId: batchId, batchCode, ItemId: item.id, itemCode, lengthMm,
          classification: lengthMm === group.sourceLengthMm ? "REPACKING" : "RECUTTING", ...config,
          totalPieces: config.qty * config.piecesCount,
          totalLengthMm: lengthMm * config.qty * config.piecesCount, bundles: rows,
        };
      });
      const sourceRows = group.sourceBundles.map(bundle => {
        const previousStatus = bundle.status;
        if (previousStatus === "IN_STOCK") {
          bundle.hasBeenStockedIn = true;
          writeStockMovement(bundle, items.find(row => row.id === bundle.Item.id), "OUT", actor, {
            refId: id, refCode: code, refType: "ADJUSTMENT", adjustmentDeduction: true, adjustmentReason: group.reason || null,
          });
        }
        bundle.status = "INVALID";
        bundle.adjustedBy = id;
        return {
          rowId: crypto.randomUUID(), QrBundleId: bundle.id, bundleCode: bundle.bundleCode,
          batchCode: bundle.Batch?.batchCode, piecesCount: bundle.piecesCount,
          totalLengthMm: bundle.piecesCount * group.sourceLengthMm, previousStatus, isStockDeducted: previousStatus === "IN_STOCK",
        };
      });
      const returnedTo = applyAdjustmentShortfall(group.shortfall);
      return {
        id: crypto.randomUUID(), groupNo: index + 1, ProductMasterId: group.ProductMasterId,
        sourceItem: { ...source.Item, name: source.ProductMaster.name, displaySpecification: source.ProductMaster.displaySpecification },
        summary: { ...group.summary, sourceBundleCount: sourceRows.length, resultBundleCount: resultConfigs.reduce((sum, config) => sum + config.qty, 0) },
        reason: group.reason || null, returnedPcs: group.shortfall?.returned ?? 0, returnedTo,
        sourceBundles: sourceRows, resultConfigs,
      };
    });
    records.unshift({
      id, code, CreatedByAccountId: actor.id, CreatedByAccount: { id: actor.id, fullName: actor.fullName }, createdAt,
      summary: { sourceBundleCount: detailGroups.reduce((sum, group) => sum + group.sourceBundles.length, 0), resultBundleCount: generatedBundles.length },
      groups: detailGroups, generatedBundles,
    });
    persistStock();
    return delay({ id, code, generatedBundles: generatedBundles.map(bundle => ({ id: bundle.id, bundleCode: bundle.bundleCode })) });
  },
};

import { auth } from "../auth.js";
import { bundles, inventoryMovements, items } from "../mock/stock.js";
import { salesOrders } from "../mock/production-plannings.js";
import { stagedProductionOutputFailures } from "../mock/bc-production-output.js";
import { delay } from "./_util.js";
import { planSourceForBundle } from "./stock-bundle-quantity.js";
import { bcPushRun, settleBcPushRun } from "./bc-pull.js";
import { recordStockMovement } from "../lib/stock-movement-record.js";
import { adjustments } from "../mock/adjustments.js";
import { groupAdjustmentTypes, resultAdjustmentType } from "../lib/adjustment-types.js";

export const undoReasons = {
  WRONG_ITEM_SCANNED: "Wrong item scanned", WRONG_QUANTITY: "Wrong quantity", DUPLICATE_ENTRY: "Duplicate entry",
  DELIVERY_CANCELLED: "Delivery cancelled", OTHER: "Other",
};
const movementById = id => inventoryMovements.find(row => String(row.id) === String(id));

export function writeStockMovement(bundle, item, direction, actor, extra = {}) {
  return recordStockMovement(inventoryMovements, bundle, item, direction, actor, extra);
}

export function queueProductionOutput(bundle, movement) {
  // Mock only: the actual integration outbox and BC production posting belong to B14.
  if (!bundle.bcProdOrderNo || inventoryMovements.some(row => row.BundleId === bundle.id && row.bcProductionEntryOutbox
    && row.bcProductionEntryOutbox.status !== "CANCELLED")) return;
  movement.bcProductionEntryOutbox = {
    status: "PENDING", bcProdOrderNo: bundle.bcProdOrderNo, readyAt: Date.now() + 600,
    failNext: stagedProductionOutputFailures.delete(bundle.id),
    runId: bcPushRun({ domain: "PRODUCTION_ENTRY", sourceType: "STOCK_MOVEMENT", sourceId: movement.id }).id,
  };
}

function settleOutput(outbox, movementId) {
  if (!outbox || !["PENDING", "RETRY_SCHEDULED"].includes(outbox.status) || outbox.readyAt > Date.now()) return;
  outbox.status = outbox.failNext ? "FAILED" : "SUCCESS";
  if (outbox.failNext) outbox.lastErrorMessage = "Business Central production output could not be posted.";
  else { outbox.bcEntryNo = `PE-${movementId}`; delete outbox.lastErrorMessage; }
  delete outbox.failNext;
  delete outbox.readyAt;
  settleBcPushRun(outbox.runId, outbox.status, { error: outbox.lastErrorMessage ?? null, documentNo: outbox.bcEntryNo ?? null });
}

export function retryBcProductionEntry(id) {
  if (!auth.has("inventory.stock_movement.read")) throw new Error("Stock movement permission required.");
  const movement = movementById(id), outbox = movement?.bcProductionEntryOutbox;
  settleOutput(outbox, movement?.id);
  if (outbox?.status !== "FAILED" || movement.undoneBy) throw new Error("Only a failed production output can be retried.");
  Object.assign(outbox, { status: "RETRY_SCHEDULED", readyAt: Date.now() + 600 });
  settleBcPushRun(outbox.runId, "RETRY_SCHEDULED");
  return delay(outbox);
}

function undoCandidate(id) {
  const movement = movementById(id);
  const bundle = bundles.find(row => row.id === movement?.BundleId);
  const item = items.find(row => row.id === movement?.ItemId);
  if (!movement || !item) throw new Error("Movement not found.");
  settleOutput(movement.bcProductionEntryOutbox, movement.id);
  const direction = movement.movementType === "IN" ? "OUT" : "IN";
  const quantityAfter = item.stockPcs + (direction === "IN" ? movement.qty : -movement.qty);
  const first = bundle && inventoryMovements.find(row => row.BundleId === bundle.id);
  const source = bundle && planSourceForBundle(bundle);
  const line = salesOrders.find(row => row.id === source?.OrderId)?.lines.find(row => row.id === source?.OrderItemId);
  const returned = movement.quantityChange?.returnedPcs ?? 0;
  const blockedReasonMessage = !auth.has("inventory.stock_movement.undo") ? "Undo permission required."
    : !bundle || movement.undoOf || movement.undoneBy || first !== movement ? "Only the latest eligible scan for a bundle can be undone."
    : bundle.adjustedBy || movement.adjustmentDeduction ? "This movement belongs to an adjustment."
    // Backend StockMovementUndoEligibilityHelper: only an unsent output can be cancelled.
    : !["PENDING", "CANCELLED", undefined].includes(movement.bcProductionEntryOutbox?.status) ? "Business Central processing or delivery evidence prevents this undo."
    : bundle.validationLocked ? "This lane has already been validated."
    : quantityAfter < 0 ? "There are insufficient pieces to undo this Stock In."
    : returned && (!line || line.qtyRemainingToPlan < returned) ? "The Sales Order shortfall has already been planned."
    : "";
  return { movement, bundle, item, direction, quantityAfter, line, returned, blockedReasonMessage };
}

export function stockMovementView(movement) {
  settleOutput(movement.bcProductionEntryOutbox, movement.id);
  const adjustment = movement.refType === "ADJUSTMENT" ? adjustments.find(record => record.id === movement.refId) : null;
  const group = adjustment?.groups.find(group => group.sourceBundles.some(bundle => bundle.QrBundleId === movement.BundleId)
    || group.resultConfigs.some(config => config.bundles.some(bundle => bundle.id === movement.BundleId)));
  const result = group?.resultConfigs.find(config => config.bundles.some(bundle => bundle.id === movement.BundleId));
  const details = adjustment && group ? { code: adjustment.code, reason: group.reason,
    types: result ? [resultAdjustmentType(result, group.sourceItem.lengthMm)] : groupAdjustmentTypes(group) } : null;
  const row = details ? { ...movement, adjustment: details } : movement;
  if (!auth.has("inventory.stock_movement.undo") || !movement.BundleId) return row;
  const { blockedReasonMessage } = undoCandidate(movement.id);
  return { ...row, actions: { undo: { canPreview: !blockedReasonMessage, blockedReasonMessage } } };
}

export function undoPreview(id) {
  const { movement, item, direction, quantityAfter, blockedReasonMessage } = undoCandidate(id);
  return delay({ movement, undo: { movementType: direction, qty: movement.qty, qtyBefore: item.stockPcs, qtyAfter: quantityAfter },
    eligibility: { canUndo: !blockedReasonMessage, blockedReasonMessage } });
}

export function undoStockMovement({ stockMovementId, reasonCode, note = "" }) {
  const { movement, bundle, item, direction, line, returned, blockedReasonMessage } = undoCandidate(stockMovementId);
  if (blockedReasonMessage) throw new Error(blockedReasonMessage);
  if (!Object.hasOwn(undoReasons, reasonCode)) throw new Error("Select a reason.");
  if (note.trim().length > 255) throw new Error("Note must not exceed 255 characters.");
  const compensation = writeStockMovement({ ...bundle, piecesCount: movement.qty }, item, direction, auth.user, {
    undoOf: { id: movement.id, movementCode: movement.movementCode }, undoReasonCode: reasonCode, undoNote: note.trim(),
  });
  movement.undoneBy = { id: compensation.id, movementCode: compensation.movementCode };
  bundle.status = movement.previousBundleStatus ?? (direction === "IN" ? "IN_STOCK" : "QR_GENERATED");
  bundle.hasBeenStockedIn = movement.previouslyStockedIn ?? (bundle.status === "IN_STOCK" || bundle.status === "STOCK_OUT");
  if (movement.quantityChange) bundle.piecesCount = movement.quantityChange.previous;
  if (returned) { line.qtyRemainingToPlan -= returned; line.qtyProductionPlanned += returned; }
  if (movement.bcProductionEntryOutbox) {
    movement.bcProductionEntryOutbox.status = "CANCELLED";
    settleBcPushRun(movement.bcProductionEntryOutbox.runId, "CANCELLED");
  }
  return delay(compensation);
}

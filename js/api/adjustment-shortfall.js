import { bundles } from "../mock/stock.js";
import { salesOrders } from "../mock/production-plannings.js";
import { planSourceForBundle, plannedBundlePieces } from "./stock-bundle-quantity.js";

function allocationsFor(bundle) {
  if (bundle.adjustmentAllocations) return bundle.adjustmentAllocations.map(allocation => ({
    origin: bundles.find(candidate => candidate.id === allocation.bundleId), pieces: allocation.pieces,
  }));
  return [{ origin: bundle, pieces: Math.min(bundle.piecesCount, plannedBundlePieces(bundle)) }];
}

export const ADJUSTMENT_MIXED_SO_ERROR = "Repack each Sales Order separately. Take replacement pieces from stock without a Sales Order.";

// Only panels retaining the ordered length can cover the original SO.
export function adjustmentShortfall(sourceBundles, sourceLengthMm, results, summary) {
  const retained = results.filter(row => row.lengthMm === sourceLengthMm)
    .flatMap(row => row.bundles).reduce((n, b) => n + b.qty * b.piecesCount, 0);
  const allocations = sourceBundles.flatMap(allocationsFor).flatMap(({ origin, pieces }) => {
    const source = origin && planSourceForBundle(origin);
    if (!source) return [];
    // PM-INV-04: trace Without SO / Extra sources too, so their lane can see the replacement received.
    if (source.sourceType !== "SO") return [{ origin, pieces }];
    const order = salesOrders.find(order => order.id === source.OrderId);
    const line = order?.lines.find(row => row.id === source.OrderItemId);
    if (!line) throw new Error("Sales Order allocation is unavailable.");
    return [{ origin, order, line, pieces }];
  // Sales Order pieces are kept first; pieces planned without a Sales Order absorb the loss.
  }).sort((a, b) => Boolean(b.line) - Boolean(a.line));
  const orderLines = allocations.filter(entry => entry.line);
  const allocated = orderLines.reduce((total, entry) => total + entry.pieces, 0);
  const returned = Math.max(0, allocated - retained);
  // PM-INV-03: a result bundle of the original length never holds pieces of two Sales Order lines.
  if (retained && new Set(orderLines.map(entry => entry.line.id)).size > 1) throw new Error(ADJUSTMENT_MIXED_SO_ERROR);
  return { allocations, returned, needsReason: retained < summary.sourceTotalPieces };
}

export function allocateAdjustmentPieces(shortfall, quantity) {
  const result = [];
  for (const entry of shortfall?.allocations ?? []) {
    const pieces = Math.min(quantity, entry.pieces);
    if (!pieces) continue;
    result.push({ bundleId: entry.origin.id, pieces });
    entry.pieces -= pieces;
    quantity -= pieces;
  }
  return result;
}

export function applyAdjustmentShortfall(shortfall) {
  const returned = new Map();
  for (const { origin, order, line, pieces } of shortfall?.allocations ?? []) {
    if (!pieces || !line) continue;
    origin.adjustmentReturnedPcs = (origin.adjustmentReturnedPcs ?? 0) + pieces;
    line.qtyProductionPlanned -= pieces;
    line.qtyRemainingToPlan += pieces;
    const detail = returned.get(line.id) ?? { orderId: order.id, orderCode: order.orderCode, itemCode: line.itemCode, pieces: 0 };
    detail.pieces += pieces;
    returned.set(line.id, detail);
  }
  return [...returned.values()];
}

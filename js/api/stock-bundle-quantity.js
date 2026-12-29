import { hasPermission } from "../auth.js";
import { plannings, salesOrders } from "../mock/production-plannings.js";
import { products } from "../mock/products.js";

export const plannedBundlePieces = bundle => bundle.plannedPiecesCount ?? bundle.piecesCount;

export function planContextForBundle(bundle) {
  const plan = plannings.find(row => row.id === bundle.ProductionPlanning?.id);
  const poLine = plan?.poLines.find(row => row.id === bundle.ProductionPlanningPoLineId);
  return {
    source: plan?.sources.find(row => row.id === poLine?.ProductionPlanningSourceId),
    lane: plan?.lanes.find(row => row.id === poLine?.ProductionPlanningLaneId),
  };
}

export function planSourceForBundle(bundle) {
  return planContextForBundle(bundle).source;
}

export function canChangeBundleQuantity(bundle, actor) {
  return hasPermission(actor, "inventory.repacking.create") && bundle.status === "QR_GENERATED"
    && !bundle.validationLocked && Boolean(planSourceForBundle(bundle));
}

// PM-INV-02: an Extra source is always one bundle of any size, so the product maximum does not apply (null = no limit).
export function maxPackedPieces(source) {
  return source && source.sourceType !== "EXTRA" ? products.find(row => row.id === source.ProductMasterId)?.maxPcsPerBundle ?? source.maxPcsPerBundle : null;
}

// PM-INV-08: most pieces an adjustment result may hold when this bundle is a source. Same product maximum as Stock In.
// shortcut: a result bundle made from Extra bundles is not traced back, so it follows the product maximum when adjusted again.
export function maxResultPieces(bundle) {
  const source = planSourceForBundle(bundle);
  return source?.sourceType === "EXTRA" ? null
    : products.find(row => row.id === bundle.ProductMaster?.id)?.maxPcsPerBundle ?? source?.maxPcsPerBundle ?? null;
}

// INV-02: commit the physical quantity with Stock In. Abandoning the review changes no stock or SO.
export function bundleQuantityChange(bundle, edit, actor) {
  if (!edit) return null;
  const { piecesCount, reason } = edit;
  if (!canChangeBundleQuantity(bundle, actor)) throw new Error("Quantity can only be adjusted by an authorised user before stocking in a plan bundle.");
  const source = planSourceForBundle(bundle);
  const maximum = maxPackedPieces(source);
  if (source.sourceType === "EXTRA") {
    if (!Number.isInteger(piecesCount) || piecesCount < 1) throw new Error("Enter a whole number of at least 1 piece.");
  } else if (!Number.isInteger(piecesCount) || piecesCount < 1 || !Number.isFinite(maximum) || piecesCount > maximum) {
    throw new Error(Number.isFinite(maximum) ? `Enter 1 to ${maximum} pieces.` : "The product's maximum pieces per bundle is unavailable.");
  }
  if (piecesCount === bundle.piecesCount) return null;
  const note = String(reason ?? "").trim();
  if (!note) throw new Error("Enter a reason for changing the bundle quantity.");
  const planned = plannedBundlePieces(bundle);
  const returned = Math.max(0, planned - piecesCount);
  const line = source.sourceType === "SO" ? salesOrders.find(row => row.id === source.OrderId)?.lines.find(row => row.id === source.OrderItemId) : null;
  if (returned && source.sourceType === "SO" && (!line || line.qtyProductionPlanned < returned)) {
    throw new Error("Sales Order quantities changed. Refresh the bundle before stocking it in.");
  }
  return { planned, previous: bundle.piecesCount, actual: piecesCount, reason: note, line, returned: line ? returned : 0 };
}

export function applyBundleQuantityChange(bundle, change) {
  const { line, returned, ...history } = change;
  bundle.plannedPiecesCount = history.planned;
  bundle.piecesCount = history.actual;
  if (line && returned) {
    line.qtyProductionPlanned -= returned;
    line.qtyRemainingToPlan += returned;
  }
  return { ...history, returnedPcs: returned };
}

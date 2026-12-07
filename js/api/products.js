import { bundleRange } from "../lib/bundle-rules.js";
import { products as rows } from "../mock/products.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { bcItems } from "../mock/bc-items.js";
import { delay, fail, paginate } from "./_util.js";
import { checkBcItem, evaluateBcMapping } from "./bc-mapping.js";
import { DEFAULT_PANEL_LENGTH_STEP_MM, generatePanelCode, isPatternWireType, panelSpecification, mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { bcMapping } from "../mock/bc-mapping.js";
import { emit } from "../tour/events.js";
import { bcPull } from "./bc-pull.js";
import { canSelectPanelType } from "../lib/panel-types.js";
import { findPanelWeight } from "./panel-weights.js";
const identities = ["panelType", "thicknessMm", "diameterMm", "hollowCount", "widthMm", "wireType", "wiredCode"];
const panelDimensions = ["thicknessMm", "diameterMm", "widthMm", "minLengthMm", "maxLengthMm", "lengthStepMm"];
// ListProductMastersUseCase.execute orders these types first, then by descending code.
const panelTypeOrder = new Map(["XS", "X3", "X2", "X1", "UL"].map((type, index) => [type, index]));
const jobs = new Map();
const linkedVariant = (row, no) => row?.bcVariantNos?.includes(no);
const linked = no => rows.find(row => (row.source === "BC" && row.externalKey === no) || linkedVariant(row, no));
const stagedMaster = item => item.localStatus.status === "IMPORTED"
  ? rows.find(row => row.id === item.localStatus.productMasterId)
  : null;
function withRules(r) {
  const product = stagedMaster(r) ?? linked(r.no);
  if (product?.deletedAt) r = { ...r, localStatus: { ...r.localStatus, status: "NEW", deletedAt: product.deletedAt } };
  else if (product) return { ...r, normalizedProductCode: product.code,
    localStatus: { ...r.localStatus, status: "IMPORTED", productMasterId: product.id } };
  else if (r.localStatus.status === "IMPORTED") {
    const existing = rows.find(row => row.code === r.normalizedProductCode);
    if (existing) return { ...r, localStatus: { status: "CONFLICT", productMasterId: existing.id,
      skipReason: "The local Product Master has the same code but a different BC identity." } };
    r = { ...r, localStatus: { status: "NEW", productMasterId: null, itemId: null } };
  }
  let c = evaluateBcMapping(r);
  if (c.status === "NEW") {
    const code = c.normalizedProductCode ?? r.no;
    const existing = rows.find(row => row.code === code);
    if (existing?.deletedAt) c = evaluateBcMapping({ ...r, localStatus: { deletedAt: existing.deletedAt } });
    else if (existing && existing.category !== c.category) {
      return { ...r, ...c, localStatus: { status: "CONFLICT", productMasterId: existing.id,
        skipReason: "The local Product Master has the same code but a different category." } };
    }
  }
  return { ...r, ...c, localStatus: { ...r.localStatus, status: c.status, skipRule: c.rule ?? null,
    skipReason: c.reason ?? null, skipFix: c.fix ?? null } };
}

function importItem(item) {
  const mapped = mapBcItemToProduct(item);
  const existing = rows.find(row => row.code === mapped.code);
  if (existing) {
    // Mock only: persist the variant link with the Product Master so it survives a Free use reload.
    existing.bcVariantNos = [...(existing.bcVariantNos ?? []), item.no];
    return { product: existing, merged: true };
  }
  const now = new Date().toISOString();
  const product = { ...mapped, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  rows.push(product);
  return { product, merged: false };
}

function pullItems({ incomplete, itemNos } = {}) {
  // The staging extract is partial. Products absent from the sample keep their lifecycle status.
  if (incomplete) throw new Error("Business Central item pull did not complete. Product statuses were preserved.");
  const items = itemNos ? bcItems.filter(item => itemNos.includes(item.no)) : bcItems;
  const details = items.map(item => {
    const existing = linked(item.no), preview = withRules(item);
    if (preview.localStatus.status === "SKIPPED" || preview.localStatus.status === "CONFLICT") {
      return { externalNo: item.no, status: preview.localStatus.status, skipFix: preview.localStatus.skipFix, message: preview.localStatus.skipReason ?? "Product identity conflict" };
    }
    const staged = stagedMaster(item) ?? (linkedVariant(existing, item.no) ? existing : null);
    if (staged) {
      // A single length variant does not define the staged Product Master's length range.
      const restored = staged.statusBeforeBcMissing;
      if (restored) { staged.status = restored; delete staged.statusBeforeBcMissing; }
      const message = restored ? `INACTIVE → ${restored}` : item.hasDimensionMismatch
        ? `Already linked using BC dimensions (${item.normalizedItemCode})` : "Already linked";
      return { externalNo: item.no, localEntityId: staged.id, status: "MERGED", message };
    }
    if (existing) {
      const mapped = checkBcItem(item, undefined, existing.panelType);
      if (mapped.status === "SKIPPED") return { externalNo: item.no, status: "SKIPPED", skipFix: mapped.fix, message: mapped.reason };
      const { code, name, displaySpecification, minLengthMm, maxLengthMm, category, dryWeightPerM2, unitOfMeasure,
        unitWeightKg, ...dimensions } = mapBcItemToProduct({ ...item, ...mapped });
      const restored = existing.statusBeforeBcMissing;
      Object.assign(existing, { code, name, displaySpecification, minLengthMm, maxLengthMm, category, dryWeightPerM2, unitOfMeasure, unitWeightKg,
        ...Object.fromEntries(identities.map(key => [key, dimensions[key]])), updatedAt: new Date().toISOString() });
      if (restored) { existing.status = restored; delete existing.statusBeforeBcMissing; }
      return { externalNo: item.no, localEntityId: existing.id, status: "MERGED", message: restored ? `INACTIVE → ${restored}` : "BC product refreshed" };
    }
    const { product, merged } = importItem(preview);
    return { externalNo: item.no, localEntityId: product.id, status: merged ? "MERGED" : "SYNCED",
      message: merged ? "Linked to existing Product Master" : "Product imported as Draft" };
  });
  return details;
}
const pull = bcPull("ITEM", "BC_ITEM_PULL_SYNC", pullItems);
function save(id, body) {
  const row = rows.find(r => r.id === id);
  if (row?.status === "INACTIVE" && Object.keys(body).some(k => k !== "status")) return fail("Inactive product can only have status updated");
  if (row?.everPublished && identities.some(k => k in body)) return fail("Dimension fields are locked after publish");
  if (row?.source === "BC" && Object.keys(body).some(key => key !== "status")) return fail("This product master is linked to Business Central. Only status can be updated.");
  const target = row ? { ...row } : { id: crypto.randomUUID(), source: "E_ORDERING", isImported: false, everPublished: false, createdAt: new Date().toISOString(), ImageUpload: null, deletedAt: null };
  Object.assign(target, body, { updatedAt: new Date().toISOString() });
  if (target.category === "PANEL") {
    const invalidDimension = panelDimensions.find(key => key in body && !Number.isSafeInteger(body[key]));
    if (invalidDimension) return fail("Enter panel dimensions in whole millimetres (mm).");
    if (!row) target.lengthStepMm ??= DEFAULT_PANEL_LENGTH_STEP_MM;
  }
  if (target.category === "PANEL" && (!row || identities.some(k => k in body))) {
    if (!canSelectPanelType(target.panelType, row?.panelType)) return fail("Select an active panel type.");
    const wireChanged = target.wireType !== row?.wireType || target.wiredCode !== row?.wiredCode;
    if (wireChanged && isPatternWireType(target.wireType) && !bcMapping.thicknessCodes.includes(target.wiredCode)) {
      return fail("Select a wire thickness code configured in Product Settings → BC Mapping.");
    }
    Object.assign(target, { code: generatePanelCode(target), displaySpecification: panelSpecification(target) });
  }
  if (target.category === "PANEL" && target.panelWeightProfileId) {
    const profile = findPanelWeight(target);
    if (profile?.id !== target.panelWeightProfileId) return fail("Select a panel weight profile that matches the product.");
    target.dryWeightPerM2 = profile.dryWeightPerM2;
  }
  if (target.category === "ACCESSORY" && !target.code) target.code = `2${String(rows.length+1).padStart(7,"0")}`;
  if (target.status === "PUBLISHED") target.everPublished = true;
  if (body.ImageUploadId === null) target.ImageUpload = null;
  if (row) {
    Object.assign(row, target);
    if ("status" in body) delete row.statusBeforeBcMissing;
  } else rows.push(target);
  if (target.status === "PUBLISHED") emit("product:published", { itemNo: target.externalKey });
  return delay(row ?? target);
}
export const products = {
  list(f = {}) {
    const search = f.search?.trim().toLowerCase();
    const matches = rows.filter(row => (!f.status || f.status === "ALL" || row.status === f.status)
      && (!f.category || f.category === "ALL" || row.category === f.category)
      && (!search || [row.code, row.name, row.displaySpecification].some(value => value?.toLowerCase().includes(search))));
    matches.sort((a, b) => (panelTypeOrder.get(a.panelType) ?? 99) - (panelTypeOrder.get(b.panelType) ?? 99)
      || b.code.localeCompare(a.code));
    return delay(paginate(matches, f));
  },
  get(id) { const r = rows.find(r => r.id === id); return r ? delay({ ...r, ...bundleRange(r.thicknessMm), concreteDensityKgPerM3: r.panelType ? concreteDensity.byPanelType[r.panelType] ?? null : null }) : fail("Product not found"); },
  create: body => save(null, body), update: (id, body) => rows.some(r => r.id === id) ? save(id, body) : fail("Product not found"),
  panelWeight: profile => delay(findPanelWeight(profile)),
  dropdown: async (f = {}) => (await products.list({ ...f, page: 1, pageSize: f.pageSize ?? 100 })).data,
  bcSyncStatus: pull.status,
  bcSync: pull.enqueue,
  bcSearch(f) { return delay({ items: bcItems.map(withRules).filter(r => (!f.no || r.no.toLowerCase().startsWith(f.no.toLowerCase())) && (!f.description || r.description.toLowerCase().includes(f.description.toLowerCase())) && ["thickness", "hollow", "diameter", "width", "length", "wiredNonWired"].every(k => !f[k] || String(r[k]) === String(f[k]))).slice(0,50) }); },
  bcImport({ itemNos }) {
    const selected = bcItems.filter(r => itemNos.includes(r.no) && withRules(r).localStatus.status === "NEW");
    const merged = selected.map(item => importItem(withRules(item))).filter(result => result.merged).length;
    emit("product:imported", { itemNos: selected.map(r => r.no) });
    const jobId = crypto.randomUUID(); jobs.set(jobId, { foundItemNos: selected.map(r => r.no), missingItemNos: itemNos.filter(no => !bcItems.some(r => r.no === no)), synced: selected.length - merged, merged, conflicted: 0, skipped: itemNos.length-selected.length, failed: 0 }); return delay({ jobId });
  },
  bcImportStatus: jobId => delay({ jobId, state: "completed", isFinished: true, result: { summary: jobs.get(jobId) } }),
};

import { products as rows } from "../mock/products.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { bcItems } from "../mock/bc-items.js";
import { delay, fail, paginate } from "./_util.js";
import { checkBcItem } from "./bc-mapping.js";
import { DEFAULT_PANEL_LENGTH_STEP_MM, generatePanelCode, panelSpecification, mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { emit } from "../tour/events.js";
import { bcPull } from "./bc-pull.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { canSelectPanelType } from "../lib/panel-types.js";
const identities = ["panelType", "thicknessMm", "diameterMm", "hollowCount", "widthMm", "wireType", "wiredCode"];
const panelDimensions = ["thicknessMm", "diameterMm", "widthMm", "minLengthMm", "maxLengthMm", "lengthStepMm"];
const jobs = new Map();
const linked = no => rows.find(row => row.source === "BC" && row.externalKey === no);
function withRules(r) {
  const product = linked(r.no);
  if (product?.deletedAt) r = { ...r, localStatus: { ...r.localStatus, deletedAt: product.deletedAt } };
  else if (product) return { ...r, localStatus: { ...r.localStatus, status: "IMPORTED", productMasterId: product.id } };
  if (["IMPORTED", "CONFLICT"].includes(r.localStatus.status)) return r;
  const c = checkBcItem(r);
  const preview = { ...r, ...c, localStatus: { ...r.localStatus, status: c.status, skipRule: c.rule ?? null,
    skipReason: c.reason ?? null, skipFix: c.fix ?? null } };
  if (c.status === "NEW" && c.category === "PANEL") {
    const { code } = mapBcItemToProduct(preview);
    preview.normalizedProductCode = code;
    preview.normalizedItemCode = generateItemCode(code, r.length);
  }
  return preview;
}

function importItem(item) {
  const now = new Date().toISOString();
  const row = { ...mapBcItemToProduct(item), id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  rows.push(row);
  return row;
}

function pullItems({ omitItemNo, incomplete } = {}) {
  // Mock only: scenarios can omit a seed item or simulate an interrupted BC response.
  if (incomplete) throw new Error("Business Central item pull did not complete. Product statuses were preserved.");
  const items = bcItems.filter(item => item.no !== omitItemNo);
  const details = items.map(item => {
    const existing = linked(item.no), preview = withRules(item);
    if (preview.localStatus.status === "SKIPPED" || preview.localStatus.status === "CONFLICT") {
      return { externalNo: item.no, status: preview.localStatus.status, skipFix: preview.localStatus.skipFix, message: preview.localStatus.skipReason ?? "Product identity conflict" };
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
    const imported = preview.localStatus.status === "NEW" ? importItem(preview) : null;
    return { externalNo: item.no, localEntityId: imported?.id ?? preview.localStatus.productMasterId, status: "SYNCED",
      message: imported ? "Product imported as Draft" : "Already linked" };
  });
  const present = new Set(items.map(item => item.no));
  for (const product of rows) {
    if (product.source !== "BC" || !product.externalKey || product.deletedAt || product.status === "INACTIVE" || present.has(product.externalKey)) continue;
    product.statusBeforeBcMissing = product.status;
    product.status = "INACTIVE";
    product.updatedAt = new Date().toISOString();
    details.push({ externalNo: product.externalKey, localEntityId: product.id, status: "SYNCED",
      message: `${product.code}: ${product.statusBeforeBcMissing} → INACTIVE (missing from BC)` });
  }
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
    Object.assign(target, { code: generatePanelCode(target), displaySpecification: panelSpecification(target) });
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
  list(f = {}) { return delay(paginate(rows.filter(r => (!f.status || f.status === "ALL" || r.status === f.status) && (!f.category || r.category === f.category) && (!f.search || `${r.code} ${r.name} ${r.displaySpecification}`.toLowerCase().includes(f.search.toLowerCase()))), f)); },
  get(id) { const r = rows.find(r => r.id === id); return r ? delay({ ...r, concreteDensityKgPerM3: r.panelType ? concreteDensity.byPanelType[r.panelType] ?? null : null }) : fail("Product not found"); },
  create: body => save(null, body), update: (id, body) => rows.some(r => r.id === id) ? save(id, body) : fail("Product not found"),
  dropdown: async (f = {}) => (await products.list({ ...f, page: 1, pageSize: f.pageSize ?? 100 })).data,
  bcSyncStatus: pull.status,
  bcSync: pull.enqueue,
  bcSearch(f) { return delay({ items: bcItems.map(withRules).filter(r => (!f.no || r.no.toLowerCase().startsWith(f.no.toLowerCase())) && (!f.description || r.description.toLowerCase().includes(f.description.toLowerCase())) && ["thickness", "hollow", "diameter", "width", "length", "wiredNonWired"].every(k => !f[k] || String(r[k]) === String(f[k]))).slice(0,50) }); },
  bcImport({ itemNos }) {
    const selected = bcItems.filter(r => itemNos.includes(r.no) && withRules(r).localStatus.status === "NEW");
    for (const item of selected) importItem(withRules(item));
    emit("product:imported", { itemNos: selected.map(r => r.no) });
    const jobId = crypto.randomUUID(); jobs.set(jobId, { foundItemNos: selected.map(r => r.no), missingItemNos: itemNos.filter(no => !bcItems.some(r => r.no === no)), synced: selected.length, merged: 0, conflicted: 0, skipped: itemNos.length-selected.length, failed: 0 }); return delay({ jobId });
  },
  bcImportStatus: jobId => delay({ jobId, state: "completed", isFinished: true, result: { summary: jobs.get(jobId) } }),
};

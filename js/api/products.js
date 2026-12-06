import { products as rows } from "../mock/products.js";
import { bcItems } from "../mock/bc-items.js";
import { delay, fail, paginate } from "./_util.js";
import { checkBcItem } from "./bc-mapping.js";
import { generatePanelCode, panelSpecification, mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { emit } from "../tour/events.js";
const identities = ["panelType", "thicknessMm", "diameterMm", "hollowCount", "widthMm", "wireType", "wiredCode"];
const jobs = new Map(); let syncUntil = 0;
// MD-01: rows not yet linked are re-checked against the current BC mapping on every search / import.
function withRules(r) {
  if (["IMPORTED", "CONFLICT"].includes(r.localStatus.status)) return r;
  const c = checkBcItem(r);
  return { ...r, ...(c.status === "NEW" ? { category: c.category, panelType: c.panelType, wireType: c.wireType, wiredCode: c.wiredCode } : {}),
    localStatus: { ...r.localStatus, status: c.status, skipRule: c.rule ?? null, skipReason: c.reason ?? null, skipFix: c.fix ?? null } };
}
function save(id, body) {
  const row = rows.find(r => r.id === id);
  if (row?.status === "INACTIVE" && Object.keys(body).some(k => k !== "status")) return fail("Inactive product can only have status updated");
  if (row?.everPublished && identities.some(k => k in body)) return fail("Dimension fields are locked after publish");
  if (row?.source === "BC" && ["name", "category", "displaySpecification", "dryWeightPerM2", "minLengthMm", "maxLengthMm", ...(row.category === "PANEL" ? ["unitOfMeasure"] : []), ...identities].some(k => k in body)) return fail("This product master is linked to Business Central. Only local-owned fields can be updated.");
  const target = row ?? { id: crypto.randomUUID(), source: "E_ORDERING", isImported: false, everPublished: false, createdAt: new Date().toISOString(), ImageUpload: null, deletedAt: null };
  Object.assign(target, body, { updatedAt: new Date().toISOString() });
  if (target.category === "PANEL" && (!row || identities.some(k => k in body))) Object.assign(target, { code: generatePanelCode(target), displaySpecification: panelSpecification(target) });
  if (target.category === "ACCESSORY" && !target.code) target.code = `2${String(rows.length+1).padStart(7,"0")}`;
  if (target.status === "PUBLISHED") target.everPublished = true;
  if (body.ImageUploadId === null) target.ImageUpload = null;
  if (!row) rows.push(target);
  if (target.status === "PUBLISHED") emit("product:published");
  return delay(target);
}
export const products = {
  list(f = {}) { return delay(paginate(rows.filter(r => (!f.status || f.status === "ALL" || r.status === f.status) && (!f.category || r.category === f.category) && (!f.search || `${r.code} ${r.name} ${r.displaySpecification}`.toLowerCase().includes(f.search.toLowerCase()))), f)); },
  get(id) { const r = rows.find(r => r.id === id); return r ? delay(r) : fail("Product not found"); },
  create: body => save(null, body), update: (id, body) => rows.some(r => r.id === id) ? save(id, body) : fail("Product not found"),
  dropdown: async (f = {}) => (await products.list({ ...f, page: 1, pageSize: f.pageSize ?? 100 })).data,
  bcSyncStatus: () => delay({ queueName: "BC_ITEM_PULL_SYNC", syncDomain: "ITEM", isQueuedOrRunning: Date.now() < syncUntil, counts: { waiting: 0, active: Date.now() < syncUntil ? 1 : 0, delayed: 0 } }),
  bcSync() { syncUntil = Date.now()+5000; return delay({ ok: true }); },
  bcSearch(f) { emit("bc:searched"); return delay({ items: bcItems.map(withRules).filter(r => (!f.no || r.no.toLowerCase().startsWith(f.no.toLowerCase())) && (!f.description || r.description.toLowerCase().includes(f.description.toLowerCase())) && ["thickness", "hollow", "diameter", "width", "length", "wiredNonWired"].every(k => !f[k] || String(r[k]) === String(f[k]))).slice(0,50) }); },
  bcImport({ itemNos }) {
    const selected = bcItems.filter(r => itemNos.includes(r.no) && withRules(r).localStatus.status === "NEW");
    for (const item of selected) { const p = { ...mapBcItemToProduct(withRules(item)), id: crypto.randomUUID(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; rows.push(p); item.localStatus = { ...item.localStatus, status: "IMPORTED", productMasterId: p.id }; }
    emit("product:imported", { itemNos: selected.map(r => r.no) });
    const jobId = crypto.randomUUID(); jobs.set(jobId, { foundItemNos: selected.map(r => r.no), missingItemNos: itemNos.filter(no => !bcItems.some(r => r.no === no)), synced: selected.length, merged: 0, conflicted: 0, skipped: itemNos.length-selected.length, failed: 0 }); return delay({ jobId });
  },
  bcImportStatus: jobId => delay({ jobId, state: "completed", isFinished: true, result: { summary: jobs.get(jobId) } }),
};

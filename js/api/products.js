import { bundleRange } from "../lib/bundle-rules.js";
import { findPanelTypeByProductPrefix, panelItemPrefix } from "../lib/panel-types.js";
import { products as rows } from "../mock/products.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { bcItems } from "../mock/bc-items.js";
import { delay, fail, paginate } from "./_util.js";
import { checkBcItem, evaluateBcMapping } from "./bc-mapping.js";
import { isBcItemLinkedToProduct, mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { emit } from "../tour/events.js";
import { bcPull } from "./bc-pull.js";
const identities = ["panelType", "thicknessMm", "diameterMm", "hollowCount", "widthMm", "wireType", "wiredCode", "grooveCount", "wireTail"];
// ListProductMastersUseCase.execute orders these types first, then by descending code.
const panelTypeOrder = new Map(["XS", "X3", "X2", "X1", "UL"].map((type, index) => [type, index]));
const jobs = new Map();
const linkedVariant = (row, no) => row?.bcVariantNos?.includes(no);
function bcItemNumberSearch(input = "") {
  const query = input.trim().toUpperCase();
  const type = findPanelTypeByProductPrefix(query.slice(0, 2));
  const expanded = type ? ["standardPrefix", "customPrefix"].map(field => panelItemPrefix(type, field) + query.slice(2)) : [];
  const prefixes = [query, ...expanded];
  const startsWith = (row, prefix) => row.no.toUpperCase().startsWith(prefix);
  return {
    matches: row => prefixes.some(prefix => startsWith(row, prefix)),
    firstForEachPrefix: rows => expanded.map(prefix => rows.find(row => startsWith(row, prefix))).filter(Boolean),
  };
}
const linked = no => rows.find(row => isBcItemLinkedToProduct(row, no));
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

function pullItems({ incomplete, itemNos, omitItemNo } = {}) {
  // The staging extract is partial. Products absent from the sample keep their lifecycle status
  // unless a guided walkthrough explicitly simulates BC omitting one item (`omitItemNo`).
  if (incomplete) throw new Error("Business Central item pull did not complete. Product statuses were preserved.");
  const requested = itemNos ? bcItems.filter(item => itemNos.includes(item.no)) : bcItems;
  const items = omitItemNo ? requested.filter(item => item.no !== omitItemNo) : requested;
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
      const mapped = checkBcItem(item, existing);
      if (mapped.status === "SKIPPED") return { externalNo: item.no, status: "SKIPPED", skipFix: mapped.fix, message: mapped.reason };
      const { code, name, bcProductName, displaySpecification, minLengthMm, maxLengthMm, category, dryWeightPerM2, unitOfMeasure,
        unitWeightKg, ...dimensions } = mapBcItemToProduct({ ...item, ...mapped });
      const restored = existing.statusBeforeBcMissing;
      Object.assign(existing, { code, name, displaySpecification, minLengthMm, maxLengthMm, category, dryWeightPerM2, unitOfMeasure, unitWeightKg,
        ...Object.fromEntries(identities.map(key => [key, dimensions[key]])), updatedAt: new Date().toISOString() });
      if (bcProductName !== undefined) existing.bcProductName = bcProductName;
      if (restored) { existing.status = restored; delete existing.statusBeforeBcMissing; }
      return { externalNo: item.no, localEntityId: existing.id, status: "MERGED", message: restored ? `INACTIVE → ${restored}` : "BC product refreshed" };
    }
    const { product, merged } = importItem(preview);
    return { externalNo: item.no, localEntityId: product.id, status: merged ? "MERGED" : "SYNCED",
      message: merged ? "Linked to existing Product Master" : "Product imported as Draft" };
  });
  if (omitItemNo) {
    const missingItem = bcItems.find(item => item.no === omitItemNo);
    const product = (missingItem && stagedMaster(missingItem)) ?? linked(omitItemNo);
    if (product && !product.deletedAt && product.status !== "INACTIVE") {
      product.statusBeforeBcMissing = product.status;
      product.status = "INACTIVE";
      product.updatedAt = new Date().toISOString();
      details.push({
        externalNo: omitItemNo, localEntityId: product.id, status: "SYNCED",
        message: `${product.code}: ${product.statusBeforeBcMissing} → INACTIVE (missing from BC)`,
      });
    }
  }
  return details;
}
const pull = bcPull("ITEM", "BC_ITEM_PULL_SYNC", pullItems);
// Every product comes from Business Central (user decision 2026-12-07); E-Ordering changes its status and image (MD-12).
const editable = new Set(["status", "ImageUploadId", "ImageUpload"]);
function save(id, body) {
  const row = rows.find(r => r.id === id);
  if (!row) return fail("Product not found");
  if (Object.keys(body).some(key => !editable.has(key))) return fail("This product master is linked to Business Central. Only status and image can be updated.");
  Object.assign(row, body, { updatedAt: new Date().toISOString() });
  delete row.statusBeforeBcMissing;
  if (row.status === "PUBLISHED") {
    row.everPublished = true;
    emit("product:published", { itemNo: row.externalKey });
  }
  return delay(row);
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
  update: save,
  // Mock only: object URLs end with the page, so keep a small data URL that fits the browser's saved state.
  async upload({ name, url }) {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob()).catch(() => { throw new Error("The image file cannot be read. Choose another PNG or JPEG image."); });
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "white"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const id = crypto.randomUUID();
    return { id, objectKey: `product-master/image/${id}`, isPublic: true, originalName: name, url: canvas.toDataURL("image/jpeg", 0.8) };
  },
  dropdown: async (f = {}) => (await products.list({ ...f, page: 1, pageSize: f.pageSize ?? 100 })).data,
  bcSyncStatus: pull.status,
  bcSync: pull.enqueue,
  bcSearch(f = {}) {
    const numberSearch = bcItemNumberSearch(f.no);
    const description = f.description?.trim().toLowerCase();
    const dimensions = ["thickness", "hollow", "diameter", "width", "length", "wiredNonWired"];
    const matches = bcItems.filter(row => numberSearch.matches(row)
      && (!description || row.description?.toLowerCase().includes(description))
      && dimensions.every(key => !f[key] || String(row[key]) === String(f[key])));
    // Expose both standard and custom matches on the first page of an expanded search.
    const ordered = [...new Set([...numberSearch.firstForEachPrefix(matches), ...matches])];
    return delay({ items: ordered.slice(0, 50).map(withRules) });
  },
  bcImport({ itemNos }) {
    const selected = bcItems.filter(r => itemNos.includes(r.no) && withRules(r).localStatus.status === "NEW");
    const merged = selected.map(item => importItem(withRules(item))).filter(result => result.merged).length;
    emit("product:imported", { itemNos: selected.map(r => r.no) });
    const jobId = crypto.randomUUID(); jobs.set(jobId, { foundItemNos: selected.map(r => r.no), missingItemNos: itemNos.filter(no => !bcItems.some(r => r.no === no)), synced: selected.length - merged, merged, conflicted: 0, skipped: itemNos.length-selected.length, failed: 0 }); return delay({ jobId });
  },
  bcImportStatus: jobId => delay({ jobId, state: "completed", isFinished: true, result: { summary: jobs.get(jobId) } }),
};

// Mock backend for the scanner app. Reuses the web mock (plans, bundles, adjustments, products) so the same
// bundle codes and batches appear on web and mobile. Free-use mutations persist via js/mock/persist.js.
import { bundles as stockBundles, items as stockItems, inventoryMovements, mobileBatches } from "../js/mock/stock.js";
import { plannings, products, yards } from "../js/mock/production-plannings.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { adjustments as webAdjustments } from "../js/mock/adjustments.js";
import { users } from "../js/mock/users.js";
import { scheduleSave } from "../js/mock/persist.js";
import { emit } from "../js/tour/events.js";

const wait = (ms = 250) => new Promise(r => setTimeout(r, ms));
const today = () => new Date().toISOString();

const bundles = [];
const byCode = new Map();
const stockBundleById = new Map();
const batches = [];
const stockItem = b => stockItems.find(i => i.id === stockBundleById.get(b.id)?.Item?.id);
const BC = plan => plan.pos?.[0] ?? {};

export function rebuildMobileData() {
  bundles.length = 0;
  byCode.clear();
  stockBundleById.clear();
  batches.length = 0;
  for (const b of stockBundles) {
    stockBundleById.set(b.id, b);
    const row = {
      id: b.id, bundleCode: b.bundleCode, piecesCount: b.piecesCount, status: b.status,
      itemCode: b.Item?.itemCode ?? null, lengthMm: b.Item?.lengthMm ?? null,
      productName: b.ProductMaster?.name ?? null, spec: b.ProductMaster?.displaySpecification ?? null,
      // BC prod. line "10000": inventory-scanner src/dev/stockInFixtures.ts (bcProdOrderLineNo).
      batchId: b.Batch?.id ?? b.QrBatchId, batchCode: b.Batch?.batchCode ?? b.batchCode, bcPo: b.bcProdOrderNo ?? null, bcLine: b.bcProdOrderNo ? "10000" : null,
      planId: b.ProductionPlanning?.id, createdAt: b.createdAt ?? plannings.find(p => p.id === b.ProductionPlanning?.id)?.createdAt ?? today(),
    };
    bundles.push(row);
    byCode.set(row.bundleCode.toUpperCase(), row);
  }
  for (const p of plannings.filter(p => p.status === "PROCESSED")) {
    batches.push({
      id: p.id, batchCode: `BATCH-${p.code}`, planCode: p.code,
      itemCode: p.sources[0]?.itemCodeSnapshot ?? "-", productName: p.sources[0]?.productNameSnapshot ?? "-",
      lengthMm: p.sources[0]?.lengthMm ?? null, spec: p.sources[0] ? `${p.sources[0].thicknessMm} mm thickness / ${p.sources[0].widthMm} mm width / ${p.sources[0].lengthMm} mm length` : "-",
      createdBy: p.CreatedByAccount?.fullName ?? "-", createdAt: p.createdAt,
      bcPo: BC(p).bcProdOrderNo ?? null, bcLine: BC(p).bcProdOrderNo ? "10000" : null, bcStatus: BC(p).bcProductionOrderCreateStatus ?? null,
      bcDueDate: p.productionDueDate, bcResource: { code: p.lanes[0]?.laneCode ?? "-", name: p.yardName },
      pdfReady: true,
    });
  }
  for (const b of mobileBatches) batches.push({ ...b });
}
rebuildMobileData();

const BC_LABEL = { 1: "Pending", 2: "Syncing", 3: "Synced", 4: "Failed" };
const batchBundles = batch => bundles.filter(b => b.batchId === `batch-${batch.id}` || b.batchId === batch.id);
const progress = (list, done) => {
  const valid = list.filter(b => b.status !== "INVALID" && b.status !== "CANCELLED");
  if (!valid.length) return { count: "-", status: "NOT_APPLICABLE" };
  const n = valid.filter(done).length;
  return { count: `${n}/${valid.length}`, status: n === 0 ? "NOT_STARTED" : n === valid.length ? "FULL" : "PARTIAL" };
};
const stockedIn = b => ["IN_STOCK", "STOCK_OUT"].includes(b.status) || b.stockedIn;
const syncStock = (b, direction, user) => {
  const row = stockBundleById.get(b.id), item = stockItem(b);
  if (!row || !item) return;
  const qtyBefore = item.stockPcs;
  item.stockPcs += (direction === "IN" ? 1 : -1) * b.piecesCount;
  if (item.ProductMaster.category === "PANEL") item.totalAreaM2 = Number((item.stockPcs * item.lengthMm / 1000 * item.ProductMaster.widthMm / 1000).toFixed(4));
  row.status = b.status; row.hasBeenStockedIn = b.stockedIn;
  const now = today();
  inventoryMovements.unshift({ id: inventoryMovements.length + 1, movementCode: `MV-${Date.now()}-${b.id.slice(-4)}`, ItemId: item.id, movementType: direction, qty: b.piecesCount, qtyBefore, qtyAfter: item.stockPcs, refType: "PRODUCTION_PLANNING", refId: row.ProductionPlanning.id, refCode: row.ProductionPlanning.code, createdAt: now, CreatedByAccount: { id: 1, fullName: user?.fullName ?? "Admin Joe Green" } });
};
function batchView(batch) {
  const list = batchBundles(batch);
  return {
    ...batch, bundles: list, bundleCount: list.length, totalPcs: list.reduce((s, b) => s + b.piecesCount, 0),
    validCount: list.filter(b => b.status !== "INVALID").length, invalidCount: list.filter(b => b.status === "INVALID").length,
    stockIn: progress(list, stockedIn), stockOut: progress(list, b => b.status === "STOCK_OUT"),
    bcLabel: BC_LABEL[batch.bcStatus] ?? null,
  };
}

const adjustments = webAdjustments;

// Login: same mock users as the web app (internal staff only).
export const session = {
  get user() { try { return JSON.parse(localStorage.getItem("jg-mobile-user")); } catch { return null; } },
  async login(email, password) {
    await wait(500);
    const u = users.find(x => x.email === email && x.password === password && x.permissionType === "INTERNAL");
    if (!u) throw new Error("Please check your credentials.");
    return this.loginAs(u);
  },
  // Mock only: signed in from the web login's role switcher (api.auth.demoUser).
  loginAs(u) {
    const user = { fullName: u.fullName, email: u.email, role: u.roleName, permissions: u.permissions, status: "active", env: localStorage.getItem("jg-mobile-env") ?? "stg-sg" };
    localStorage.setItem("jg-mobile-user", JSON.stringify(user));
    return user;
  },
  logout() { localStorage.removeItem("jg-mobile-user"); Object.keys(localStorage).filter(k => k.startsWith("jg-mobile-draft")).forEach(k => localStorage.removeItem(k)); },
};

export const ACCEPT = { "stock-in": ["QR_GENERATED", "STOCK_OUT"], "stock-out": ["IN_STOCK"], adjustment: ["QR_GENERATED", "IN_STOCK"] };
export const findBundle = async code => { await wait(300); return byCode.get(String(code).trim().toUpperCase()) ?? null; };
// Mock only: demo chips under the camera stand in for a physical QR (one acceptable bundle, one in the wrong status).
export const demoCodes = flow => {
  const ok = bundles.find(b => ACCEPT[flow].includes(b.status) && b.itemCode);
  const wrong = bundles.find(b => !ACCEPT[flow].includes(b.status) && b.status !== "INVALID");
  return { ok, wrong, pick: exclude => bundles.find(b => ACCEPT[flow].includes(b.status) && b.itemCode && !exclude.has(b.bundleCode)) };
};

export async function submitStock(flow, codes) {
  await wait(900);
  const results = codes.map(code => {
    const b = byCode.get(code.toUpperCase());
    if (!b) return { bundleCode: code, status: "FAILED", reason: flow === "stock-in" ? "NOT_FOUND" : "BUNDLE_NOT_FOUND" };
    if (!ACCEPT[flow].includes(b.status)) return { bundleCode: code, status: "FAILED", reason: flow === "stock-in" ? "INVALID_STATUS" : "INVALID_BUNDLE_STATUS" };
    if (flow === "stock-in" && !b.bcPo) return { bundleCode: code, status: "FAILED", reason: "BC_MAPPING_INCOMPLETE" };
    b.status = flow === "stock-in" ? "IN_STOCK" : "STOCK_OUT";
    b.stockedIn = true;
    syncStock(b, flow === "stock-in" ? "IN" : "OUT", session.user);
    return { bundleCode: code, status: "SUCCESS" };
  });
  scheduleSave();
  if (results.some(r => r.status === "SUCCESS")) emit("stock:submitted", { flow, results });
  return results;
}

export async function listBatches({ search = "", stockIn = "" } = {}) {
  await wait();
  const q = search.trim().toLowerCase();
  return batches.map(batchView).filter(b => (!q || `${b.batchCode} ${b.itemCode} ${b.productName}`.toLowerCase().includes(q)) && (!stockIn || b.stockIn.status === stockIn))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const getBatch = async id => { await wait(); const b = batches.find(x => x.id === id); return b ? batchView(b) : null; };
export const planProducts = products.filter(p => p.category === "PANEL");
// BC resources = yard lanes from the web mock (a lane is a BC resource, `BcResourceId`).
export const resources = yards.flatMap(y => y.lanes.map(l => ({ code: `${y.code}-${l.laneCode}`, name: y.name })));
// Same rule as the scanner's src/constants/panelCode.ts (web port: item-code-logic.js).
export const previewItemCode = (product, lengthMm) => product && lengthMm ? generateItemCode(product.code, lengthMm) : null;
// Server list: inventory-scanner src/constants/environments.ts (Development hidden until the logo is tapped 5x).
export const environments = [
  { id: "stg-sg", name: "🇸🇬 Singapore (Staging)", type: "STAGING", active: true },
  { id: "stg-my", name: "🇲🇾 Malaysia (Staging)", type: "STAGING", active: true },
  { id: "stg-id", name: "🇮🇩 Indonesia (Staging)", type: "STAGING", active: true },
  { id: "prod-sg", name: "🇸🇬 Singapore", type: "PROD", active: false },
  { id: "prod-my", name: "🇲🇾 Malaysia", type: "PROD", active: false },
  { id: "prod-id", name: "🇮🇩 Indonesia", type: "PROD", active: false },
  { id: "dev", name: "💻 Development", type: "DEV", active: true, hidden: true },
];
export const APP_VERSION = "1.7.0"; // inventory-scanner package.json
export async function createBatch({ product, lengthMm, dueDate, resource, pcs }, user) {
  await wait(900);
  const n = batches.length + 1, id = `mobile-batch-${Date.now()}`, code = `BATCH-M${new Date().toISOString().slice(2, 10).replaceAll("-", "")}${String(n).padStart(2, "0")}`;
  const itemCode = previewItemCode(product, lengthMm), createdAt = today();
  const batch = { id, batchCode: code, planCode: code, itemCode, productName: product.name, lengthMm, spec: `${product.thicknessMm} mm thickness / ${product.widthMm} mm width / ${lengthMm} mm length`,
    createdBy: user?.fullName ?? "Operator", createdAt, bcPo: null, bcLine: null, bcStatus: 1, bcDueDate: dueDate, bcResource: resource, pdfReady: true };
  mobileBatches.push(batch);
  batches.push(batch);
  pcs.forEach((p, i) => {
    const bundleId = `${id}-${i}`, bundleCode = `${code}-B${String(i + 1).padStart(4, "0")}`;
    const b = { id: bundleId, bundleCode, piecesCount: p, status: "QR_GENERATED", itemCode, lengthMm,
      productName: product.name, spec: product.displaySpecification, batchId: id, batchCode: code, bcPo: null, bcLine: null, createdAt };
    bundles.push(b); byCode.set(bundleCode.toUpperCase(), b);
    const sb = { id: bundleId, bundleCode, QrBatchId: id, piecesCount: p, status: "QR_GENERATED", createdAt, Item: { id: product.id, itemCode, lengthMm }, ProductMaster: product, ProductionPlanning: null, Lane: null, bcProdOrderNo: null, Batch: { id, batchCode: code, ProjectId: null } };
    stockBundles.push(sb); stockBundleById.set(bundleId, sb);
  });
  scheduleSave();
  return id;
}

export async function listAdjustments({ newItem = "", sourceItem = "" } = {}) {
  await wait();
  const has = (list, q) => !q.trim() || list.some(v => v?.toLowerCase().includes(q.trim().toLowerCase()));
  return adjustments.map(a => ({
    ...a, sourceItemCodes: [...new Set(a.groups.map(g => g.sourceItem.itemCode))],
    newBatchCodes: [...new Set((a.generatedBundles ?? []).map(b => b.batchCode).filter(Boolean))],
    newItemCodes: [...new Set(a.groups.flatMap(g => g.resultConfigs.map(c => c.itemCode)))],
  })).filter(a => has(a.newItemCodes, newItem) && has(a.sourceItemCodes, sourceItem)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const getAdjustment = async id => { await wait(); return adjustments.find(a => a.id === id) ?? null; };
export async function createAdjustment(groups, user) {
  await wait(900);
  const n = adjustments.length + 1, id = `mobile-adj-${Date.now()}`, code = `RPK-${new Date().toISOString().slice(2, 7).replace("-", "")}-${String(n).padStart(4, "0")}`, createdAt = today();
  const generated = [];
  const out = groups.map((g, gi) => {
    g.sources.forEach(s => {
      const b = byCode.get(s.bundleCode.toUpperCase()); if (b) b.status = "INVALID";
      const sb = stockBundleById.get(s.id); if (sb) sb.status = "INVALID";
    });
    const configs = g.results.map((r, ri) => {
      const itemCode = generateItemCode(g.itemCode, r.lengthMm);
      const made = Array.from({ length: r.qty }, (_, k) => ({ id: `${id}-${gi}-${ri}-${k}`, bundleCode: `${code}-B${String(generated.length + k + 1).padStart(3, "0")}`, piecesCount: r.pcs, status: "QR_GENERATED", batchCode: code, createdAt }));
      generated.push(...made);
      const product = planProducts.find(p => p.name === g.productName) ?? { id: "product-1", name: g.productName, displaySpecification: g.spec };
      made.forEach(b => {
        const nb = { ...b, itemCode, lengthMm: r.lengthMm, productName: g.productName, spec: g.spec, batchId: id, bcPo: null, bcLine: null };
        bundles.push(nb); byCode.set(nb.bundleCode.toUpperCase(), nb);
        const sb = { id: b.id, bundleCode: b.bundleCode, QrBatchId: id, Batch: { id, batchCode: code }, batchCode: code, Item: { id: product.id, itemCode, lengthMm: r.lengthMm }, ProductMaster: product, ProductionPlanning: null, Lane: null, piecesCount: b.piecesCount, status: "QR_GENERATED", createdAt, File: null };
        stockBundles.push(sb); stockBundleById.set(sb.id, sb);
      });
      return { batchCode: code, itemCode, lengthMm: r.lengthMm, classification: r.lengthMm === g.lengthMm ? "REPACKING" : "RECUTTING", qty: r.qty, piecesCount: r.pcs, totalPieces: r.qty * r.pcs, totalLengthMm: r.qty * r.pcs * r.lengthMm, bundles: made };
    });
    const srcPcs = g.sources.reduce((s, b) => s + b.piecesCount, 0);
    return { id: `${id}-g${gi}`, groupNo: gi + 1, sourceItem: { itemCode: g.itemCode, lengthMm: g.lengthMm, name: g.productName, displaySpecification: g.spec },
      summary: { sourceBundleCount: g.sources.length, resultBundleCount: configs.reduce((s, c) => s + c.qty, 0), sourceTotalPieces: srcPcs, resultTotalPieces: configs.reduce((s, c) => s + c.totalPieces, 0) },
      sourceBundles: g.sources.map(s => ({ bundleCode: s.bundleCode, piecesCount: s.piecesCount, totalLengthMm: s.piecesCount * g.lengthMm })), resultConfigs: configs };
  });
  adjustments.unshift({ id, code, CreatedByAccount: { fullName: user?.fullName ?? "Operator" }, createdAt,
    summary: { sourceBundleCount: out.reduce((s, g) => s + g.summary.sourceBundleCount, 0), resultBundleCount: generated.length }, groups: out, generatedBundles: generated });
  scheduleSave();
  emit("adjustment:created", { id, code });
  return id;
}

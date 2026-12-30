// Mock backend for the scanner app. Reuses the web mock (plans, bundles, adjustments, products) so the same
// bundle codes and batches appear on web and mobile. Free-use mutations persist via js/mock/persist.js.
import { bundles as stockBundles, mobileBatches, items as stockItems, inventoryMovements } from "../js/mock/stock.js";
import { plannings, products } from "../js/mock/production-plannings.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { yards } from "../js/mock/yards.js";
import { adjustments as webAdjustments } from "../js/mock/adjustments.js";
import { users } from "../js/mock/users.js";
import { stock, needsPlanPrint } from "../js/api/stock.js";
import { adjustments as adjustmentApi } from "../js/api/adjustments.js";
import { scheduleSave, isJourneyMode } from "../js/mock/persist.js";
import { formatPackingInstruction } from "../js/lib/packing-instruction.js";
import { emit } from "../js/tour/events.js";

const wait = (ms = 250) => new Promise(r => setTimeout(r, ms));
const today = () => new Date().toISOString();

const bundles = [];
const byCode = new Map();
const stockBundleById = new Map();
const batches = [];
const BC = plan => plan.pos?.[0] ?? {};

export function rebuildMobileData() {
  bundles.length = 0;
  byCode.clear();
  stockBundleById.clear();
  batches.length = 0;
  const plans = new Map(plannings.map(plan => [plan.id, plan]));
  const productsById = new Map(products.map(product => [product.id, product]));
  const adjustmentByBundle = new Map(webAdjustments.flatMap(adjustment =>
    (adjustment.generatedBundles ?? []).map(bundle => [bundle.id, adjustment.id])));
  for (const b of stockBundles) {
    stockBundleById.set(b.id, b);
    const plan = plans.get(b.ProductionPlanning?.id);
    const poLine = plan?.poLines.find(line => line.id === b.ProductionPlanningPoLineId);
    const source = plan?.sources.find(row => row.id === poLine?.ProductionPlanningSourceId);
    const row = {
      id: b.id, needsPlanPrint: needsPlanPrint(b), qrPrintedAt: b.qrPrintedAt, bundleCode: b.bundleCode, piecesCount: b.piecesCount, status: b.status,
      itemCode: b.Item?.itemCode ?? null, lengthMm: b.Item?.lengthMm ?? null,
      productId: b.ProductMaster?.id ?? null, productName: b.ProductMaster?.name ?? null, spec: b.ProductMaster?.displaySpecification ?? null,
      packingInstruction: source ? formatPackingInstruction(source.packingInstruction) : null,
      // BC prod. line "10000": inventory-scanner src/dev/stockInFixtures.ts (bcProdOrderLineNo).
      batchId: b.Batch?.id ?? b.QrBatchId, batchCode: b.Batch?.batchCode ?? b.batchCode, bcPo: b.bcProdOrderNo ?? null, bcLine: b.bcProdOrderLineNo ?? null,
      planId: plan?.id, planCode: plan?.code, laneCode: b.Lane?.laneCode, customer: source?.Customer?.company, validationLocked: b.validationLocked,
      stockedIn: b.hasBeenStockedIn, adjustmentId: b.AdjustmentId ?? adjustmentByBundle.get(b.id),
      createdAt: b.createdAt ?? plan?.createdAt ?? today(),
    };
    bundles.push(row);
    byCode.set(row.bundleCode.toUpperCase(), row);
  }
  for (const p of plannings.filter(p => p.status === "PROCESSED")) {
    const sourcesByProduct = new Map(p.sources.map(source => [source.ProductMasterId ?? source.itemCodeSnapshot, source]));
    const productLabels = [...sourcesByProduct.values()].map(source => {
      const product = productsById.get(source.ProductMasterId);
      return { name: product?.name || source.productNameSnapshot,
        description: product?.displaySpecification || product?.description };
    }).filter(product => product.name || product.description);
    batches.push({
      id: p.id, batchCode: p.code, planCode: p.code, yardCode: p.yardCode, shift: p.shift ?? "DAY",
      itemCode: p.sources[0]?.itemCodeSnapshot ?? "-", productName: p.sources[0]?.productNameSnapshot ?? "-",
      productLabels,
      lengthMm: p.sources[0]?.lengthMm ?? null, spec: p.sources[0] ? `${p.sources[0].thicknessMm} mm thickness / ${p.sources[0].widthMm} mm width / ${p.sources[0].lengthMm} mm length` : "-",
      createdBy: p.CreatedByAccount?.fullName ?? "-", createdAt: p.createdAt,
      bcPo: BC(p).bcProdOrderNo ?? null, bcLine: BC(p).bcProdOrderLineNo ?? null, bcStatus: BC(p).bcProductionOrderCreateStatus ?? null,
      bcDueDate: p.productionDueDate, bcResource: { code: p.lanes[0]?.laneCode ?? "-", name: p.yardName },
      pdfReady: true,
    });
  }
  for (const b of mobileBatches) batches.push({ ...b });
}
rebuildMobileData();

const BC_LABEL = { 1: "Pending", 2: "Syncing", 3: "Synced", 4: "Failed" };
const batchBundles = batch => bundles.filter(b => b.batchId === `batch-${batch.id}` || b.batchId === batch.id || b.batchId === `${batch.id}-batch`);
const progress = (list, done) => {
  const valid = list.filter(b => b.status !== "INVALID" && b.status !== "CANCELLED");
  if (!valid.length) return { count: "-", status: "NOT_APPLICABLE" };
  const n = valid.filter(done).length;
  return { count: `${n}/${valid.length}`, status: n === 0 ? "NOT_STARTED" : n === valid.length ? "FULL" : "PARTIAL" };
};
const stockedIn = b => ["IN_STOCK", "STOCK_OUT"].includes(b.status) || b.stockedIn;
function batchView(batch) {
  const list = batchBundles(batch);
  const productLabels = batch.productLabels ?? (batch.productName && batch.productName !== "-"
    ? [{ name: batch.productName, description: batch.spec }] : []);
  return {
    ...batch, productLabels, bundles: list, bundleCount: list.length, totalPcs: list.reduce((s, b) => s + b.piecesCount, 0),
    laneCount: new Set(list.map(b => b.laneCode).filter(Boolean)).size,
    dueDate: batch.bcDueDate ?? null, yard: batch.yardCode ?? null,
    validCount: list.filter(b => b.status !== "INVALID").length, invalidCount: list.filter(b => b.status === "INVALID").length,
    stockIn: progress(list, stockedIn), stockOut: progress(list, b => b.status === "STOCK_OUT"),
    bcLabel: BC_LABEL[batch.bcStatus] ?? null,
  };
}

const adjustments = webAdjustments;

// Login: same mock users as the web app (internal staff only).
export const session = {
  get user() { try { return JSON.parse(localStorage.getItem("jg-mobile-user-staging")); } catch { return null; } },
  async login(email, password) {
    await wait(500);
    const u = users.find(x => x.email === email && x.password === password && x.permissionType === "INTERNAL");
    if (!u) throw new Error("Please check your credentials.");
    return this.loginAs(u);
  },
  // Mock only: signed in from the web login's role switcher (api.auth.demoUser).
  loginAs(u) {
    const user = { id: u.id, fullName: u.fullName, email: u.email, role: u.roleName, permissions: u.permissions, status: "active", env: localStorage.getItem("jg-mobile-env") ?? "stg-sg" };
    localStorage.setItem("jg-mobile-user-staging", JSON.stringify(user));
    return user;
  },
  logout() { localStorage.removeItem("jg-mobile-user-staging"); const storage = isJourneyMode() ? sessionStorage : localStorage; Object.keys(storage).filter(k => k.startsWith("jg-mobile-draft-staging")).forEach(k => storage.removeItem(k)); },
};

export const ACCEPT = { "stock-in": ["QR_GENERATED", "STOCK_OUT"], "stock-out": ["IN_STOCK"], adjustment: ["IN_STOCK"] };
export async function findBundle(code) {
  try {
    const row = await stock.lookupBundle(code, session.user);
    const mobileBundle = byCode.get(String(code).trim().toUpperCase());
    return mobileBundle?.id === row.id ? {
      ...mobileBundle, needsPlanPrint: row.needsPlanPrint, linkedToSo: row.linkedToSo, canChangeQuantity: row.canChangeQuantity, maxPackedPieces: row.maxPackedPieces, maxResultPieces: row.maxResultPieces, isExtraOnly: row.isExtraOnly,
      packingInstruction: row.packingInstruction,
    } : null;
  } catch { return null; }
}
// Mock only: demo chips under the camera stand in for a physical QR (one acceptable bundle, one in the wrong status).
export const demoCodes = flow => {
  const ok = bundles.find(b => ACCEPT[flow].includes(b.status) && (flow !== "stock-in" || !b.needsPlanPrint) && b.itemCode);
  const wrong = bundles.find(b => !ACCEPT[flow].includes(b.status) && b.status !== "INVALID");
  return { ok, wrong, pick: exclude => bundles.find(b => ACCEPT[flow].includes(b.status) && (flow !== "stock-in" || !b.needsPlanPrint) && b.itemCode && !exclude.has(b.bundleCode)) };
};

export async function submitStock(flow, codes, edits) {
  const direction = flow === "stock-in" ? "IN" : "OUT";
  const actor = session.user;
  if (!actor?.permissions?.includes(`inventory.stock_movement.stock_${direction.toLowerCase()}`)) throw new Error("Stock movement permission required.");
  const attempted = codes.map(bundleCode => ({ bundleCode, bundle: byCode.get(bundleCode.toUpperCase()) }));
  // S8: the BC-mapping rule now lives in stock.submitMovement. This mobile submit still prepares the scan here.
  const ids = attempted.filter(({ bundle }) => bundle).map(({ bundle }) => bundle.id);
  const result = ids.length ? await stock.submitMovement(direction, ids, actor, edits) : { results: [] };
  const byId = new Map(result.results.map(row => [row.bundleId, row]));
  const results = attempted.map(({ bundleCode, bundle }) => ({
    bundleCode, ...(byId.get(bundle?.id) ?? { status: "FAILED", reason: "NOT_FOUND" }),
  }));
  rebuildMobileData();
  if (results.some(r => r.status === "SUCCESS")) emit("stock:submitted", { flow, results });
  return results;
}

// Local calendar date (YYYY-MM-DD) of a movement, so the page filters agree with the chip labels.
const dayKey = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export async function listStockHistory(user = session.user, { from = "", to = "" } = {}) {
  await wait();
  if (!user?.id) return [];
  const itemById = new Map(stockItems.map(item => [item.id, item]));
  return inventoryMovements
    .filter(row => row.BundleId && !row.undoOf && ["IN", "OUT"].includes(row.movementType)
      && String(row.CreatedByAccount?.id) === String(user.id)
      && (!from || dayKey(row.createdAt) >= from) && (!to || dayKey(row.createdAt) <= to))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(row => {
      const item = itemById.get(row.ItemId);
      const bundle = stockBundleById.get(row.BundleId);
      return {
        id: row.id, type: row.movementType === "IN" ? "Stock In" : "Stock Out",
        panelDescription: item?.ProductMaster?.name ?? bundle?.ProductMaster?.name ?? item?.itemCode ?? row.refCode,
        lengthMm: item?.lengthMm ?? bundle?.Item?.lengthMm ?? null,
        qty: row.qty, createdAt: row.createdAt,
        bundleCode: bundle?.bundleCode ?? null,
      };
    });
}
export async function listBatches({ search = "", stockIn = "", dueDate = "", yard = "", shift = "" } = {}) {
  await wait();
  const q = search.trim().toLowerCase();
  return batches.map(batchView).filter(b => {
    const labels = b.productLabels.flatMap(product => [product.name, product.description]);
    return (!q || [b.batchCode, b.itemCode, b.productName, ...labels].join(" ").toLowerCase().includes(q))
      && (!stockIn || b.stockIn.status === stockIn)
      && (!dueDate || b.dueDate === dueDate) && (!yard || b.yard === yard) && (!shift || b.shift === shift);
  })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
// SYNC-01.5: filter options come from the plans themselves, never a fixed list.
export function planningFilterOptions() {
  const values = key => [...new Set(batches.map(b => b[key]).filter(Boolean))].sort();
  return { dates: values("bcDueDate"), yards: values("yardCode"), shifts: values("shift") };
}
export const getBatch = async id => { await wait(); const b = batches.find(x => x.id === id); return b ? batchView(b) : null; };
export const planProducts = products.filter(p => p.category === "PANEL");
// BC resources = yard lanes from the web mock (a lane is a BC resource, `BcResourceId`).
export const resources = yards.flatMap(y => y.lanes.filter(l => l.laneStatus === "CONFIGURED").map(l => ({ code: l.no, name: l.name ?? y.name })));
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
export const getAdjustment = id => adjustmentApi.get(id).catch(() => null);
export async function createAdjustment(groups, user) {
  const input = groups.map(group => ({
    ProductMasterId: stockBundleById.get(group.sources[0].id)?.ProductMaster.id,
    sourceLengthMm: group.lengthMm,
    sourceBundleIds: group.sources.map(source => source.id),
    reason: group.reason,
    results: group.results.map(row => ({
      lengthMm: row.lengthMm, bundles: [{ qty: row.qty, piecesCount: row.pcs }],
    })),
  }));
  const result = await adjustmentApi.create({ groups: input }, user);
  rebuildMobileData();
  scheduleSave();
  emit("adjustment:created", result);
  return result.id;
}

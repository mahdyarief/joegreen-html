import { plannings, products, uuid } from "./production-plannings.js";
export const items = Array.from({ length: 24 }, (_, i) => ({ id: uuid(3000 + i), ProductMasterId: products[i % 10].id, itemCode: i < 2 ? products[0].code.replace("PX", "PS").replace("XXXX", i ? "3300" : "3000") : `PS1006407600${String(3000 + i * 100).padStart(4, "0")}W30`, lengthMm: 3000 + i * 100, stockPcs: i < 6 ? i : 30 + i * 3, totalAreaM2: i > 20 ? null : (30 + i) * 1.92, createdAt: new Date().toISOString(), updatedAt: null, ProductMaster: { ...products[i % 10], category: i > 20 ? "ACCESSORY" : "PANEL" } }));
export const bundles = plannings.filter(p => p.status === "PROCESSED").flatMap(p => p.bundles.map(b => {
  const pol = p.poLines.find(l => l.id === b.ProductionPlanningPoLineId), source = p.sources.find(s => s.id === pol.ProductionPlanningSourceId), lane = p.lanes.find(l => l.id === pol.ProductionPlanningLaneId), item = items.find(i => i.itemCode === source.itemCodeSnapshot) ?? items[0];
  const po = p.pos.find(po => po.id === pol.ProductionPlanningPoId);
  Object.assign(b, { QrBatchId: `batch-${p.id}`, Item: { id: item.id, itemCode: source.itemCodeSnapshot, lengthMm: source.lengthMm }, ProductMaster: { ...products.find(i => i.id === source.ProductMasterId) }, ProductionPlanning: { id: p.id, code: p.code, status: p.status }, Lane: lane, bcProdOrderNo: po?.bcProdOrderNo, Batch: { id: `batch-${p.id}`, batchCode: `BATCH-${p.code}`, ProjectId: source.Project?.id, bcProdOrderNo: po?.bcProdOrderNo } });
  return b;
}));
for (let i = 0; i < 12; i++) bundles.push({ id: uuid(4000 + i), bundleCode: i === 0 ? "Batch-A003-B001" : i === 10 ? "BATCH-TIMEOUT-B001" : `BATCH-26020001-B${String(i + 1).padStart(4, "0")}`, QrBatchId: `BATCH-${i}`, piecesCount: 5, status: ["QR_GENERATED", "IN_STOCK", "QR_GENERATED", "IN_STOCK", "QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID", "QR_GENERATED", "QR_GENERATED", "QR_GENERATED", "STOCK_OUT"][i], Item: { id: items[i % 2].id, itemCode: items[i % 2].itemCode, lengthMm: i === 8 ? null : items[i % 2].lengthMm }, ProductMaster: products[0], ProductionPlanning: { id: plannings[0].id, code: plannings[0].code, status: "PROCESSED" }, Lane: plannings[0].lanes[0], bcProdOrderNo: "BC-PO-1", Batch: { id: `batch-${i}`, batchCode: i === 0 ? "Batch-A003" : `BATCH-${i}`, ProjectId: null } });
export const inventoryMovements = Array.from({ length: 18 }, (_, i) => ({ id: i + 1, movementCode: `MV-2611-${String(i + 1).padStart(5, "0")}`, ItemId: items[0].id, movementType: i % 2 ? "OUT" : "IN", qty: 5, qtyBefore: 30, qtyAfter: i % 2 ? 25 : 35, refType: "PRODUCTION_PLANNING", refId: plannings[0].id, refCode: plannings[0].code, createdAt: new Date(Date.now() - i * 86400000).toISOString(), CreatedByAccount: i === 4 ? null : { id: 1, fullName: "Admin Joe Green" } }));

// Balances and physical bundles describe the same initial state. In particular,
// every seeded IN_STOCK bundle can be stocked out without an artificial shortage.
for (const item of items) {
  const matching = bundles.filter(b => b.Item.id === item.id);
  if (matching.length) item.stockPcs = matching.filter(b => b.status === "IN_STOCK").reduce((sum, b) => sum + b.piecesCount, 0);
  else if (items.indexOf(item) < 8) item.stockPcs = items.indexOf(item) - 2;
  if (item.ProductMaster.category === "PANEL") item.totalAreaM2 = Number((item.stockPcs * item.lengthMm / 1000 * item.ProductMaster.widthMm / 1000).toFixed(4));
}

const seedStock = {
  bundles: bundles.map(({ id, status, hasBeenStockedIn }) => ({ id, status, hasBeenStockedIn })),
  items: items.map(({ id, stockPcs, totalAreaM2 }) => ({ id, stockPcs, totalAreaM2 })),
  inventoryMovements: [...inventoryMovements],
};
const STORE_KEY = "jg-stock-sync-v1";
export const resetStock = () => {
  if (typeof localStorage !== "undefined") localStorage.removeItem(STORE_KEY);
  for (const row of seedStock.bundles) {
    const bundle = bundles.find(b => b.id === row.id);
    if (bundle) Object.assign(bundle, row);
  }
  for (const row of seedStock.items) {
    const item = items.find(i => i.id === row.id);
    if (item) Object.assign(item, row);
  }
  inventoryMovements.splice(0, inventoryMovements.length, ...seedStock.inventoryMovements);
};
export const persistStock = () => {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORE_KEY, JSON.stringify({
    bundles: bundles.map(({ id, status, hasBeenStockedIn }) => ({ id, status, hasBeenStockedIn })),
    items: items.map(({ id, stockPcs, totalAreaM2 }) => ({ id, stockPcs, totalAreaM2 })),
    inventoryMovements,
  }));
};

if (typeof localStorage !== "undefined") {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && Array.isArray(saved.bundles) && Array.isArray(saved.items) && Array.isArray(saved.inventoryMovements)) {
      for (const row of saved.bundles) {
        const bundle = bundles.find(b => b.id === row.id);
        if (bundle) Object.assign(bundle, { status: row.status, hasBeenStockedIn: row.hasBeenStockedIn });
      }
      for (const row of saved.items) {
        const item = items.find(i => i.id === row.id);
        if (item) Object.assign(item, { stockPcs: row.stockPcs, totalAreaM2: row.totalAreaM2 });
      }
      inventoryMovements.splice(0, inventoryMovements.length, ...saved.inventoryMovements);
    }
  } catch {
    localStorage.removeItem(STORE_KEY);
  }
}
let historicalBalance = items[0].stockPcs;
for (const movement of inventoryMovements) {
  movement.qtyAfter = historicalBalance;
  movement.qtyBefore = historicalBalance - (movement.movementType === "IN" ? 1 : -1) * movement.qty;
  historicalBalance = movement.qtyBefore;
}

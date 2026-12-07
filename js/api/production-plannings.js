import { plannings, salesOrders, planningToday } from "../mock/production-plannings.js";
import { products } from "../mock/products.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { items, bundles as stockBundles } from "../mock/stock.js";
import { auth } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
import { html } from "../lib/dom.js";
import { bundleQrImageUrl } from "../lib/bundle-qr-sheet.js";
import { findPanelType, findPanelTypeByPrefix } from "../lib/panel-types.js";
import { calculateLineVolume, planningVolumeLine, summarizeConcreteVolume } from "../pages/inventories/production-planning-volume.js";
import { currentPlanDensity, inactiveProduct, planningProducts, planningYards } from "./planning-master-data.js";
import { isOpenSalesOrder } from "./released-sales-orders.js";
import { plannedBundlePieces } from "./stock-bundle-quantity.js";
import { bcPushRun, settleBcPushRun } from "./bc-pull.js";
import { scheduleSave } from "../mock/persist.js";
const stockProduct = id => products.find(p => p.id === id);
const productCodeOf = source => source.productCodeSnapshot ?? stockProduct(source.ProductMasterId)?.code;
const activeOrderLines = order => order.lines.filter(line => !inactiveProduct(line.ProductMasterId));
const contains = (v, s) => String(v ?? "").toLowerCase().includes((s ?? "").toLowerCase());
export { planningToday };

export function laneUsageForSlot(yard, dueDate, shift, { yardOnly = false } = {}) {
  const lanes = new Map(yard.lanes.map(lane => [lane.BcResourceId, {
    ...lane, plannedMm: 0, otherUsedMm: 0, plans: [],
  }]));
  const active = dueDate >= planningToday();
  for (const plan of plannings) {
    if (plan.status !== "PROCESSED" || plan.productionDueDate !== dueDate || (plan.shift ?? "DAY") !== shift) continue;
    if (yardOnly && plan.YardConfigurationId !== yard.id) continue;
    const savedLanes = new Map(plan.lanes.map(lane => [lane.id, lane.BcResourceId ?? lane.id]));
    const sources = new Map(plan.sources.map(source => [source.id, source]));
    const lines = new Map(plan.poLines.map(line => [line.id, line]));
    const usedLanes = new Map();
    for (const bundle of plan.bundles) {
      const line = lines.get(bundle.ProductionPlanningPoLineId);
      if (!line) continue;
      const lane = lanes.get(savedLanes.get(line.ProductionPlanningLaneId));
      const source = sources.get(line.ProductionPlanningSourceId);
      if (!lane || !Number.isFinite(source?.lengthMm)) continue;
      const usedMm = plannedBundlePieces(bundle) * source.lengthMm;
      lane.plannedMm += usedMm;
      if (active && ["QR_GENERATED", "PENDING_QR"].includes(bundle.status) && !bundle.validationLocked) lane.otherUsedMm += usedMm;
      const allocation = usedLanes.get(lane) ?? { plannedMm: 0, orders: new Map() };
      allocation.plannedMm += usedMm;
      if (yardOnly) {
        lane.thicknessMm ??= source.thicknessMm;
        lane.diameterMm ??= source.diameterMm;
        const fromOrder = source.sourceType === "SO";
        const key = fromOrder ? source.OrderId ?? source.orderCode : source.sourceType;
        const order = allocation.orders.get(key) ?? {
          type: source.sourceType,
          ...(fromOrder ? {
            code: source.orderCode, customerPO: source.customerPoNumber,
            project: source.Project?.name, customer: source.Customer?.company ?? source.Project?.Customer?.company,
          } : {}),
          plannedMm: 0, pieces: 0, bundles: 0, products: [],
        };
        const product = source.productNameSnapshot ?? source.itemCodeSnapshot;
        if (product && !order.products.includes(product)) order.products.push(product);
        order.plannedMm += usedMm;
        order.pieces += bundle.piecesCount;
        order.bundles++;
        allocation.orders.set(key, order);
      }
      usedLanes.set(lane, allocation);
    }
    usedLanes.forEach(({ plannedMm, orders }, lane) => lane.plans.push({
      id: plan.id, code: plan.code, plannedMm, orders: [...orders.values()],
    }));
  }
  return [...lanes.values()];
}

function lanesForSlot(yard, dueDate, shift) {
  return laneUsageForSlot(yard, dueDate, shift).map(({ plannedMm, plans, ...option }) => ({
    ...option, ready: option.ready && !plans.length,
    ...(plans.length ? { status: "NOT_READY", occupied: true } : {}),
  }));
}

function verifySlotCapacity(yard, dueDate, shift, laneRows, sources) {
  const options = new Map((yard ? lanesForSlot(yard, dueDate, shift) : []).map(lane => [lane.BcResourceId, lane]));
  const sourceById = new Map(sources.map(source => [source.id, source]));
  const used = new Map();
  for (const row of laneRows) {
    const lane = options.get(row.BcResourceId ?? row.id);
    if (lane?.occupied) throw Object.assign(new Error(`Lane ${lane.laneCode} is already used in this shift. Recalculate Auto Lane.`), { code: "LANE_CAPACITY_CHANGED" });
    if (!lane?.ready) throw new Error("A selected lane is unavailable.");
    if (used.has(lane.BcResourceId)) throw new Error("A lane can only be allocated once per plan.");
    used.set(lane.BcResourceId, 0);
    const products = new Set();
    for (const bundle of row.bundles ?? []) {
      const source = sourceById.get(bundle.line.id);
      if (source?.ProductMasterId == null) throw new Error("A panel is missing its Product ID.");
      products.add(source.ProductMasterId);
      if (products.size > 1) throw new Error("A lane can only contain one Product ID.");
      const total = used.get(lane.BcResourceId) + source.lengthMm * bundle.pcsPerBundle;
      if (total > Math.max(0, lane.capacityMm - lane.otherUsedMm)) {
        throw Object.assign(new Error(`Lane ${lane.laneCode} no longer has enough capacity for this shift. Recalculate Auto Lane.`), { code: "LANE_CAPACITY_CHANGED" });
      }
      used.set(lane.BcResourceId, total);
    }
  }
}

export function planningRecord(p) { return { ...p, shift: p.shift ?? "DAY", stockInBundles: p.bundles.filter(b => ["IN_STOCK", "STOCK_OUT"].includes(b.status)).length }; }

function plannedProducts(plan) {
  const sources = new Map(plan.sources.map(source => [source.id, source]));
  const quantities = plan.status === "DRAFT"
    ? plan.sources.map(source => [source, source.plannedQty])
    : plan.poLines.map(line => [sources.get(line.ProductionPlanningSourceId), line.allocatedQty]);
  const products = new Map();
  for (const [source, pcs] of quantities) {
    if (!source || !pcs) continue;
    const { ProductMasterId, productNameSnapshot: name, itemCodeSnapshot: itemCode, lengthMm } = source;
    const key = JSON.stringify([ProductMasterId, itemCode, lengthMm]);
    const row = products.get(key) ?? { name, itemCode, lengthMm, pcs: 0 };
    row.pcs += pcs;
    products.set(key, row);
  }
  return [...products.values()].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "") || b.lengthMm - a.lengthMm);
}

function save(input, existing) {
  const status = input.status ?? "DRAFT", sources = (input.sources ?? []).map(currentPlanDensity), laneRows = input.lanes ?? [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.productionDueDate) || sources.length === 0 || sources.length > 100) throw new Error("Review the due date and selected sources.");
  if (sources.some(s => !Number.isInteger(s.plannedQty) || s.plannedQty < 1)) throw new Error("Enter a positive whole quantity.");
  const shift = input.shift ?? existing?.shift ?? "DAY";
  if (!["DAY", "NIGHT"].includes(shift)) throw new Error("Select Day or Night shift.");
  if (status === "PROCESSED" && sources.some(s => inactiveProduct(s.ProductMasterId))) throw new Error("A source product is inactive.");
  const volume = summarizeConcreteVolume(sources.map(planningVolumeLine), true);
  if (status === "PROCESSED" && (!laneRows.length || input.unallocated > 0 || volume.totalM3 == null)) throw new Error("Planning results are not ready");
  const sourceQuantities = new Map();
  for (const source of sources.filter(row => row.sourceType === "SO")) {
    const order = salesOrders.find(row => row.id === source.OrderId);
    const line = order?.lines.find(row => row.id === source.OrderItemId);
    const total = (sourceQuantities.get(source.OrderItemId) ?? 0) + source.plannedQty;
    if (!isOpenSalesOrder(order) || !line || line.ProductMasterId !== source.ProductMasterId || total > line.qtyRemainingToPlan) {
      throw new Error("Sales Order quantities are unavailable or inconsistent. Refresh the lines.");
    }
    sourceQuantities.set(source.OrderItemId, total);
  }
  const id = existing?.id ?? crypto.randomUUID(), yard = planningYards().find(y => y.id === input.YardConfigurationId);
  if (status === "PROCESSED") verifySlotCapacity(yard, input.productionDueDate, shift, laneRows, sources);
  const detail = { id, code: existing?.code ?? `PP-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${String(plannings.length + 1).padStart(3, "0")}`, version: (existing?.version ?? 0) + 1, status, shift, productionDueDate: input.productionDueDate, YardConfigurationId: yard?.id ?? null, yardCode: yard?.code ?? "-", yardName: yard?.name ?? "-", sources: structuredClone(sources), lanes: structuredClone(laneRows), pos: [], poLines: [], bundles: [], createdAt: existing?.createdAt ?? new Date().toISOString(), CreatedByAccount: { id: auth.user?.id ?? 1, fullName: auth.user?.fullName ?? "Admin Joe Green" }, permissions: { canEdit: status === "DRAFT", canDelete: status === "DRAFT" }, requiresReset: false };
  detail.sourceCategory = sources.every(s => s.sourceType === "SO") ? "SALES_ORDER_ONLY" : sources.every(s => s.sourceType !== "SO") ? "WITHOUT_SALES_ORDER" : "SALES_ORDER_CUSTOM";
  detail.salesOrderCount = new Set(sources.filter(s => s.sourceType === "SO").map(s => s.OrderId)).size; detail.laneCount = laneRows.length;
  detail.totalPcs = sources.reduce((n, s) => n + s.plannedQty, 0); detail.totalPanelLengthMm = sources.reduce((n, s) => n + s.lengthMm * s.plannedQty, 0);
  detail.concreteVolumeM3 = volume.availableM3;
  detail.volumeState = volume.unavailableLines ? "PARTIAL" : "COMPLETE";
  detail.sources.forEach((source, index) => {
    source.productCodeSnapshot = productCodeOf(source);
    source.concreteVolumeM3 = volume.rows[index].volumeM3 == null ? null : String(volume.rows[index].volumeM3);
    source.isDensityEstimated = volume.rows[index].isDensityEstimated ?? false;
    source.densityUsedKgPerM3 = source.concreteDensityKgPerM3 ?? source.fallbackDensityKgPerM3 ?? null;
  });
  let extraPo;
  const createPo = (lane, poType) => {
    const po = { id: crypto.randomUUID(), ProductionPlanningLaneId: poType === "EXTRA" ? null : lane.id, poType, bcProdOrderNo: status === "PROCESSED" ? `BC-${detail.code}-${poType === "EXTRA" ? "EXTRA" : lane.laneCode}` : null, bcProductionOrderCreateStatus: status === "PROCESSED" ? 1 : null };
    detail.pos.push(po); return po;
  };
  for (const lane of detail.lanes) {
    let regularPo;
    const grouped = new Map();
    for (const b of lane.bundles ?? []) { const sourceId = b.line.id; if (!grouped.has(sourceId)) grouped.set(sourceId, []); grouped.get(sourceId).push(b); }
    for (const [sourceId, allocated] of grouped) {
      const source = detail.sources.find(s => s.id === sourceId); if (!source) throw new Error("Scanned bundle data is incomplete");
      const po = source.sourceType === "EXTRA" ? (extraPo ??= createPo(lane, "EXTRA")) : (regularPo ??= createPo(lane, "REGULAR"));
      const pol = { id: crypto.randomUUID(), ProductionPlanningPoId: po.id, ProductionPlanningSourceId: source.id, ProductionPlanningLaneId: lane.id, allocatedQty: allocated.reduce((n,b) => n + b.pcsPerBundle, 0), bundleCount: allocated.length }; detail.poLines.push(pol);
      allocated.forEach(b => { const row = { id: crypto.randomUUID(), ProductionPlanningPoLineId: pol.id, bundleCode: `${detail.code}-B${detail.bundles.length + 1}`, piecesCount: b.pcsPerBundle, status: "QR_GENERATED", File: null };
        if (status === "PROCESSED") { let item = items.find(i => i.itemCode === source.itemCodeSnapshot); if (!item) { const product = stockProduct(source.ProductMasterId); item = { id: crypto.randomUUID(), ProductMasterId: product.id, itemCode: source.itemCodeSnapshot, lengthMm: source.lengthMm, stockPcs: 0, totalAreaM2: 0, ProductMaster: product }; items.push(item); } Object.assign(row, { Item: { id: item.id, itemCode: item.itemCode, lengthMm: source.lengthMm }, ProductMaster: stockProduct(source.ProductMasterId), ProductionPlanning: { id, code: detail.code, status }, Lane: lane, bcProdOrderNo: po.bcProdOrderNo, Batch: { id: `${id}-batch`, batchCode: `${detail.code}-BATCH`, ProjectId: source.Project?.id ?? null } }); stockBundles.push(row); }
        detail.bundles.push(row);
      });
    }
  }
  if (status === "PROCESSED") detail.pos.forEach(po => createBcProductionOrder(detail, po));
  detail.totalBundles = detail.bundles.length; detail.qrStatus = status === "PROCESSED" ? "GENERATED" : "NOT_GENERATED"; detail.exportStatus = detail.lanes.map(l => ({ id: l.id, laneCode: l.laneCode, exportStatus: status === "PROCESSED" ? "READY" : "PENDING", ExportUploadId: null }));
  if (status === "PROCESSED") for (const s of sources.filter(s => s.sourceType === "SO")) { const line = salesOrders.flatMap(o => o.lines).find(l => l.id === s.OrderItemId); line.qtyRemainingToPlan -= s.plannedQty; line.qtyProductionPlanned += s.plannedQty; }
  if (existing) Object.assign(existing, detail); else plannings.unshift(detail);
  return delay({ id, code: detail.code, status, version: detail.version });
}
export const hasGeneratedQr = bundle => Boolean(bundle.bundleCode) && bundle.qrGenerated !== false && bundle.status !== "PENDING_QR";

function bundleQrPreview(bundle) {
  if (!bundle.qrGenerated || bundle.status === "INVALID") return null;
  if (bundle.File?.url) return bundle.File.url;
  // Mock only: the preview renders the saved bundle code while the file upload is simulated.
  try { return bundleQrImageUrl(bundle.bundleCode); }
  catch { return null; }
}
// Processed plans of one yard + production date + shift: the slot both printouts (cutting / packing) cover.
const slotPlans = (plans, yardId, dueDate, shift) => plans.filter(plan => plan.status === "PROCESSED" && plan.YardConfigurationId === yardId && plan.productionDueDate === dueDate && (plan.shift ?? "DAY") === shift);

// Cutting List (PRD-08): one row per lane x product x length for one yard + date + shift, longest length first.
export function buildCuttingList(plans, yardId, dueDate, shift) {
  const rows = new Map();
  for (const plan of slotPlans(plans, yardId, dueDate, shift)) {
    const lanes = new Map(plan.lanes.map(lane => [lane.id, lane]));
    const sources = new Map(plan.sources.map(source => [source.id, source]));
    for (const line of plan.poLines) {
      const lane = lanes.get(line.ProductionPlanningLaneId), source = sources.get(line.ProductionPlanningSourceId);
      if (!lane || !source) continue;
      const panelType = source.panelType ?? findPanelTypeByPrefix(source.itemCodeSnapshot?.slice(0, 2))?.code ?? null;
      const key = JSON.stringify([lane.laneCode, source.ProductMasterId, source.itemCodeSnapshot, source.lengthMm, panelType]);
      const row = rows.get(key) ?? {
        laneCode: lane.laneCode, ProductMasterId: source.ProductMasterId, productCode: productCodeOf(source),
        itemCode: source.itemCodeSnapshot, productName: source.productNameSnapshot, lengthMm: source.lengthMm, panelType,
        pcs: 0, bundles: 0, volumeM3: 0, volumeMissing: false, customers: new Set(), plans: new Set(),
        packingNotes: new Map(), standardPackingPcs: 0,
      };
      const volume = calculateLineVolume(planningVolumeLine({ ...source, quantity: line.allocatedQty })).volumeM3;
      row.pcs += line.allocatedQty;
      row.bundles += line.bundleCount;
      if (volume == null) row.volumeMissing = true; else row.volumeM3 += volume;
      if (source.Customer?.company) row.customers.add(source.Customer.company);
      row.plans.add(plan.code);
      const instruction = source.packingInstruction?.trim();
      if (instruction) {
        const customer = source.sourceType === "SO" ? source.Customer?.company : "Stock";
        const noteKey = JSON.stringify([customer, instruction]);
        const note = row.packingNotes.get(noteKey) ?? { customer, instruction, pcs: 0 };
        note.pcs += line.allocatedQty;
        row.packingNotes.set(noteKey, note);
      } else {
        row.standardPackingPcs += line.allocatedQty;
      }
      rows.set(key, row);
    }
  }
  const list = [...rows.values()].map(row => ({
    ...row, customers: [...row.customers], plans: [...row.plans], packingNotes: [...row.packingNotes.values()],
  }))
    .sort((a, b) => a.laneCode.localeCompare(b.laneCode) || b.lengthMm - a.lengthMm);
  const volumes = new Map();
  for (const row of list) {
    const total = volumes.get(row.panelType) ?? { label: findPanelType(row.panelType)?.label ?? row.panelType, volumeM3: 0, volumeMissing: false };
    total.volumeM3 += row.volumeM3;
    total.volumeMissing ||= row.volumeMissing;
    volumes.set(row.panelType, total);
  }
  const volumeByPanelType = [...volumes.values()].sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const totalM3 = list.some(row => row.volumeMissing) ? null : list.reduce((sum, row) => sum + row.volumeM3, 0);
  return {
    rows: list, totalM3, volumeByPanelType,
    totalPcs: list.reduce((sum, row) => sum + row.pcs, 0), totalBundles: list.reduce((sum, row) => sum + row.bundles, 0),
  };
}

// Packing List (PRD-08, notes "Cutting List → Packing List"): per lane x customer x product, the bundles / QR issued
// and how they are packed (pieces per bundle). qrBundles feed the QR label sheet.
export function buildPackingList(plans, yardId, dueDate, shift) {
  const rows = new Map(), qrBundles = [];
  for (const plan of slotPlans(plans, yardId, dueDate, shift)) {
    const lanes = new Map(plan.lanes.map(lane => [lane.id, lane]));
    const lines = new Map(plan.poLines.map(line => [line.id, line]));
    const sources = new Map(plan.sources.map(source => [source.id, source]));
    for (const bundle of plan.bundles) {
      const line = lines.get(bundle.ProductionPlanningPoLineId), lane = lanes.get(line?.ProductionPlanningLaneId), source = sources.get(line?.ProductionPlanningSourceId);
      if (!lane || !source) continue;
      const fromOrder = source.sourceType === "SO", customer = fromOrder ? source.Customer?.company ?? "—" : "Stock";
      const instruction = source.packingInstruction?.trim() ?? "";
      const key = JSON.stringify([lane.laneCode, customer, source.ProductMasterId, source.itemCodeSnapshot, source.lengthMm, instruction]);
      const row = rows.get(key) ?? {
        laneCode: lane.laneCode, customer, orderCodes: new Set(), productCode: productCodeOf(source), itemCode: source.itemCodeSnapshot,
        productName: source.productNameSnapshot, lengthMm: source.lengthMm, bundles: 0, pcs: 0, qrReady: 0,
        sizes: new Map(), bundleDetails: [], instruction,
      };
      const plannedPieces = plannedBundlePieces(bundle);
      const generated = hasGeneratedQr(bundle);
      row.bundles += 1; row.pcs += plannedPieces;
      row.sizes.set(plannedPieces, (row.sizes.get(plannedPieces) ?? 0) + 1);
      if (fromOrder && source.orderCode) row.orderCodes.add(source.orderCode);
      row.bundleDetails.push({
        bundleCode: generated ? bundle.bundleCode : null, plannedPieces, status: bundle.status,
        orderCode: fromOrder ? source.orderCode : null,
      });
      if (generated && bundle.status !== "INVALID") {
        row.qrReady += 1;
        qrBundles.push({ id: bundle.id, planId: plan.id, bundleCode: bundle.bundleCode, laneCode: lane.laneCode, itemCode: source.itemCodeSnapshot, piecesCount: bundle.piecesCount, customer });
      }
      rows.set(key, row);
    }
  }
  const list = [...rows.values()].map(({ sizes, ...row }) => ({
    ...row, orderCodes: [...row.orderCodes],
    bundleSizes: [...sizes].sort(([a], [b]) => b - a).map(([pieces, count]) => ({ pieces, count })),
  }))
    .sort((a, b) => a.laneCode.localeCompare(b.laneCode) || a.customer.localeCompare(b.customer) || b.lengthMm - a.lengthMm);
  qrBundles.sort((a, b) => a.laneCode.localeCompare(b.laneCode) || a.bundleCode.localeCompare(b.bundleCode));
  return { rows: list, totalBundles: list.reduce((sum, row) => sum + row.bundles, 0), totalQrReady: qrBundles.length, qrBundles };
}

export const productionPlannings = {
  latestProcessedSlot() {
    const latest = [...plannings].filter(plan => plan.status === "PROCESSED")
      .sort((a, b) => b.productionDueDate.localeCompare(a.productionDueDate))[0];
    return latest && { date: latest.productionDueDate, yardId: latest.YardConfigurationId, shift: latest.shift };
  },
  cuttingList({ date, yardId, shift }) {
    const yard = planningYards({ historical: true }).find(yard => yard.id === yardId);
    if (!yard) return fail("Select a valid yard.");
    const cutting = buildCuttingList(plannings, yardId, date, shift);
    const { shiftVolumeLimitM3 } = concreteDensity;
    return delay({ yard, ...cutting, shiftVolumeLimitM3, overShiftVolumeLimit: cutting.totalM3 != null && cutting.totalM3 > shiftVolumeLimitM3 });
  },
  packingList({ date, yardId, shift }) {
    const yard = planningYards({ historical: true }).find(yard => yard.id === yardId);
    if (!yard) return fail("Select a valid yard.");
    return delay({ yard, ...buildPackingList(plannings, yardId, date, shift) });
  },
  list({ search, itemCode, yardConfigurationId, sourceCategory, status, ...paging } = {}) {
    const matches = plannings.filter(plan =>
      (!search || contains(plan.code, search) || plan.sources.some(source => contains(source.orderCode, search)))
      && (!itemCode || plan.sources.some(source => contains(source.itemCodeSnapshot, itemCode)))
      && (!yardConfigurationId || plan.YardConfigurationId === yardConfigurationId)
      && (!sourceCategory || plan.sourceCategory === sourceCategory)
      && (!status || plan.status === status));
    const { data, meta } = paginate(matches, paging);
    return delay({ data: data.map(plan => ({ ...planningRecord(plan), plannedProducts: plannedProducts(plan) })), meta });
  },
  get(id) {
    const plan = plannings.find(row => row.id === id);
    if (!plan) return fail("Production planning not found.");
    return delay({ ...planningRecord(plan), sources: plan.sources.map(source => ({ ...source, productCodeSnapshot: productCodeOf(source) })) });
  },
  bundles(id, { search, sourceType, status, ...paging } = {}) {
    const plan = plannings.find(row => row.id === id);
    if (!plan) return fail("Production planning not found.");
    const rows = plan.bundles.map(bundle => {
      const line = plan.poLines.find(row => row.id === bundle.ProductionPlanningPoLineId);
      const source = plan.sources.find(row => row.id === line?.ProductionPlanningSourceId);
      const lane = plan.lanes.find(row => row.id === line?.ProductionPlanningLaneId);
      const order = plan.pos.find(row => row.id === line?.ProductionPlanningPoId);
      return { ...bundle, sourceType: source?.sourceType, orderCode: source?.orderCode, itemCode: source?.itemCodeSnapshot,
        laneCode: lane?.laneCode, yardCode: plan.yardCode, bcProdOrderNo: order?.bcProdOrderNo };
    }).filter(bundle => (!sourceType || bundle.sourceType === sourceType) && (!status || bundle.status === status)
      && (!search || [bundle.bundleCode, bundle.itemCode, bundle.orderCode, bundle.bcProdOrderNo].some(value => contains(value, search))));
    const result = paginate(rows, paging);
    result.data = result.data.map(bundle => {
      const row = { ...bundle, qrGenerated: plan.status === "PROCESSED" && hasGeneratedQr(bundle) };
      return { ...row, qrPreviewUrl: bundleQrPreview(row) };
    });
    return delay(result);
  },
  exportStatus: id => { const p = plannings.find(p => p.id === id); return p ? delay({ lanes: p.exportStatus }) : fail("Production planning not found."); },
  editData(id) { const p = plannings.find(p => p.id === id); if (!p) return fail("Production planning not found."); if (p.status !== "DRAFT") return fail("Production planning is already processed."); return delay({ draft: p, current: { salesOrders, products: planningProducts(), yards: planningYards() }, validation: { requiresReset: p.requiresReset, issues: p.requiresReset ? [{ message: "Saved lane availability has changed." }, { message: "Recalculate bundles before processing." }] : [] } }); },
  salesOrderCandidates({ productionDueDate, selectionMode, search, ...paging } = {}) { const rows = salesOrders.filter(isOpenSalesOrder).map(order => ({ ...order, lines: activeOrderLines(order) })).filter(o => o.lines.some(l => l.qtyRemainingToPlan > 0) && (selectionMode === "URGENT" ? o.deliveryStartDate > productionDueDate : o.deliveryStartDate <= productionDueDate) && (!search || contains(o.orderCode, search) || contains(o.customerPoNumber, search))); return delay(paginate(rows, paging)); },
  salesOrderLines: id => { const o = salesOrders.find(o => String(o.id) === String(id)); return isOpenSalesOrder(o) ? delay(activeOrderLines(o).map(currentPlanDensity)) : fail("Unable to load open order lines"); },
  products: ({ search, thicknessMm, diameterMm, availableLengthMm, pageSize } = {}) => delay(planningProducts().filter(p => contains(`${p.code} ${p.name}`, search) && (!thicknessMm || p.thicknessMm === thicknessMm) && (!diameterMm || p.diameterMm === diameterMm) && (!availableLengthMm || p.minLengthMm <= availableLengthMm)).slice(0, pageSize)),
  yards: ({ search } = {}) => delay(planningYards().filter(y => contains(`${y.code} ${y.name}`, search))),
  historicalYards: ({ search } = {}) => delay(planningYards({ historical: true }).filter(y => contains(y.code, search))),
  yardLanes: (id, { productionDueDate = planningToday(), shift = "DAY" } = {}) => { const y = planningYards().find(y => y.id === id); return y ? delay({ YardConfigurationId: y.id, code: y.code, name: y.name, lanes: lanesForSlot(y, productionDueDate, shift) }) : fail("Unable to load Yard or lane options."); },
  create: input => save(input),
  update(id, input) { const p = plannings.find(p => p.id === id); if (!p || p.status !== "DRAFT") return fail("Production planning is already processed."); if (input.version !== p.version) return fail("Draft data has changed. Reload the Draft."); return save(input, p); },
  remove(id, version) { const index = plannings.findIndex(p => p.id === id); const p = plannings[index]; if (!p || p.status !== "DRAFT" || !p.permissions.canDelete || p.version !== version) return fail("Deletion could not be confirmed. Refresh the list before trying again."); plannings.splice(index, 1); return delay({ ok: true }); },
  laneHtml(id, laneId) { const p = plannings.find(p => p.id === id), lane = p?.lanes.find(l => l.id === laneId); if (!p || !lane || !p.exportStatus.some(l => l.id === laneId && l.exportStatus === "READY")) throw new Error("Lane PDF is not ready"); return html`<!doctype html><html><head><title>${p.code} ${lane.laneCode}</title></head><body><h1>${p.code} / ${lane.laneCode}</h1>${p.bundles.filter(b => p.poLines.find(l => l.id === b.ProductionPlanningPoLineId)?.ProductionPlanningLaneId === laneId).map(b => html`<article><h2>${b.bundleCode}</h2><p>${b.piecesCount} PCS</p></article>`)}</body></html>`.toString(); },
  printLanePdf(id, laneId) { const frame = document.createElement("iframe"); frame.hidden = true; frame.srcdoc = productionPlannings.laneHtml(id, laneId); frame.onload = () => { frame.contentWindow.print(); setTimeout(() => frame.remove(), 1000); }; document.body.append(frame); },
  downloadLanePdf(id, laneId) { const blob = new Blob([productionPlannings.laneHtml(id, laneId)], { type: "text/html" }), url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `${id}-${laneId}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); },
};
// Shortcut: mock lane PDF is printable HTML; replace with backend blob/URL when wired.

// Mock only: a processed web plan creates one BC Production Order per lane plus EXTRA (SYNC-10) and logs it as the
// QR-batch path does (QrBatchBcProductionOrderCreateOutboxHelper: PUSH PRODUCTION_ORDER, create status 1 → 3).
// sourceType PRODUCTION_PLANNING is not in the backend's BC_INTEGRATION_RUN.SOURCE_TYPE yet: SYNC-10 adds it.
function createBcProductionOrder(plan, po) {
  const run = bcPushRun({ domain: "PRODUCTION_ORDER", sourceType: "PRODUCTION_PLANNING", sourceId: plan.id });
  po.bcProductionOrderCreateStatus = 1;
  setTimeout(() => {
    po.bcProductionOrderCreateStatus = 3;
    settleBcPushRun(run, "SUCCESS", { documentNo: po.bcProdOrderNo });
    scheduleSave();
  }, 900);
}

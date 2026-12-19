import { concreteDensity } from "./concrete-density.js";
import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { planningYardOption } from "../lib/planning-yard-options.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";
import { resolveDisplaySpecification } from "../lib/product-dimension.js";
import { allocateLanes, processAutoBundles } from "../pages/inventories/production-planning-logic.js";
import { planningVolumeLine, summarizeConcreteVolume } from "../pages/inventories/production-planning-volume.js";

const planningToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

// Mock only: these December orders use staging bsoDeliveredLines. Show a partial order line,
// a partially planned order, a full order, an order split across shifts and a draft with saved lane allocation.
const examples = [
  { project: "C031/03", item: "PS10064076003000N00", oneBundle: true },
  { project: "A021/01" },
  { project: "A020/02", item: "PS10000006003000N00" },
  { project: "C032/04" },
  { project: "C032/04", shift: "NIGHT" },
  { project: "G006/02", item: "PC10064076004300W30", oneBundle: true, status: "DRAFT", activeDate: true },
];

export function addPlanningSamples(master, orderData, production, { extended = false } = {}) {
  const reference = production.plannings.find(plan => plan.yardCode === "A1");
  const lane = reference?.lanes[0];
  if (!lane) return;
  for (const [index, example] of examples.entries()) {
    if ((index >= 2) !== extended) continue;
    const order = orderData.orders.find(row => row.Project?.code === example.project && row.status === "order_confirmed");
    if (!order) continue;
    const documentNo = order.bcSalesOrderNo || mockBcSalesOrderNo(order);
    const existing = orderData.salesOrders.find(row => row.id === order.id);
    const salesOrder = existing ?? releasedSalesOrder({ ...order, bcSalesOrderNo: documentNo });
    const line = example.item ? salesOrder.lines.find(row => row.itemCode === example.item) : salesOrder.lines[0];
    if (!line || !line.qtyRemainingToPlan) continue;
    const limit = example.oneBundle ? line.minPcsPerBundle : Math.floor(lane.capacityMm / line.lengthMm);
    const plannedQty = Math.min(limit, line.qtyRemainingToPlan);
    const status = example.status ?? "PROCESSED";
    const shift = example.shift ?? reference.shift;
    const productionDueDate = example.activeDate ? planningToday() : order.deliveryStartDate;
    const makeId = sampleIds(order.id, shift);
    const id = makeId();
    if (!plannedQty || production.plannings.some(plan => plan.id === id || (
      plan.status === "PROCESSED" && plan.productionDueDate === productionDueDate && plan.shift === shift
      && plan.lanes.some(entry => entry.BcResourceId === lane.BcResourceId)
    ))) continue;
    const source = planningSampleSource(salesOrder, line, plannedQty);
    const laneOption = { id: lane.BcResourceId, BcResourceId: lane.BcResourceId,
      laneCode: lane.laneCode, capacityMm: lane.capacityMm };
    const allocation = planningSampleAllocation([source], [laneOption]);
    if (!allocation) continue;

    const code = mockPlanningCode(order.firstConfirmedAt, index + 2);
    const actor = reference.ProcessedByAccount ?? reference.CreatedByAccount;
    const plan = buildPlanningDetail({ id, code, version: 1, status, shift,
      productionDueDate, YardConfigurationId: reference.YardConfigurationId,
      yardCode: reference.yardCode, yardName: reference.yardName, createdAt: order.firstConfirmedAt,
      ProcessedByAccount: actor, CreatedByAccount: actor,
    }, { sources: [source], ...allocation, items: production.items,
      findProduct: productId => master.products.find(row => row.id === productId), makeId });
    order.bcSalesOrderNo = documentNo;
    if (!existing) orderData.salesOrders.push(salesOrder);
    storePlanningSample(plan, orderData, production);
  }
}

export function planningSampleAllocation(sources, lanes) {
  const bundles = processAutoBundles(sources.map(source => ({ ...source, quantity: source.plannedQty,
    kind: source.sourceType, itemCode: source.itemCodeSnapshot })));
  const allocation = allocateLanes(bundles, lanes);
  const volume = summarizeConcreteVolume(sources.map(planningVolumeLine), true);
  if (allocation.unallocated.length || volume.totalM3 == null) return null;
  return { laneRows: allocation.lanes.filter(lane => lane.bundles.length), volume };
}

export function availableSampleLanes(plans, yard, date, shift, planId) {
  const occupied = new Set(plans.filter(plan => plan.id !== planId && plan.status === "PROCESSED"
    && plan.productionDueDate === date && plan.shift === shift).flatMap(plan => plan.lanes.map(lane => lane.BcResourceId)));
  return planningYardOption(yard).lanes.filter(lane => lane.ready && !occupied.has(lane.BcResourceId));
}

export function planningSampleSource(salesOrder, line, plannedQty) {
  const { panelType } = line.ProductMaster;
  return { id: `so-${line.id}`, sourceType: "SO", OrderId: salesOrder.id, OrderItemId: line.id, ProductMasterId: line.ProductMasterId,
    orderCode: salesOrder.orderCode, customerPoNumber: salesOrder.customerPoNumber, Project: salesOrder.Project, Customer: salesOrder.Project.Customer,
    itemCodeSnapshot: line.itemCode, productNameSnapshot: line.snapProductName, productCodeSnapshot: line.snapProductCode,
    displaySpecification: resolveDisplaySpecification(line),
    displayOrder: line.displayOrder, lengthMm: line.lengthMm, widthMm: line.snapWidthMm, dryWeightPerM2: line.snapDryWeightPerM2, plannedQty,
    panelType, thicknessMm: line.thicknessMm, diameterMm: line.diameterMm,
    minPcsPerBundle: line.minPcsPerBundle, maxPcsPerBundle: line.maxPcsPerBundle,
    concreteDensityKgPerM3: concreteDensity.byPanelType[panelType] ?? null, fallbackDensityKgPerM3: concreteDensity.fallback,
  };
}

export function storePlanningSample(plan, { orders, salesOrders }, production, { replacing, additions = plan.sources } = {}) {
  if (replacing) Object.assign(replacing, plan);
  else production.plannings.push(plan);
  if (plan.status !== "PROCESSED") return;
  // These mock PO pushes completed with the same success state used by createBcProductionOrder.
  for (const po of plan.pos) po.bcProductionOrderCreateStatus = 3;
  for (const source of additions) {
    const line = salesOrders.find(order => order.id === source.OrderId).lines.find(line => line.id === source.OrderItemId);
    line.qtyProductionPlanned += source.plannedQty;
    line.qtyRemainingToPlan -= source.plannedQty;
    orders.find(order => order.id === source.OrderId).Items.find(item => item.id === line.id).qtyProductionPlanned = line.qtyProductionPlanned;
  }
  if (replacing) {
    const otherBundles = production.bundles.filter(bundle => bundle.ProductionPlanning?.id !== plan.id);
    production.bundles.splice(0, production.bundles.length, ...otherBundles);
  }
  production.bundles.push(...plan.bundles);
}

// Mock only: stable UUIDs keep the sample links and compact browser saves reproducible across reloads.
export function sampleIds(orderId, shift, offset = 0) {
  let sequence = offset + (shift === "NIGHT" ? 0x1000 : 0);
  const orderKey = orderId.toString(16).padStart(8, "0");
  return () => `019c2026-1207-7000-8000-${orderKey}${(sequence++).toString(16).padStart(4, "0")}`;
}

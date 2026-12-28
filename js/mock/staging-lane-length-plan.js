import { concreteDensity } from "./concrete-density.js";
import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";
import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { getPanelLengthError } from "../pages/inventories/production-planning-logic.js";
import { planningVolumeLine, summarizeConcreteVolume } from "../pages/inventories/production-planning-volume.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { availableSampleLanes, planningSampleAllocation, planningSampleSource, sampleIds, storePlanningSample } from "./staging-planning-sample.js";

// Mock only (user requests 2026-12-10, Production List review): processed plans where each lane runs one product in
// many lengths, from many orders and customers. Products, projects, BSO lines and item shape come from staging
// (volumeOrders); lengths follow each product's length rule (50 mm step) and pieces stay within its pcs per bundle.
const roundKg = weight => Math.round(weight * 100) / 100;

// Sample 1: one product on 4 lanes, 10 lengths per lane (600 ... 2550 mm, every 4th length per lane), 8 customers.
export const addLaneLengthPlan = (...args) => addLaneSample({
  yardCode: "M1", productionDueDate: "2026-12-29", shift: "NIGHT", idOffset: 0x0800, sequence: 11,
  createdAt: "2026-12-28T02:00:00Z", confirmedAt: "2026-12-28T05:00:00Z",
  lanes: Array.from({ length: 4 }, () => ({ productCode: "PX1006407600XXXXN00", customers: 8 })),
  lines: product => Array.from({ length: 40 }, (_, k) => ({ lane: k % 4, lengthMm: 600 + k * 50,
    quantity: product(0).minPcsPerBundle + (k % (product(0).maxPcsPerBundle - product(0).minPcsPerBundle + 1)),
    customer: (Math.floor(k / 4) + (k % 4)) % 8 })),
}, ...args);

// Sample 2: 10 lanes, 4 to 10 lengths per lane, every panel type the staging data can process (XS, X1, X2, X3,
// XS L Shape; user decision 2026-12-10). UL and waterproof types have no concrete density and the T / second L shape
// have no pcs per bundle, so planning would refuse them. Lane 10 is Product Without SO (stock) production.
const mixedLanes = [
  ["PX1504016600XXXXW30", 4], ["PX0754008600XXXXN00", 7], ["PX1504016600XXXXN00", 10], ["XX1004007600XXXXN00", 6],
  ["XX1000000600XXXXN00", 5], ["YX1500000600XXXXW30", 8], ["YX1000000600XXXXN00", 4], ["ZX1006407600XXXXN00", 9],
  ["PL1006404300XXXXN00", 6], ["PX1006407600XXXXW30", 5, { stock: true }],
];
export const addMixedTypePlan = (...args) => addLaneSample({
  yardCode: "M3", productionDueDate: "2026-12-27", shift: "DAY", idOffset: 0x0900, sequence: 12,
  createdAt: "2026-12-26T02:00:00Z", confirmedAt: "2026-12-26T05:00:00Z",
  lanes: mixedLanes.map(([productCode, , options]) => ({ productCode, customers: 3, ...options })),
  lines: product => mixedLanes.flatMap(([, count], lane) => {
    const { minPcsPerBundle: min, maxPcsPerBundle: max, maxLengthMm } = product(lane);
    const top = Math.min(maxLengthMm, 3300), step = Math.floor((top - 800) / (count - 1) / 50) * 50;
    return Array.from({ length: count }, (_, row) => ({ lane, lengthMm: top - row * step,
      quantity: min + (row % (max - min + 1)), customer: row }));
  }),
}, ...args);

// Sample 3: a full 32-lane M2 shift laid out like the client's form "Manual Yard - 05 Dec '26 (DAY).xlsx", sheet
// M2_Shift1 (lane thickness / dia / wire, length and pcs per lane). Staging has none of the form's clients except BHCC,
// so orders go to staging projects that allow each product. Deviations: lanes 13-16 order + 17-18 stock (the form has
// 75 order + 15 stock, but staging has only 4 customers for that product); lanes 30-31 are empty on the form and carry
// a W45 and an X2 solid lane so every Production List flag shows.
const formLanes = [
  ["PX2006414600XXXXN00", [[200, 231]]],                                          // 1: block panels
  ...Array.from({ length: 5 }, () => ["PX2006414600XXXXW30", [[3750, 12]]]),     // 2-6: W30 (wire kecil)
  ...Array.from({ length: 3 }, () => ["PX1006407600XXXXN00", [[2450, 18]]]),     // 7-9
  ...Array.from({ length: 3 }, () => ["PX0754008600XXXXN00", [[2600, 17]]]),     // 10-12
  ...Array.from({ length: 4 }, () => ["PX1004007600XXXXN00", [[3000, 15]]]),     // 13-16
  ...Array.from({ length: 2 }, () => ["PX1004007600XXXXN00", [[3000, 15]], { stock: true }]), // 17-18
  ...Array.from({ length: 6 }, () => ["PX0754008600XXXXN00", [[2400, 19]]]),     // 19-24
  ...Array.from({ length: 3 }, () => ["PX1006407600XXXXN00", [[1950, 20], [2400, 3]]]), // 25-27
  ...Array.from({ length: 2 }, () => ["PX1006407600XXXXN00", [[2400, 19]]]),     // 28-29
  ["PX1504016600XXXXW45", [[4600, 10]]], ["YX2000000600XXXXN00", [[3300, 13]]],  // 30-31
  ["PX2006414600XXXXN00", [[2300, 18]]],                                          // 32
];
export const addFullYardPlan = (...args) => addLaneSample({
  yardCode: "M2", productionDueDate: "2026-12-28", shift: "DAY", idOffset: 0x0a00, sequence: 13,
  createdAt: "2026-12-27T02:00:00Z", confirmedAt: "2026-12-27T05:00:00Z",
  lanes: formLanes.map(([productCode, , options]) => ({ productCode, customers: 10, ...options })),
  // Each lane of a product goes to the next customer, so one order never repeats a length.
  lines: () => {
    const next = new Map();
    return formLanes.flatMap(([productCode, rows], lane) => {
      const customer = next.get(productCode) ?? 0;
      next.set(productCode, customer + 1);
      return rows.map(([lengthMm, quantity]) => ({ lane, lengthMm, quantity, customer }));
    });
  },
}, ...args);

function laneStockSource(product, id, lengthMm, plannedQty) {
  return { id, sourceType: "WITHOUT_SO", OrderId: null, OrderItemId: null, ProductMasterId: product.id,
    productCodeSnapshot: product.code, itemCodeSnapshot: generateItemCode(product.code, lengthMm),
    productNameSnapshot: product.name, displaySpecification: product.displaySpecification, lengthMm, plannedQty,
    thicknessMm: product.thicknessMm, diameterMm: product.diameterMm,
    minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: product.maxPcsPerBundle, widthMm: product.widthMm,
    dryWeightPerM2: product.dryWeightPerM2, panelType: product.panelType,
    concreteDensityKgPerM3: concreteDensity.byPanelType[product.panelType] ?? null, fallbackDensityKgPerM3: concreteDensity.fallback };
}

// Mock only: extend M2-02 with one short stock bundle within the staging W30 product's length and bundle rules
// (tb_product_master PX2006414600XXXXW30). Keep the lane's existing sales order and QR references.
export const fullYardSampleCode = "PP-20261227-013";
// Mock only: user decision 2026-12-11 for the 28 December M2 Day sample (1–14 OPC, 15–32 GGBS).
export function applyFullYardCementTypes(plans) {
  const plan = plans.find(row => row.code === fullYardSampleCode);
  for (const lane of plan?.lanes ?? []) {
    if (Object.hasOwn(lane, "cementType")) continue;
    const number = Number(lane.laneCode.split("-").at(-1));
    lane.cementType = number <= 14 ? "OPC" : "GGBS";
  }
}

export function addFullYardWireBlock({ products }, { plannings, items, bundles }) {
  const plan = plannings.find(row => row.code === fullYardSampleCode && row.status === "PROCESSED");
  const lane = plan?.lanes.find(row => row.laneCode === "M2-02");
  const product = products.find(row => row.code === "PX2006414600XXXXW30" && row.id === lane?.productKey);
  const po = plan?.pos.find(row => row.ProductionPlanningLaneId === lane?.id && row.poType === "REGULAR");
  const lengthMm = 500;
  const makeId = sampleIds(0, "DAY", 0x0c00);
  const sourceId = makeId();
  if (!lane || !product || !po || plan.sources.some(row => row.id === sourceId) || getPanelLengthError(product, lengthMm)) return;

  const source = laneStockSource(product, sourceId, lengthMm, product.maxPcsPerBundle);
  const allocation = planningSampleAllocation([source], [{ ...lane, otherUsedMm: lane.capacityMm - lane.balanceMm }]);
  if (!allocation) return;
  const extra = buildPlanningDetail({ id: plan.id, code: plan.code, status: plan.status }, {
    sources: [source], ...allocation, items, findProduct: () => product, makeId,
  });
  const [extraLane] = extra.lanes;
  extra.poLines[0].ProductionPlanningPoId = po.id;
  for (const [index, bundle] of extra.bundles.entries()) {
    bundle.bundleCode = `${plan.code}-B${plan.bundles.length + index + 1}`;
    bundle.bcProdOrderNo = po.bcProdOrderNo;
  }
  lane.bundles.push(...extraLane.bundles);
  lane.usedMm += extraLane.usedMm;
  lane.balanceMm -= extraLane.usedMm;
  plan.sources.push(...extra.sources);
  plan.poLines.push(...extra.poLines);
  plan.bundles.push(...extra.bundles);
  bundles.push(...extra.bundles);
  plan.totalPcs += extra.totalPcs;
  plan.totalPanelLengthMm += extra.totalPanelLengthMm;
  plan.totalBundles = plan.bundles.length;
  plan.concreteVolumeM3 = Number((plan.concreteVolumeM3 + extra.concreteVolumeM3).toFixed(6));
}

/** Mock only: expose the existing M2-02 stock bundle as Extra for the Owner's planning review. */
export function applyFullYardExtraSample({ plannings, bundles }) {
  const plan = plannings.find(row => row.code === fullYardSampleCode && row.status === "PROCESSED");
  const sourceId = sampleIds(0, "DAY", 0x0c00)();
  const source = plan?.sources.find(row => row.id === sourceId && row.sourceType === "WITHOUT_SO");
  const lane = plan?.lanes.find(row => row.laneCode === "M2-02");
  const line = plan?.poLines.find(row => row.ProductionPlanningSourceId === sourceId);
  if (!source || !lane || !line) return;

  // Source: buildPlanningDetail uses one shared EXTRA PO with the physical lane retained on its lines.
  let po = plan.pos.find(row => row.poType === "EXTRA");
  if (!po) {
    po = { id: sampleIds(0, "DAY", 0x0d00)(), ProductionPlanningLaneId: null, poType: "EXTRA",
      bcProdOrderNo: `BC-${plan.code}-EXTRA`, bcProductionOrderCreateStatus: 3 };
    plan.pos.push(po);
  }
  source.sourceType = "EXTRA";
  source.laneId = lane.id;
  for (const bundle of lane.bundles) {
    if (bundle.line.id === sourceId) Object.assign(bundle.line, { sourceType: "EXTRA", laneId: lane.id });
  }
  line.ProductionPlanningPoId = po.id;
  const extraBundles = new Set(plan.bundles.filter(bundle => bundle.ProductionPlanningPoLineId === line.id).map(bundle => bundle.id));
  for (const bundle of [...plan.bundles, ...bundles]) {
    if (extraBundles.has(bundle.id)) bundle.bcProdOrderNo = po.bcProdOrderNo;
  }
}

function addLaneSample(config, { products, projects, accounts }, orderData, production, yards) {
  const { productionDueDate, shift, createdAt, confirmedAt } = config;
  const yard = yards.find(row => row.code === config.yardCode && row.status === "ACTIVE");
  const makeId = sampleIds(0, shift, config.idOffset);
  const id = makeId();
  if (!yard || production.plannings.some(plan => plan.id === id)) return;
  const actor = production.plannings[0]?.ProcessedByAccount;
  const laneProducts = config.lanes.map(lane => products.find(row => row.code === lane.productCode && row.status === "PUBLISHED" && !row.deletedAt));
  if (!actor || laneProducts.some(product => !product)) return;
  const lines = config.lines(lane => laneProducts[lane]);
  if (lines.some(line => line.lengthMm < laneProducts[line.lane].minLengthMm || line.lengthMm > laneProducts[line.lane].maxLengthMm)) return;

  // Per ordered product: a staging item to copy and one reference order per customer whose project allows it.
  const refsByProduct = new Map();
  for (const [index, lane] of config.lanes.entries()) {
    const product = laneProducts[index];
    if (lane.stock || refsByProduct.has(product.id)) continue;
    const template = orderData.orders.flatMap(order => order.Items).find(item => item.ProductMasterId === product.id);
    const refs = [], customers = new Set();
    for (const order of orderData.orders) {
      const project = projects.find(row => row.id === order.ProjectId);
      const bsoLine = project?.status === "ACTIVE" && project.bsoStatus === "IN_PROGRESS" && !customers.has(project.CustomerId)
        && project.allowedProducts.find(entry => entry.ProductMasterId === product.id)?.bsoLineSummary.find(line => line.isActiveFromBc);
      if (!bsoLine) continue;
      customers.add(project.CustomerId);
      refs.push({ order, bsoLine });
      if (refs.length === lane.customers) break;
    }
    if (!template || !refs.length) return;
    refsByProduct.set(product.id, { template, refs });
  }

  // One order per reference project, items in line order.
  const orderLines = new Map();
  for (const line of lines) {
    if (config.lanes[line.lane].stock) continue;
    const { template, refs } = refsByProduct.get(laneProducts[line.lane].id);
    const { order, bsoLine } = refs[line.customer % refs.length];
    const entry = orderLines.get(order.ProjectId) ?? { reference: order, items: [] };
    entry.items.push({ line, template, bsoLine });
    orderLines.set(order.ProjectId, entry);
  }
  const nextOrderId = Math.max(0, ...orderData.orders.map(order => order.id)) + 1;
  const laneOfSource = new Map(); // source id -> config lane: a planner pins each lane's lines to that lane
  const orders = [...orderLines.values()].map(({ reference, items }, index) => {
    const orderId = nextOrderId + index;
    const prefix = `${reference.Project.code}/2026/12/`;
    const sequence = Math.max(0, ...orderData.orders.filter(order => order.orderCode.startsWith(prefix))
      .map(order => Number(order.orderCode.slice(prefix.length)) || 0)) + 1;
    items.forEach(({ line }, i) => laneOfSource.set(`so-vol-${orderId}-${i + 1}`, line.lane));
    const Items = items.map(({ line, template, bsoLine }, i) => ({
      ...template, id: `vol-${orderId}-${i + 1}`, OrderId: orderId, displayOrder: i + 1, lengthMm: line.lengthMm,
      itemCode: generateItemCode(bsoLine.bcItemNo, line.lengthMm), quantity: line.quantity,
      totalWeightKg: roundKg(line.quantity * template.snapDryWeightPerM2 * template.snapWidthMm * line.lengthMm / 1e6),
      BcBlanketSalesOrderLineId: bsoLine.id, bcBlanketOrderNo: bsoLine.bsoNo, bcBlanketOrderLineNo: bsoLine.bsoLineNo,
      bcBlanketOrderLineItemNo: bsoLine.bcItemNo, qtyOut: 0, fulfillmentStatus: "PENDING", qtyProductionPlanned: 0,
    }));
    const order = { ...reference, id: orderId, orderCode: `${prefix}${String(sequence).padStart(6, "0")}`,
      createdAt, updatedAt: confirmedAt, firstConfirmedAt: confirmedAt, status: "order_confirmed", rejectNote: null,
      deliveryStartDate: productionDueDate, deliveryEndDate: productionDueDate, truckCount: 1, Items,
      totalWeightKg: roundKg(Items.reduce((sum, item) => sum + item.totalWeightKg, 0)),
      customerPoSuffix: `SSG${orderId.toString(36).toUpperCase().padStart(6, "0")}`, customerPoNumber: null,
    };
    return { ...order, ...sampleCustomerPo(order), bcSalesOrderNo: mockBcSalesOrderNo(order) };
  });

  const salesOrders = orders.map(releasedSalesOrder);
  const orderSources = salesOrders.flatMap(order => order.lines.map(line => planningSampleSource(order, line, line.quantity)));
  // Product Without SO lines: the same source shape as staged WITHOUT_SO sources.
  const stockSources = lines.filter(line => config.lanes[line.lane].stock).map(line => {
    const product = laneProducts[line.lane], id = makeId();
    laneOfSource.set(id, line.lane);
    return laneStockSource(product, id, line.lengthMm, line.quantity);
  });
  const sources = [...orderSources, ...stockSources];
  const lanes = availableSampleLanes(production.plannings, yard, productionDueDate, shift).slice(0, config.lanes.length);
  if (lanes.length < config.lanes.length) return;
  // Pin each lane's lines to its own lane, as a planner would, instead of letting auto lane mix them.
  const laneRows = [];
  for (const [index, lane] of lanes.entries()) {
    const allocation = planningSampleAllocation(sources.filter(source => laneOfSource.get(source.id) === index), [lane]);
    if (!allocation) return;
    laneRows.push(...allocation.laneRows);
  }
  const volume = summarizeConcreteVolume(sources.map(planningVolumeLine), true);

  const findProduct = productId => products.find(row => row.id === productId);
  const plan = buildPlanningDetail({ id, code: mockPlanningCode(confirmedAt, config.sequence), version: 1, status: "PROCESSED",
    shift, productionDueDate, YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name, createdAt: confirmedAt,
    ProcessedByAccount: actor, CreatedByAccount: actor,
  }, { sources, laneRows, volume, items: production.items, findProduct, makeId });
  // Mock only: full customer records live on plan.sources, outside the repeated lane rows.
  for (const lane of plan.lanes) for (const { line } of lane.bundles) {
    if (!line.Customer) continue;
    const { id, company, name } = line.Customer;
    line.Customer = { id, company, name };
  }
  orderData.orders.push(...orders);
  orderData.salesOrders.push(...salesOrders);
  // Source: tb_order_status_log and the Admin create / send / confirm flow in volumeOrders.
  let logId = Math.max(0, ...orderData.orderLogs.map(log => typeof log.id === "number" ? log.id : 0));
  const history = [["order_created", null], ["order_sent", "order_created"], ["order_confirmed", "order_sent"]];
  for (const order of orders) {
    const creator = accounts.find(account => account.id === order.CreatedByAccountId) ?? actor;
    for (const [toStatus, fromStatus] of history) {
      const confirmation = toStatus === "order_confirmed";
      const { id: accountId, fullName } = confirmation ? actor : creator;
      orderData.orderLogs.push({ id: ++logId, OrderId: order.id, fromStatus, toStatus, ActionByAccountId: accountId,
        ActionByAccount: { id: accountId, fullName }, createdAt: confirmation ? confirmedAt : createdAt,
        eventType: "1", OrderReplacementClaimId: null, actorRole: "Admin" });
    }
  }
  storePlanningSample(plan, orderData, production, { additions: orderSources });
}

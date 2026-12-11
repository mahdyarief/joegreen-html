import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";
import { canSelectPanelType } from "../lib/panel-types.js";
import { mapBcItemToProduct } from "../pages/master-data/product-logic.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { availableSampleLanes, planningSampleAllocation, planningSampleSource, sampleIds, storePlanningSample } from "./staging-planning-sample.js";
import { productionBcItems, productionBcItemUoms } from "./bc-production-catalog.js";
import { productionOrderReferences } from "./bc-production-order-references.js";

const sourceEnvironment = "Production";
const createdAt = "2026-12-30T02:00:00Z", confirmedAt = "2026-12-30T05:00:00Z";
const productionDueDate = "2026-12-31", shift = "NIGHT";
export const bcProductionPlanCode = mockPlanningCode(confirmedAt, 10);
// Mock only: the user's Customisation examples for the existing M2 Night reference lanes.
const laneCustomisations = new Map([
  ["M2-01", "Flat Edge"],
  ["M2-02", "V Edge"],
  ["M2-03", "Wash Surface"],
  ["M2-04", "Colored"],
]);
// Mock only: OPC leads the M2 Night sample, following the user's WhatsApp context for the lane order.
const opcLanes = new Set(["M2-01", "M2-02", "M2-03", "M2-04"]);

export function applyBcProductionLaneSamples(plans) {
  const planId = sampleIds(0, shift, 0x0500)();
  const plan = plans.find(row => row.id === planId);
  for (const lane of plan?.lanes ?? []) {
    if (laneCustomisations.has(lane.laneCode) && !Object.hasOwn(lane, "customisation")) {
      lane.customisation = laneCustomisations.get(lane.laneCode);
    }
    if (!Object.hasOwn(lane, "cementType")) lane.cementType = opcLanes.has(lane.laneCode) ? "OPC" : "GGBS";
  }
}

const history = ["order_created", "order_sent", "order_confirmed"];
const nextNumber = rows => Math.max(0, ...rows.map(row => Number(row.id) || 0)) + 1;
const roundKg = kg => Math.round(kg * 100) / 100;
const sourceItems = new Map(productionBcItems.map(item => [item.no, item]));
const areas = new Map(productionBcItemUoms.filter(row => row.code === "PC").map(row => [row.itemNo, row.qtyPerUOM]));

function customerFor({ customers, bcCustomers }, [bcId, no, name, postalCode]) {
  if (!bcCustomers.some(row => row.no === no)) bcCustomers.push({ id: bcId, no, name, postCode: postalCode, businessRegistrationNumber: "" });
  const existing = customers.find(row => row.registrationNumber === no);
  if (existing) return existing;
  const customer = { id: nextNumber(customers), bcId, registrationNumber: no, company: name, name: "", businessRegistrationNumber: "",
    postalCode, externalKey: `BC:CUSTOMER:${no}`, status: "ACTIVE", source: "BC", sourceEnvironment, createdAt, updatedAt: confirmedAt };
  customers.push(customer);
  return customer;
}

function projectFor({ projects, bcProjects }, ref, customer, lines) {
  let project = projects.find(row => row.code === ref.code && row.bcBlanketOrderNo === ref.bsoNo);
  if (!project) {
    const id = nextNumber(projects);
    project = { id, code: ref.code, name: ref.name, siteAddress: ref.siteAddress, postalCode: ref.sitePostalCode ?? null,
      CustomerId: customer.id, customerId: customer.id, BcBlanketSalesOrderId: ref.bsoId,
      externalKey: `BC:BSO:${ref.bsoNo}`, bcBlanketOrderNo: ref.bsoNo, bsoStatus: "IN_PROGRESS",
      status: "ACTIVE", sourceEnvironment, accountIds: [], allowedProducts: [], createdAt, updatedAt: confirmedAt };
    projects.push(project);
  }
  let bso = bcProjects.find(row => row.no === ref.bsoNo);
  if (!bso) {
    bso = { id: ref.bsoId, no: ref.bsoNo, sellToCustomerNo: customer.registrationNumber, projectCode: ref.code,
      projectName: ref.name, displayName: ref.name, shipToAddress: ref.siteAddress, shipToPostCode: ref.sitePostalCode,
      status: "ACTIVE", bsoStatus: "IN_PROGRESS", linkedProjectId: project.id, lines: [] };
    bcProjects.push(bso);
  }
  bso.linkedProjectId = project.id;
  for (const line of lines) {
    const existingLine = bso.lines.findIndex(row => row.id === line.id);
    if (existingLine < 0) bso.lines.push(line);
    else bso.lines[existingLine] = line;
    let entry = project.allowedProducts.find(row => row.ProductMasterId === line.ProductMasterId);
    if (!entry) {
      entry = { ProductMasterId: line.ProductMasterId, selfCollectionEnabled: false, bsoLineSummary: [] };
      project.allowedProducts.push(entry);
    }
    if (!entry.bsoLineSummary.some(row => row.id === line.id)) entry.bsoLineSummary.push(line);
  }
  return project;
}

// Mock only: validate quantities against sampled Production BSO availability, then build ordinary orders and lane allocations.
export function addBcProductionOrderSample(master, orderData, production, yards) {
  const yard = yards.find(row => row.code === "M2" && row.status === "ACTIVE");
  const actor = production.plannings[0]?.ProcessedByAccount;
  const makeId = sampleIds(0, shift, 0x0500);
  const id = makeId();
  if (!yard || !actor || production.plannings.some(row => row.id === id)) return;
  const truck = master.trucks.find(row => row.status === "ACTIVE" && row.size === "STANDARD");
  if (!truck) return;
  const candidates = productionOrderReferences.map(ref => ({
    ref,
    lines: ref.lines.map(([id, bsoLineNo, no, quantity, outstandingQuantity, pieces]) => {
      const item = sourceItems.get(no);
      const mapped = mapBcItemToProduct(item);
      const area = areas.get(no);
      return { item, mapped, pieces, area, bso: { id, bsoNo: ref.bsoNo, bsoLineNo, bcItemNo: no,
        lengthMm: item.length, quantity, outstandingQuantity, isActiveFromBc: true, status: "ACTIVE" } };
    }),
  }));
  const allLines = candidates.flatMap(row => row.lines);
  if (allLines.some(line => !canSelectPanelType(line.mapped.panelType)
    || line.area * line.pieces - line.bso.outstandingQuantity > 1e-6)) return;
  const products = [];
  for (const line of allLines) {
    const code = line.mapped.code;
    let product = master.products.find(row => row.code === code) ?? products.find(row => row.code === code);
    if (!product) {
      const lengths = allLines.filter(row => row.mapped.code === code).map(row => row.item.length);
      product = { ...line.mapped, id: makeId(), minLengthMm: Math.min(...lengths), maxLengthMm: Math.max(...lengths),
        status: "PUBLISHED", everPublished: true, sourceEnvironment, createdAt, updatedAt: confirmedAt };
      products.push(product);
    }
    line.product = product;
    line.bso.ProductMasterId = product.id;
  }
  const draftCatalog = {
    customers: [...master.customers], bcCustomers: [...master.bcCustomers],
    projects: master.projects.map(project => candidates.some(({ ref }) => ref.code === project.code) ? structuredClone(project) : project),
    bcProjects: master.bcProjects.map(bso => candidates.some(({ ref }) => ref.bsoNo === bso.no) ? structuredClone(bso) : bso),
  };
  const firstOrderId = nextNumber(orderData.orders);
  const orders = candidates.map(({ ref, lines }, index) => {
    const customer = customerFor(draftCatalog, ref.customer);
    const project = projectFor(draftCatalog, ref, customer, lines.map(line => line.bso));
    const OrderId = firstOrderId + index;
    const prefix = `${ref.code}/2026/12/`;
    const sequence = Math.max(0, ...orderData.orders.filter(order => order.orderCode.startsWith(prefix))
      .map(order => Number(order.orderCode.slice(prefix.length)) || 0)) + 1;
    const Items = lines.map(({ item, product, pieces, area, bso }, i) => ({
      id: `bc-prod-${OrderId}-${i + 1}`, OrderId, displayOrder: i + 1, ProductMasterId: product.id, ProductMaster: product,
      category: "PANEL", snapProductCode: product.code, snapProductName: item.description, snapDescription: item.description2,
      snapDisplaySpecification: product.displaySpecification, snapWidthMm: item.width, snapDryWeightPerM2: item.kgPerM2,
      lengthMm: item.length, itemCode: item.no, quantity: pieces, totalWeightKg: roundKg(area * item.kgPerM2 * pieces),
      BcBlanketSalesOrderLineId: bso.id, bcBlanketOrderNo: ref.bsoNo, bcBlanketOrderLineNo: bso.bsoLineNo,
      bcBlanketOrderLineItemNo: item.no, fulfillmentStatus: "PENDING", qtyOut: 0, qtyProductionPlanned: 0,
    }));
    const order = { id: OrderId, ProjectId: project.id, Project: { id: project.id, code: project.code, name: project.name, Customer: customer },
      orderCode: `${prefix}${String(sequence).padStart(6, "0")}`, createdAt, updatedAt: confirmedAt, firstConfirmedAt: confirmedAt,
      CreatedByAccountId: actor.id, status: "order_confirmed", bcBlanketOrderNo: ref.bsoNo,
      customerPoSuffix: `SSG${OrderId.toString(36).toUpperCase().padStart(6, "0")}`,
      shippingCompany: customer.company, shippingAddress: project.siteAddress, postalCode: project.postalCode ?? customer.postalCode,
      fulfillmentMethod: "DELIVERY", deliveryPeriod: "DAY", orderCreationMode: "COMBINE",
      deliveryStartDate: productionDueDate, deliveryEndDate: productionDueDate, TruckId: truck.id, truckSize: truck.size, truckCount: 1,
      truckMaxLoadTon: truck.maxLoadTon, truckBelowToleranceTon: truck.belowToleranceTon, truckAboveToleranceTon: truck.aboveToleranceTon,
      totalWeightKg: roundKg(Items.reduce((sum, item) => sum + item.totalWeightKg, 0)), Items, sourceEnvironment };
    return { ...order, ...sampleCustomerPo(order), bcSalesOrderNo: mockBcSalesOrderNo(order) };
  });
  const salesOrders = orders.map(releasedSalesOrder);
  const sources = salesOrders.flatMap(order => order.lines.map(line => planningSampleSource(order, line, line.quantity)));
  const specialPacking = sources.find(source => source.itemCodeSnapshot === "PC20000006004600T45");
  // Mock only: a special instruction from the Packing Options catalog (js/mock/packing-options.js, wa-feedback#2).
  if (specialPacking) specialPacking.packingInstruction = "3+3 per bundle";
  const lanes = availableSampleLanes(production.plannings, yard, productionDueDate, shift);
  const allocation = planningSampleAllocation(sources, lanes);
  if (!allocation) return;

  for (const [key, rows] of Object.entries(draftCatalog)) master[key].splice(0, master[key].length, ...rows);
  master.products.push(...products);
  for (const { item, product } of allLines) {
    if (product.externalKey !== item.no && !product.bcVariantNos?.includes(item.no)) {
      product.bcVariantNos = [...(product.bcVariantNos ?? []), item.no];
    }
  }
  const plan = buildPlanningDetail({ id, code: bcProductionPlanCode, version: 1, status: "PROCESSED",
    shift, productionDueDate, YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name,
    createdAt: confirmedAt, CreatedByAccount: actor, ProcessedByAccount: actor,
  }, { sources, ...allocation, items: production.items, findProduct: id => master.products.find(row => row.id === id), makeId });
  orderData.orders.push(...orders);
  orderData.salesOrders.push(...salesOrders);
  let logId = nextNumber(orderData.orderLogs);
  for (const order of orders) {
    history.forEach((toStatus, index) => orderData.orderLogs.push({
      id: logId++, OrderId: order.id, fromStatus: history[index - 1] ?? null, toStatus,
      ActionByAccountId: actor.id, ActionByAccount: actor, actorRole: "Admin", eventType: "1",
      createdAt: toStatus === "order_confirmed" ? confirmedAt : createdAt,
    }));
  }
  storePlanningSample(plan, orderData, production);
  applyBcProductionLaneSamples(production.plannings);
}

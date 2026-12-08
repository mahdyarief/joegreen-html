// Sample orders: staging is the reference, not the whole load (user decision 2026-12-07). 62 admin-created delivery
// orders (two a day through December 2026), at most one per customer, each from one IN_PROGRESS project.
// Items = staging bsoDeliveredLines (BC BSO lines with quantity already delivered); pieces = delivered M2 / panel area,
// accessories = delivered units in their own UOM. Each order never exceeds what BC delivered and is cut to its trucks.
// Trucks, actors (by permission) and shipping fields are staging data;
// Shapes follow tb_order / tb_order_item / tb_order_status_log order 3 and CreateOrderUseCase / GenerateOrderCodeUseCase.
import { read, index, group, numeric } from "./staging-preview.js";
import { sampleCustomerPo } from "./staging-order-po.js";

// The order flow an Admin drives today (internal create auto-sends). Customer-side statuses need customer accounts,
// which staging has none of; on_delivery / delivered wait for production and delivery data.
const FLOWS = [
  ["order_sent"], ["order_sent", "order_confirmed"], ["order_sent", "order_confirmed"], ["order_sent", "order_rejected_by_admin"],
  ["order_sent"], ["order_sent", "order_confirmed"], ["order_sent", "order_cancelled"], ["order_sent", "order_confirmed"],
];
const MAX_ROWS = 6, ORDER_COUNT = 62;
const REJECT_NOTE = "Please review delivery schedule and item quantities before resubmitting.";
const round2 = n => Math.round(n * 100) / 100;
const day = (value, days) => { const d = new Date(`${value}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

export function volumeOrders({ products, customers, projects, accounts, roles, trucks }, { firstId, takenProjects }) {
  const productById = index(products);
  const customerById = index(customers);
  const linesFor = group(read("bsoDeliveredLines").map(row => numeric(row, "lineNo length quantity outstandingQuantity")), "documentNo");
  const bsoItemNo = index(read("tb_project_bso_line_product"), "BcBlanketSalesOrderLineId");
  const actorsWith = code => {
    const roleIds = new Set(roles.filter(role => role.PermissionIds.includes(code)).map(role => role.id));
    return accounts.filter(account => account.status === "ACTIVE" && roleIds.has(account.RoleId)).map(({ id, fullName }) => ({ id, fullName: fullName.trim() }));
  };
  const creators = actorsWith("order.order.create_any"), approvers = actorsWith("order.order.approve_admin"), cancellers = actorsWith("order.order.cancel");
  const activeTrucks = trucks.filter(truck => truck.status === "ACTIVE");
  const orders = [], orderLogs = [];
  let id = firstId;

  const usedCustomers = new Set();
  for (const project of projects) {
    if (orders.length === ORDER_COUNT) break;
    if (project.status !== "ACTIVE" || project.bsoStatus !== "IN_PROGRESS" || takenProjects.has(project.id) || usedCustomers.has(project.CustomerId)) continue;
    // Same eligibility as the order catalog (api/orders.js catalogFor) and the panel length rules.
    const allowed = new Set(project.allowedProducts.filter(entry => entry.bsoLineSummary.some(line => line.isActiveFromBc)).map(entry => entry.ProductMasterId));
    const rows = linesFor(project.bcBlanketOrderNo).flatMap(line => {
      const product = productById.get(line.ProductMasterId);
      if (!product || product.status !== "PUBLISHED" || !allowed.has(product.id)) return [];
      const delivered = line.quantity - line.outstandingQuantity;
      if (product.category === "PANEL") {
        const { length } = line, area = product.widthMm * length / 1e6;
        if (line.uom !== "M2" || !area || length < product.minLengthMm || length > product.maxLengthMm || (length - product.minLengthMm) % product.lengthStepMm) return [];
        const pieces = Math.floor(delivered / area);
        return pieces > 0 ? [{ line, product, pieces, unitKg: product.dryWeightPerM2 * area }] : [];
      }
      const units = Math.floor(delivered);
      return line.uom === product.unitOfMeasure && units > 0 && product.unitWeightKg > 0 ? [{ line, product, pieces: units, unitKg: product.unitWeightKg }] : [];
    }).slice(0, MAX_ROWS);
    if (!rows.length) continue;

    usedCustomers.add(project.CustomerId);
    const n = orders.length, truck = activeTrucks[n % activeTrucks.length];
    const deliveredKg = rows.reduce((sum, row) => sum + row.pieces * row.unitKg, 0);
    // 1 to 3 loads, but no more trucks than the delivered weight fills.
    const truckCount = Math.min(1 + (n % 3), Math.max(1, Math.ceil(deliveredKg / (truck.maxLoadTon * 1000))));
    const scale = Math.min(1, truck.maxLoadTon * 1000 * truckCount / deliveredKg);
    const customer = customerById.get(project.CustomerId);
    // Order and delivery dates both fall in December 2026 (user decision 2026-12-07), so these fixtures skip the
    // 30-day delivery.leadTimeDays rule: created on day 1-31, delivered 0-4 days later (same day when that would pass 31 December).
    const createdDay = 1 + (n * 11) % 31, created = day("2026-12-01", createdDay - 1);
    const createdAt = `${created}T${String(1 + n % 8).padStart(2, "0")}:${String((n * 17) % 60).padStart(2, "0")}:00Z`;
    const start = day(created, n % 5 <= 31 - createdDay ? n % 5 : 0);
    const flow = FLOWS[n % FLOWS.length], status = flow.at(-1);
    const creator = creators[n % creators.length];
    const Items = rows.map(({ line, product, pieces, unitKg }, i) => {
      const quantity = Math.max(1, Math.floor(pieces * scale)), panel = product.category === "PANEL";
      const link = bsoItemNo.get(line.id);
      return {
        id: `vol-${id}-${i + 1}`, OrderId: id, ProductMasterId: product.id, category: product.category,
        snapProductCode: product.code, snapProductName: product.name, snapDescription: product.description, snapDisplaySpecification: product.displaySpecification,
        snapWidthMm: panel ? product.widthMm : null, snapDryWeightPerM2: panel ? product.dryWeightPerM2 : null, lengthMm: panel ? line.length : null,
        snapUnitOfMeasure: panel ? null : product.unitOfMeasure, snapUnitWeightKg: panel ? null : product.unitWeightKg,
        quantity, totalWeightKg: round2(unitKg * quantity), itemCode: line.itemNo, qtyOut: 0, fulfillmentStatus: "PENDING", displayOrder: i + 1,
        BcBlanketSalesOrderLineId: line.id, bcBlanketOrderNo: line.documentNo, bcBlanketOrderLineNo: line.lineNo,
        bcBlanketOrderLineItemNo: link?.bcBlanketOrderLineItemNo ?? null, qtyProductionPlanned: 0, ProductMaster: product,
      };
    });
    const logs = [{ fromStatus: null, toStatus: "order_created", at: createdAt, actor: creator }];
    for (const toStatus of flow) {
      const reviewers = toStatus === "order_cancelled" ? cancellers : approvers;
      const at = toStatus === "order_sent" ? createdAt : new Date(Date.parse(createdAt) + (1 + n % 5) * 3600e3).toISOString().replace(".000", "");
      logs.push({ fromStatus: logs.at(-1).toStatus, toStatus, at, actor: toStatus === "order_sent" ? creator : reviewers[n % reviewers.length] });
    }
    const rejectNote = status === "order_rejected_by_admin" ? REJECT_NOTE : null;
    for (const log of logs) orderLogs.push({ id: 1000 + orderLogs.length, OrderId: id, fromStatus: log.fromStatus, toStatus: log.toStatus, note: log.toStatus === "order_rejected_by_admin" ? rejectNote : null, ActionByAccountId: log.actor.id, actorRole: "Admin", createdAt: log.at, eventType: "1", OrderReplacementClaimId: null, ActionByAccount: log.actor });
    const confirmedAt = logs.find(log => log.toStatus === "order_confirmed")?.at ?? null;
    const order = {
      id, orderCode: `${project.code}/${created.slice(0, 4)}/${created.slice(5, 7)}/000001`, ProjectId: project.id,
      Project: { id: project.id, code: project.code, name: project.name, Customer: customer },
      TruckId: truck.id, CreatedByAccountId: creator.id, status, rejectNote, truckMaxLoadTon: truck.maxLoadTon, lorryCrane: false,
      totalWeightKg: round2(Items.reduce((sum, item) => sum + item.totalWeightKg, 0)),
      deliveryStartDate: start, deliveryEndDate: start, shippingName: project.shipToContact, shippingCompany: customer?.company || customer?.name || null,
      shippingAddress: project.siteAddress, postalCode: project.postalCode ?? customer?.postalCode ?? null, actualDeliveryDate: null,
      createdAt, updatedAt: logs.at(-1).at, isCustomerEditAllowed: false, truckSize: truck.size, isFulfilled: false, truckCount,
      fulfillmentMethod: "DELIVERY", truckBelowToleranceTon: truck.belowToleranceTon, truckAboveToleranceTon: truck.aboveToleranceTon,
      bcBlanketOrderNo: project.bcBlanketOrderNo, customerPoSuffix: `SSG${id.toString(36).toUpperCase().padStart(6, "0")}`,
      orderCreationMode: "COMBINE", deliveryPeriod: "DAY", firstConfirmedAt: confirmedAt,
      // Confirmed samples receive the mock BC document number after the planning examples are built.
      bcSalesOrderNo: null, Items,
    };
    orders.push({ ...order, ...sampleCustomerPo(order) });
    id += 1;
  }
  return { orders, orderLogs };
}

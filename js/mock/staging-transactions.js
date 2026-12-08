import { read, index, group, numeric, boolean, iso } from "./staging-preview.js";
import { volumeOrders } from "./staging-order-volume.js";
import { stockPlanningSample } from "./staging-stock-sample.js";
import { sampleCustomerPo } from "./staging-order-po.js";
import { mockBcSalesOrderNo, releasedSalesOrder } from "../lib/sales-order-source.js";

export function stagingOrders({ products, customers, projects, accounts, roles, trucks }) {
  const productById = index(products);
  const customerById = index(customers);
  const projectByStagingId = index(projects, "stagingId");
  const actors = new Map(accounts.map(({ id, fullName }) => [id, { id, fullName }]));
  const itemsForOrder = group(read("tb_order_item"), "OrderId");
  // Mock only: use the staged order's project, truck and BSO item as a reference for a new confirmed delivery.
  const orders = read("tb_order").map(row => {
    const project = projectByStagingId.get(row.ProjectId);
    const id = Number(row.id);
    const Items = itemsForOrder(row.id).map(item => {
      const product = productById.get(item.ProductMasterId);
      const quantity = product?.maxPcsPerBundle ?? 1;
      const totalWeightKg = item.category === "PANEL"
        ? Number((quantity * Number(item.lengthMm) * Number(item.snapWidthMm) * Number(item.snapDryWeightPerM2) / 1e6).toFixed(2))
        : Number((quantity * Number(item.snapUnitWeightKg)).toFixed(2));
      return { ...numeric(item, "snapWidthMm snapDryWeightPerM2 lengthMm snapUnitWeightKg displayOrder bcBlanketOrderLineNo"),
        id: item.id, OrderId: id, ProductMaster: product, quantity, totalWeightKg, qtyOut: 0, qtyProductionPlanned: 0 };
    });
    const sample = {
      ...numeric(row, "truckMaxLoadTon totalWeightKg truckCount truckBelowToleranceTon truckAboveToleranceTon"),
      id, ProjectId: project?.id,
      Project: project ? { id: project.id, code: project.code, name: project.name, Customer: customerById.get(project.CustomerId) } : null,
      isCustomerEditAllowed: boolean(row.isCustomerEditAllowed), isFulfilled: boolean(row.isFulfilled), lorryCrane: boolean(row.lorryCrane),
      orderCode: `${project.code}/${row.createdAt.slice(0, 7).replace("-", "/")}/${String(id).padStart(6, "0")}`,
      createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt), Items,
      totalWeightKg: Items.reduce((sum, item) => sum + item.totalWeightKg, 0),
    };
    return { ...sample, ...sampleCustomerPo(sample), bcSalesOrderNo: mockBcSalesOrderNo(sample) };
  });
  const orderLogs = read("tb_order_status_log").map(row => ({
    ...numeric(row, "id OrderId"), createdAt: iso(row.createdAt), ActionByAccount: actors.get(row.ActionByAccountId),
  }));
  const volume = volumeOrders({ products, customers, projects, accounts, roles, trucks }, {
    firstId: Math.max(0, ...orders.map(row => row.id)) + 1, takenProjects: new Set(orders.map(row => row.ProjectId)),
  });
  orders.push(...volume.orders);
  orderLogs.push(...volume.orderLogs);
  const salesOrders = orders.filter(row => row.status === "order_confirmed" && row.bcSalesOrderNo)
    .map(releasedSalesOrder).filter(row => row.lines.length);
  const reportOrders = orders.filter(row => row.Project?.Customer).map(row => {
    const lines = row.Items.map(item => ({
      productId: item.ProductMasterId, itemCode: item.itemCode, productName: item.snapProductName,
      pieces: item.quantity, m2: item.category === "PANEL" ? item.quantity * item.snapWidthMm * item.lengthMm / 1e6 : 0,
    }));
    return {
      id: row.id, orderCode: row.orderCode, orderDate: row.createdAt,
      customer: { ...row.Project.Customer, id: String(row.Project.Customer.id) }, project: row.Project,
      products: lines.map(line => line.productName), productIds: lines.map(line => line.productId), lines,
      totalM2: lines.reduce((sum, line) => sum + line.m2, 0), totalPieces: lines.reduce((sum, line) => sum + line.pieces, 0),
      status: row.status, deliveryStartDate: row.deliveryStartDate, deliveryEndDate: row.deliveryEndDate,
    };
  });
  return { orders, orderLogs, salesOrders, reportOrders };
}

export function stagingProduction({ products, yards, accounts }) {
  const productById = index(products);
  const yardById = index(yards);
  const actors = new Map(accounts.map(({ id, fullName }) => [id, { id, fullName }]));
  const items = read("tb_item").map(row => {
    const ProductMaster = productById.get(row.ProductMasterId);
    return {
      ...numeric(row, "lengthMm stockPcs"), ProductMaster,
      totalAreaM2: ProductMaster?.category === "PANEL" && row.lengthMm != null && ProductMaster.widthMm != null
        ? Number((row.stockPcs * row.lengthMm * ProductMaster.widthMm / 1e6).toFixed(4)) : null,
    };
  });
  items.sort((a, b) => b.stockPcs - a.stockPcs || a.itemCode.localeCompare(b.itemCode));
  const { plan, validation } = stockPlanningSample({ productById, yardById, actors, items });
  const plannings = [plan], bundles = [...plan.bundles], validations = [validation];
  const bundleById = index(bundles);
  const movedBundlesFor = group(read("tb_inventory_movement_bundle"), "InventoryMovementId");
  const inventoryMovements = read("tb_inventory_movement").map(row => {
    const links = movedBundlesFor(row.id);
    return {
      ...numeric(row, "id qty qtyBefore qtyAfter UndoOfInventoryMovementId"),
      refCode: row.refId === plan.id ? plan.code : row.refCode,
      BundleId: links[0]?.ProductionPlanningBundleId, CreatedByAccount: actors.get(row.CreatedByAccountId), createdAt: iso(row.createdAt),
      BundleDetails: links.map(link => ({
        ...numeric(link, "piecesCount"), bundleCode: bundleById.get(link.ProductionPlanningBundleId)?.bundleCode,
      })),
    };
  });
  return { plannings, bundles, items, inventoryMovements, validations };
}

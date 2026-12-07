import { read, index, group, numeric, boolean, iso } from "./staging-preview.js";
import { volumeOrders } from "./staging-order-volume.js";

export function stagingOrders({ products, customers, projects, accounts, roles, trucks }) {
  const productById = index(products);
  const customerById = index(customers);
  const projectByStagingId = index(projects, "stagingId");
  const actors = new Map(accounts.map(({ id, fullName }) => [id, { id, fullName }]));
  const soReferenceById = index(read("tb_bc_integration_outbox").filter(row => row.flowType === "SO_STAGING"), "sourceId");
  const itemsForOrder = group(read("tb_order_item"), "OrderId");
  const orders = read("tb_order").map(row => {
    const project = projectByStagingId.get(row.ProjectId);
    return {
      ...numeric(row, "truckMaxLoadTon totalWeightKg truckCount truckBelowToleranceTon truckAboveToleranceTon"),
      id: Number(row.id), ProjectId: project?.id,
      Project: project ? { id: project.id, code: project.code, name: project.name, Customer: customerById.get(project.CustomerId) } : null,
      isCustomerEditAllowed: boolean(row.isCustomerEditAllowed), isFulfilled: boolean(row.isFulfilled), lorryCrane: boolean(row.lorryCrane),
      createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt), bcSalesOrderNo: soReferenceById.get(row.id)?.bcDocumentNo ?? null,
      Items: itemsForOrder(row.id).map(item => ({
        ...numeric(item, "snapWidthMm snapDryWeightPerM2 lengthMm snapUnitWeightKg quantity totalWeightKg qtyOut displayOrder bcBlanketOrderLineNo qtyProductionPlanned"),
        id: item.id, OrderId: Number(row.id), ProductMaster: productById.get(item.ProductMasterId),
      })),
    };
  });
  const orderLogs = read("tb_order_status_log").map(row => ({
    ...numeric(row, "id OrderId"), createdAt: iso(row.createdAt), ActionByAccount: actors.get(row.ActionByAccountId),
  }));
  const volume = volumeOrders({ products, customers, projects, accounts, roles, trucks }, {
    firstId: Math.max(0, ...orders.map(row => row.id)) + 1, takenProjects: new Set(orders.map(row => row.ProjectId)),
  });
  orders.push(...volume.orders);
  orderLogs.push(...volume.orderLogs);
  const salesOrders = orders.filter(row => row.status === "order_confirmed" && row.bcSalesOrderNo).map(row => ({
    ...row, orderCode: row.bcSalesOrderNo, lines: row.Items.filter(item => item.category === "PANEL").map(item => {
      const product = productById.get(item.ProductMasterId);
      return {
        ...item, orderId: row.id, qtyRemainingToPlan: Math.max(0, item.quantity - item.qtyProductionPlanned),
        thicknessMm: product?.thicknessMm, diameterMm: product?.diameterMm,
        minPcsPerBundle: product?.minPcsPerBundle, maxPcsPerBundle: product?.maxPcsPerBundle,
      };
    }),
  }));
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

export function stagingProduction({ products, yards, accounts }, orders) {
  const productById = index(products);
  const yardById = index(yards);
  const orderById = index(orders);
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
  const itemById = index(items);
  const sourcesFor = group(read("tb_production_planning_source"), "ProductionPlanningId");
  const posFor = group(read("tb_production_planning_po"), "ProductionPlanningId");
  const lanesFor = group(read("tb_production_planning_lane"), "ProductionPlanningId");
  const poLinesFor = group(read("tb_production_planning_po_line"), "ProductionPlanningPoId");
  const bundlesFor = group(read("tb_production_planning_bundle"), "ProductionPlanningPoLineId");
  const validations = [];
  const plannings = read("tb_production_planning").map(row => {
    const yard = yardById.get(row.YardConfigurationId);
    const sources = sourcesFor(row.id).map((source, i) => {
      const product = productById.get(source.ProductMasterId), order = orderById.get(Number(source.OrderId));
      return {
        ...numeric(source, "OrderId lengthMm plannedQty thicknessMm diameterMm minPcsPerBundle maxPcsPerBundle widthMm dryWeightPerM2 densityUsedKgPerM3"),
        isDensityEstimated: boolean(source.isDensityEstimated), panelType: product?.panelType,
        displaySpecification: product?.displaySpecification, displayOrder: i + 1,
        orderCode: order?.orderCode, customerPoNumber: order?.customerPoNumber,
        Project: order?.Project, Customer: order?.Project?.Customer,
      };
    });
    const sourceById = index(sources);
    const pos = posFor(row.id);
    const poById = index(pos);
    const poLines = pos.flatMap(po => poLinesFor(po.id)).map(line => ({
      ...numeric(line, "allocatedQty plannedBundles stockInPcs stockInBundles"), bundleCount: line.plannedBundles,
    }));
    const linesForLane = group(poLines, "ProductionPlanningLaneId");
    const lanes = lanesFor(row.id).map(lane => {
      const lines = linesForLane(lane.id);
      const source = sourceById.get(lines[0]?.ProductionPlanningSourceId);
      const usedMm = lines.reduce((sum, line) => sum + line.allocatedQty * (sourceById.get(line.ProductionPlanningSourceId)?.lengthMm ?? 0), 0);
      if (lane.stockInValidatedAt) validations.push([row.id + ":" + lane.id, {
        note: lane.stockInValidationNote, validatedAt: iso(lane.stockInValidatedAt),
        validatedBy: actors.get(lane.StockInValidatedByAccountId), returnedBySource: {},
      }]);
      return {
        ...numeric(lane, "capacityMm plannedBundles plannedPcs stockInBundles stockInPcs validatedGapBundles validatedGapPcs"),
        laneCode: lane.laneCodeSnapshot, thicknessMm: source?.thicknessMm, diameterMm: source?.diameterMm,
        usedMm, balanceMm: lane.capacityMm - usedMm, qrPrintedAt: iso(lane.qrPrintedAt),
      };
    });
    const laneById = index(lanes);
    const bundles = poLines.flatMap(line => bundlesFor(line.id).map(bundle => {
      const source = sourceById.get(line.ProductionPlanningSourceId);
      const Lane = laneById.get(line.ProductionPlanningLaneId);
      const po = poById.get(line.ProductionPlanningPoId);
      return {
        ...numeric(bundle, "piecesCount"), Item: itemById.get(source?.ItemId),
        ProductMaster: productById.get(source?.ProductMasterId), ProductionPlanning: { id: row.id, code: row.code, status: row.status },
        Lane, bcProdOrderNo: po?.bcProdOrderNo, QrBatchId: row.id,
        Batch: { id: row.id, batchCode: row.code, ProjectId: source?.Project?.id, bcProdOrderNo: po?.bcProdOrderNo },
        qrGenerated: Boolean(bundle.bundleCode), qrPrintedAt: Lane?.qrPrintedAt,
        validationLocked: Boolean(Lane?.stockInValidatedAt), hasBeenStockedIn: ["IN_STOCK", "STOCK_OUT"].includes(bundle.status),
      };
    }));
    return {
      ...numeric(row, "laneCount salesOrderCount totalPcs totalBundles totalLengthMm concreteVolumeM3 version stockInBundles stockInPcs completedLaneCount notCompletedLaneCount stockOutBundles"),
      yardCode: row.yardCodeSnapshot, yardName: yard?.name, totalPanelLengthMm: row.totalLengthMm,
      CreatedByAccount: actors.get(row.CreatedByAccountId), ProcessedByAccount: actors.get(row.ProcessedByAccountId),
      sources, lanes, pos, poLines, bundles, createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt),
      qrStatus: bundles.some(bundle => bundle.qrGenerated) ? "GENERATED" : "NOT_GENERATED",
      exportStatus: lanes.map(lane => ({ id: lane.id, laneCode: lane.laneCode, exportStatus: lane.exportStatus })),
      permissions: { canEdit: row.status === "DRAFT", canDelete: row.status === "DRAFT" },
    };
  });
  const bundles = plannings.flatMap(row => row.bundles);
  const bundleById = index(bundles);
  const movedBundlesFor = group(read("tb_inventory_movement_bundle"), "InventoryMovementId");
  const inventoryMovements = read("tb_inventory_movement").map(row => {
    const links = movedBundlesFor(row.id);
    return {
      ...numeric(row, "id qty qtyBefore qtyAfter UndoOfInventoryMovementId"),
      BundleId: links[0]?.ProductionPlanningBundleId, CreatedByAccount: actors.get(row.CreatedByAccountId), createdAt: iso(row.createdAt),
      BundleDetails: links.map(link => ({
        ...numeric(link, "piecesCount"), bundleCode: bundleById.get(link.ProductionPlanningBundleId)?.bundleCode,
      })),
    };
  });
  return { plannings, bundles, items, inventoryMovements, validations };
}

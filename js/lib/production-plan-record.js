import { resolveDisplaySpecification } from "./product-dimension.js";
export const laneCementTypes = ["OPC", "GGBS"];

// Build the stored plan and its PO, bundle, and inventory references from an accepted allocation.
export const mockPlanningCode = (createdAt, sequence) =>
  `PP-${createdAt.slice(0, 10).replaceAll("-", "")}-${String(sequence).padStart(3, "0")}`;

export function buildPlanningDetail(header, { sources, laneRows, volume, items, findProduct, makeId = () => crypto.randomUUID() }) {
  const { id, status } = header;
  const detail = { ...header, sources: structuredClone(sources), lanes: structuredClone(laneRows), pos: [], poLines: [], bundles: [],
    permissions: { canEdit: status === "DRAFT", canDelete: status === "DRAFT" }, requiresReset: false };
  const salesOrderSources = sources.filter(source => source.sourceType === "SO");
  detail.sourceCategory = salesOrderSources.length === sources.length ? "SALES_ORDER_ONLY"
    : salesOrderSources.length ? "SALES_ORDER_CUSTOM" : "WITHOUT_SALES_ORDER";
  detail.salesOrderCount = new Set(salesOrderSources.map(source => source.OrderId)).size;
  detail.laneCount = detail.lanes.length;
  detail.totalPcs = sources.reduce((sum, source) => sum + source.plannedQty, 0);
  detail.totalPanelLengthMm = sources.reduce((sum, source) => sum + source.lengthMm * source.plannedQty, 0);
  detail.concreteVolumeM3 = volume.availableM3;
  detail.volumeState = volume.unavailableLines ? "PARTIAL" : "COMPLETE";
  detail.sources.forEach((source, index) => {
    source.productCodeSnapshot = source.productCodeSnapshot ?? findProduct(source.ProductMasterId)?.code;
    source.displaySpecification = resolveDisplaySpecification(source, [findProduct(source.ProductMasterId)].filter(Boolean));
    source.concreteVolumeM3 = volume.rows[index].volumeM3 == null ? null : String(volume.rows[index].volumeM3);
    source.isDensityEstimated = volume.rows[index].isDensityEstimated ?? false;
    source.densityUsedKgPerM3 = source.concreteDensityKgPerM3 ?? source.fallbackDensityKgPerM3 ?? null;
  });
  let extraPo;
  const createPo = (lane, poType) => {
    const extra = poType === "EXTRA";
    const po = { id: makeId(), ProductionPlanningLaneId: extra ? null : lane.id, poType,
      bcProdOrderNo: status === "PROCESSED" ? `BC-${detail.code}-${extra ? "EXTRA" : lane.laneCode}` : null,
      bcProductionOrderCreateStatus: status === "PROCESSED" ? 1 : null };
    detail.pos.push(po);
    return po;
  };
  for (const lane of detail.lanes) {
    const { bundles: laneBundles = [], ...laneReference } = lane;
    let regularPo;
    const grouped = new Map();
    for (const bundle of laneBundles) {
      const sourceId = bundle.line.id;
      if (!grouped.has(sourceId)) grouped.set(sourceId, []);
      grouped.get(sourceId).push(bundle);
    }
    for (const [sourceId, allocated] of grouped) {
      const source = detail.sources.find(row => row.id === sourceId);
      if (!source) throw new Error("Scanned bundle data is incomplete");
      const po = source.sourceType === "EXTRA" ? (extraPo ??= createPo(lane, "EXTRA")) : (regularPo ??= createPo(lane, "REGULAR"));
      const poLine = { id: makeId(), ProductionPlanningPoId: po.id, ProductionPlanningSourceId: source.id,
        ProductionPlanningLaneId: lane.id, allocatedQty: allocated.reduce((sum, bundle) => sum + bundle.pcsPerBundle, 0),
        bundleCount: allocated.length };
      detail.poLines.push(poLine);
      for (const bundle of allocated) {
        const row = { id: makeId(), ProductionPlanningPoLineId: poLine.id, bundleCode: `${detail.code}-B${detail.bundles.length + 1}`,
          piecesCount: bundle.pcsPerBundle, status: "QR_GENERATED", File: null };
        if (status === "PROCESSED") {
          let item = items.find(entry => entry.itemCode === source.itemCodeSnapshot);
          const product = findProduct(source.ProductMasterId);
          if (!item) {
            item = { id: makeId(), ProductMasterId: product.id, itemCode: source.itemCodeSnapshot,
              lengthMm: source.lengthMm, stockPcs: 0, totalAreaM2: 0, ProductMaster: product };
            items.push(item);
          }
          Object.assign(row, { Item: { id: item.id, itemCode: item.itemCode, lengthMm: source.lengthMm },
            ProductMaster: product, ProductionPlanning: { id, code: detail.code, status }, Lane: laneReference, bcProdOrderNo: po.bcProdOrderNo,
            Batch: { id: `${id}-batch`, batchCode: `${detail.code}-BATCH`, ProjectId: source.Project?.id ?? null } });
        }
        detail.bundles.push(row);
      }
    }
  }
  detail.totalBundles = detail.bundles.length;
  detail.qrStatus = status === "PROCESSED" ? "GENERATED" : "NOT_GENERATED";
  detail.exportStatus = detail.lanes.map(lane => ({ id: lane.id, laneCode: lane.laneCode,
    exportStatus: status === "PROCESSED" ? "READY" : "PENDING", ExportUploadId: null }));
  return detail;
}

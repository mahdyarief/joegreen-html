import type { QrBatchProgress } from "~/sdk";
import type { PlanningLine } from "./production-plan-demo-bundles";
import type { LaneSelections } from "./production-plan-demo-lanes";
import { planningProductSamples } from "./production-planning-product-samples";
import { planningProjectSamples } from "./production-planning-project-samples";
import { summarizeConcreteVolume } from "./production-plan-demo-summary";
import { formatNumber, generateItemCode } from "./utils";

type DraftEditSeed = {
  sources: Extract<PlanningLine, { kind: "WITHOUT_SO" }>[];
  lanesByGroup: LaneSelections;
};

export type ProductionPlanningSourceType = "SO" | "WITHOUT_SO" | "EXTRA";
export type ProductionPlanningStatus = "DRAFT" | "PROCESSED";
export type ProductionPlanningSourceCategory = "SALES_ORDER_ONLY" | "SALES_ORDER_CUSTOM" | "WITHOUT_SALES_ORDER";

export const productionPlanningSourceCategoryLabels: Record<ProductionPlanningSourceCategory, string> = {
  SALES_ORDER_ONLY: "Sales Order Only",
  SALES_ORDER_CUSTOM: "Sales Order + Custom",
  WITHOUT_SALES_ORDER: "Without Sales Order",
};

export type ProductionPlanningSource = {
  id: string;
  sourceType: ProductionPlanningSourceType;
  reference: string;
  orderCode?: string;
  customerPoNumber?: string | null;
  orderItemId?: string;
  displayOrder?: number;
  projectName?: string;
  customerName?: string;
  productCode: string;
  productName: string;
  lengthMm: number;
  plannedQty: number;
  bundleCount: number;
  yardCode: string;
  laneCode: string;
  volumeM3: number | null;
  volumeError?: string | null;
  volumeState: "AVAILABLE" | "UNAVAILABLE";
};

export type ProductionPlanningBundle = {
  id: string;
  bundleCode?: string;
  sourceId: string;
  sourceType: ProductionPlanningSourceType;
  productCode: string;
  productName: string;
  lengthMm: number;
  pcs: number;
  usageMm: number;
  yardCode: string;
  laneCode: string;
  poGroupId: string;
  qrStatus: "NOT_GENERATED" | "SAMPLE";
  sampleQrCode?: string;
};

export type ProductionPlanningPoGroup = {
  id: string;
  type: "REGULAR" | "EXTRA";
  label: string;
  yardCode: string;
  laneCode?: string;
  sourceCount: number;
  bundleCount: number;
  totalQty: number;
  totalLengthMm: number;
  poNumber?: string;
  bcStatus: "NOT_SENT" | "PENDING" | "SYNCING" | "SYNCED" | "FAILED";
  bcError?: string;
  canRetryBcSync?: boolean;
};

export type ProductionPlanningLane = {
  yardCode: string;
  laneCode: string;
  group: string;
  capacityMm: number;
  usedMm: number;
  balanceMm: number;
  bundleCount: number;
  pcs: number;
};

export type ProductionPlanningRecord = {
  id: string;
  editSeed?: DraftEditSeed;
  status: ProductionPlanningStatus;
  sourceCategory: ProductionPlanningSourceCategory;
  soCount: number;
  validBundles?: number;
  stockIn?: QrBatchProgress;
  stockOut?: QrBatchProgress;
  planningCode: string;
  productionDueDate: string;
  createdBy: string;
  createdAt: string;
  yardCode: string;
  yardName: string;
  sourceCounts: Record<ProductionPlanningSourceType, number>;
  totalPcs: number;
  totalBundles: number;
  totalLengthMm: number;
  totalVolumeM3: number | null;
  availableVolumeM3: number | null;
  volumeState: "AVAILABLE" | "INCOMPLETE";
  qrStatus: "NOT_GENERATED" | "SAMPLE";
  poGroups: ProductionPlanningPoGroup[];
  lanes: ProductionPlanningLane[];
  sources: ProductionPlanningSource[];
  bundles: ProductionPlanningBundle[];
};

const laneCapacityMm = 100_000;

function buildPlan(input: {
  id: string;
  editSeed?: DraftEditSeed;
  status: ProductionPlanningStatus;
  stockIn?: QrBatchProgress;
  stockOut?: QrBatchProgress;
  planningCode: string;
  productionDueDate: string;
  createdBy: string;
  createdAt: string;
  yardCode: string;
  yardName: string;
  sources: ProductionPlanningSource[];
  poGroups: ProductionPlanningPoGroup[];
  lanes: ProductionPlanningLane[];
  bundles: ProductionPlanningBundle[];
}): ProductionPlanningRecord {
  const sourceCounts: Record<ProductionPlanningSourceType, number> = {
    SO: 0,
    WITHOUT_SO: 0,
    EXTRA: 0,
  };

  for (const source of input.sources) sourceCounts[source.sourceType] += 1;
  const hasSo = sourceCounts.SO > 0;
  const hasCustom = sourceCounts.WITHOUT_SO > 0 || sourceCounts.EXTRA > 0;
  const availableVolume = input.sources.reduce((sum, source) => sum + (source.volumeM3 ?? 0), 0);
  const hasCompleteVolume = input.sources.length > 0 && input.sources.every((source) => source.volumeM3 != null);

  const totalPcs = input.sources.reduce((sum, source) => sum + source.plannedQty, 0);
  const totalBundles = input.sources.reduce((sum, source) => sum + source.bundleCount, 0);
  const totalLengthMm = input.sources.reduce(
    (sum, source) => sum + source.lengthMm * source.plannedQty,
    0,
  );

  return {
    ...input,
    sourceCategory: hasSo ? (hasCustom ? "SALES_ORDER_CUSTOM" : "SALES_ORDER_ONLY") : "WITHOUT_SALES_ORDER",
    soCount: new Set(input.sources.flatMap((source) => source.sourceType === "SO" && source.orderCode ? [source.orderCode] : [])).size,
    validBundles: input.status === "PROCESSED" ? input.bundles.length : undefined,
    availableVolumeM3: input.sources.some((source) => source.volumeM3 != null) ? availableVolume : null,
    totalVolumeM3: hasCompleteVolume ? availableVolume : null,
    sourceCounts,
    totalPcs,
    totalBundles,
    totalLengthMm,
    volumeState: hasCompleteVolume ? "AVAILABLE" : "INCOMPLETE",
    qrStatus: input.bundles.some((bundle) => bundle.qrStatus === "SAMPLE") ? "SAMPLE" : "NOT_GENERATED",
  };
}

const planOneSources: ProductionPlanningSource[] = [
  {
    id: "source-001",
    sourceType: "SO",
    reference: "SO-2026-00091 / Line 1",
    orderCode: "SO-2026-00091",
    customerPoNumber: "SAMPLE-CPO-2026-0091",
    orderItemId: "order-item-001",
    displayOrder: 1,
    projectName: "Sample Residential Project",
    customerName: "Sample Construction Pte Ltd",
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 3000,
    plannedQty: 18,
    bundleCount: 3,
    yardCode: "M1",
    laneCode: "M1-01",
    volumeM3: 2.04,
    volumeState: "AVAILABLE",
  },
  {
    id: "source-002",
    sourceType: "WITHOUT_SO",
    reference: "Without SO / PC100640760000W30",
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 2400,
    plannedQty: 24,
    bundleCount: 4,
    yardCode: "M1",
    laneCode: "M1-04",
    volumeM3: 2.1,
    volumeState: "AVAILABLE",
  },
  {
    id: "source-003",
    sourceType: "EXTRA",
    reference: "Extra / M1-01",
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 1200,
    plannedQty: 6,
    bundleCount: 1,
    yardCode: "M1",
    laneCode: "M1-01",
    volumeM3: null,
    volumeError: "Concrete density is unavailable.",
    volumeState: "UNAVAILABLE",
  },
  {
    id: "source-005", sourceType: "SO", reference: "SO-2026-00091 / Line 2",
    orderCode: "SO-2026-00091", orderItemId: "order-item-005", displayOrder: 2,
    customerPoNumber: "SAMPLE-CPO-2026-0091",
    projectName: "Sample Residential Project", customerName: "Sample Construction Pte Ltd",
    productCode: "PC100640760000W30", productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 3000, plannedQty: 12, bundleCount: 2, yardCode: "M1", laneCode: "M1-01",
    volumeM3: 1.36, volumeState: "AVAILABLE",
  },
  {
    id: "source-006", sourceType: "SO", reference: "SO-2026-00092 / Line 1",
    orderCode: "SO-2026-00092", orderItemId: "order-item-006", displayOrder: 1,
    customerPoNumber: "SAMPLE-CUSTOMER-PO-REGIONAL-DEVELOPMENT-2026-0092",
    projectName: "Sample Regional Commercial Development And Manufacturing Expansion Project",
    customerName: "Sample International Construction And Infrastructure Development Pte Ltd",
    productCode: "PC100640760000W30", productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 3000, plannedQty: 18, bundleCount: 3, yardCode: "M1", laneCode: "M1-02",
    volumeM3: 2.04, volumeState: "AVAILABLE",
  },
  {
    id: "source-007", sourceType: "SO", reference: "SO-2026-00092 / Line 2",
    orderCode: "SO-2026-00092", orderItemId: "order-item-007", displayOrder: 2,
    customerPoNumber: "SAMPLE-CUSTOMER-PO-REGIONAL-DEVELOPMENT-2026-0092",
    projectName: "Sample Regional Commercial Development And Manufacturing Expansion Project",
    customerName: "Sample International Construction And Infrastructure Development Pte Ltd",
    productCode: "PC100640760000W30", productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 3000, plannedQty: 12, bundleCount: 2, yardCode: "M1", laneCode: "M1-02",
    volumeM3: 1.36, volumeState: "AVAILABLE",
  },
];

const planOneBundles: ProductionPlanningBundle[] = [
  ...Array.from({ length: 10 }, (_, index) => ({
    id: `bundle-001-${index + 1}`,
    sourceId: index < 3 ? "source-001" : index < 5 ? "source-005" : index < 8 ? "source-006" : "source-007",
    sourceType: "SO" as const,
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 3000,
    pcs: 6,
    usageMm: 18_000,
    yardCode: "M1",
    laneCode: index < 5 ? "M1-01" : "M1-02",
    poGroupId: index < 5 ? "po-regular-m1-01" : "po-regular-m1-02",
    qrStatus: index < 3 ? "SAMPLE" as const : "NOT_GENERATED" as const,
    sampleQrCode: index < 3 ? `QR-SAMPLE-PP0001-${String(index + 1).padStart(4, "0")}` : undefined,
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    id: `bundle-002-${index + 1}`,
    sourceId: "source-002",
    sourceType: "WITHOUT_SO" as const,
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 2400,
    pcs: 6,
    usageMm: 14_400,
    yardCode: "M1",
    laneCode: "M1-04",
    poGroupId: "po-regular-m1-04",
    qrStatus: index < 2 ? "SAMPLE" as const : "NOT_GENERATED" as const,
    sampleQrCode: index < 2 ? `QR-SAMPLE-PP0001-${String(index + 11).padStart(4, "0")}` : undefined,
  })),
  {
    id: "bundle-003-1",
    sourceId: "source-003",
    sourceType: "EXTRA",
    productCode: "PC100640760000W30",
    productName: "Joe Green Wall Panel - Custom Hollow",
    lengthMm: 1200,
    pcs: 6,
    usageMm: 7200,
    yardCode: "M1",
    laneCode: "M1-01",
    poGroupId: "po-extra-plan-001",
    qrStatus: "SAMPLE",
    sampleQrCode: "QR-SAMPLE-PP0001-0015",
  },
];

/** Bounded layout fixture: four SOs, six lines each, six custom lines and four extras. */
function buildManySourcesPreview(): ProductionPlanningRecord {
  const regular: ProductionPlanningSource[] = Array.from({ length: 30 }, (_, index) => {
    const isSo = index < 24;
    const orderIndex = Math.floor(index / 6);
    const lineNumber = index % 6 + 1;
    const orderCode = isSo ? `SO-2026-${String(110 + orderIndex).padStart(5, "0")}` : undefined;
    const laneCode = [...new Set([index * 2, index * 2 + 1].map((ordinal) => `M2-${String(Math.floor(ordinal / 5) + 1).padStart(2, "0")}`))].join(" / ");
    const volumeMissing = index === 23 || index === 29;
    return {
      id: `source-many-${index + 1}`,
      sourceType: isSo ? "SO" : "WITHOUT_SO",
      reference: isSo ? `${orderCode} / Line ${lineNumber}` : `Without SO / Sample Product ${index - 23}`,
      orderCode,
      orderItemId: isSo ? `order-item-many-${index + 1}` : undefined,
      displayOrder: isSo ? lineNumber : undefined,
      customerPoNumber: isSo ? `SAMPLE-CPO-REGIONAL-CONSTRUCTION-${110 + orderIndex}` : undefined,
      projectName: isSo ? `Sample Regional Development Project ${orderIndex + 1}` : undefined,
      customerName: isSo ? `Sample Construction And Infrastructure Company ${orderIndex + 1}` : undefined,
      productCode: isSo ? "SAMPLE-PANEL-100-64-3000" : `SAMPLE-CUSTOM-PANEL-${index - 23}-3000`,
      productName: isSo ? "Sample Wall Panel For Construction" : `Sample Custom Wall Panel ${index - 23}`,
      lengthMm: 3000,
      plannedQty: 12,
      bundleCount: 2,
      yardCode: "M2",
      laneCode,
      volumeM3: volumeMissing ? null : 1.2,
      volumeState: volumeMissing ? "UNAVAILABLE" : "AVAILABLE",
      volumeError: volumeMissing ? "Concrete density is unavailable." : undefined,
    };
  });
  const extras: ProductionPlanningSource[] = Array.from({ length: 4 }, (_, index) => ({
    id: `source-many-extra-${index + 1}`,
    sourceType: "EXTRA",
    reference: `Extra / M2-0${index + 1}`,
    // The first and last rows share an item; other lengths add distinct PO lines.
    productCode: "SAMPLE-EXTRA-PANEL-1000",
    productName: "Sample Extra Wall Panel",
    lengthMm: [1000, 1200, 1500, 1000][index],
    plannedQty: 2,
    bundleCount: 1,
    yardCode: "M2",
    laneCode: `M2-0${index + 1}`,
    volumeM3: index < 2 ? 0.04 : null,
    volumeState: index < 2 ? "AVAILABLE" : "UNAVAILABLE",
    volumeError: index < 2 ? undefined : "Concrete density is unavailable.",
  }));
  const sources = [...regular, ...extras];
  const bundles: ProductionPlanningBundle[] = sources.flatMap((source, index) => Array.from({ length: source.bundleCount }, (_, bundleIndex) => {
    const laneCode = source.sourceType === "EXTRA" ? source.laneCode
      : `M2-${String(Math.floor((index * 2 + bundleIndex) / 5) + 1).padStart(2, "0")}`;
    const pcs = source.sourceType === "EXTRA" ? source.plannedQty : 6;
    return {
      id: `bundle-many-${String(index + 1).padStart(3, "0")}-${bundleIndex + 1}`,
      sourceId: source.id,
      sourceType: source.sourceType,
      productCode: source.productCode,
      productName: source.productName,
      lengthMm: source.lengthMm,
      pcs,
      usageMm: source.lengthMm * pcs,
      yardCode: source.yardCode,
      laneCode,
      poGroupId: source.sourceType === "EXTRA" ? "po-many-extra" : `po-many-${laneCode}`,
      qrStatus: "NOT_GENERATED" as const,
    };
  }));
  const lanes = new Map<string, ProductionPlanningLane>();
  const poGroups = new Map<string, ProductionPlanningPoGroup>();
  const poSources = new Map<string, Set<string>>();
  for (const bundle of bundles) {
    const lane = lanes.get(bundle.laneCode) ?? {
      yardCode: "M2", laneCode: bundle.laneCode, group: "100 x 64 mm",
      capacityMm: laneCapacityMm, usedMm: 0, balanceMm: laneCapacityMm, bundleCount: 0, pcs: 0,
    };
    lane.usedMm += bundle.usageMm;
    lane.balanceMm -= bundle.usageMm;
    lane.bundleCount += 1;
    lane.pcs += bundle.pcs;
    lanes.set(bundle.laneCode, lane);
    const isExtra = bundle.sourceType === "EXTRA";
    const po: ProductionPlanningPoGroup = poGroups.get(bundle.poGroupId) ?? {
      id: bundle.poGroupId, type: isExtra ? "EXTRA" : "REGULAR",
      label: isExtra ? "Extra PO - All Extra Items" : `Regular PO - Lane ${bundle.laneCode}`,
      yardCode: "M2", laneCode: isExtra ? undefined : bundle.laneCode,
      sourceCount: 0, bundleCount: 0, totalQty: 0, totalLengthMm: 0, bcStatus: "NOT_SENT",
    };
    const sourceIds = poSources.get(bundle.poGroupId) ?? new Set<string>();
    sourceIds.add(bundle.sourceId);
    poSources.set(bundle.poGroupId, sourceIds);
    po.sourceCount = sourceIds.size;
    po.bundleCount += 1;
    po.totalQty += bundle.pcs;
    po.totalLengthMm += bundle.usageMm;
    poGroups.set(bundle.poGroupId, po);
  }
  const bcExamples: Partial<Record<string, Pick<ProductionPlanningPoGroup, "poNumber" | "bcStatus" | "bcError">>> = {
    "po-many-M2-01": { bcStatus: "PENDING" },
    "po-many-M2-02": {
      poNumber: "PROD26-09906",
      bcStatus: "FAILED",
      bcError: "PO details could not be verified.",
    },
  };
  return buildPlan({
    id: "planning-004", planningCode: "PP-2611-00004", status: "PROCESSED",
    productionDueDate: "2026-11-24", createdBy: "Sample Regional Production Planning Coordinator",
    createdAt: "2026-11-17T03:30:00Z", yardCode: "M2", yardName: "Manual Yard 2",
    sources, bundles, lanes: [...lanes.values()],
    poGroups: [...poGroups.values()].map((po) => ({ ...po, ...bcExamples[po.id] })),
    stockIn: { status: "NOT_STARTED", statusLabel: "Not Started", bundles: 0 },
    stockOut: { status: "NOT_STARTED", statusLabel: "Not Started", bundles: 0 },
  });
}

const sampleOrderCodes = ["SO-2026-00091", "SO-2026-00092", "SO-2026-00094", "SO-2026-00110", "SO-2026-00111", "SO-2026-00112", "SO-2026-00113"];
const sampleProjectsByOrder = new Map(sampleOrderCodes.map((code, index) => {
  const projectCode = `PRJ-2026-${String(901 + index).padStart(4, "0")}`;
  const sequence = String(Number(code.split("-").at(-1))).padStart(6, "0");
  return [code, { ...planningProjectSamples[index], orderCode: `${projectCode}/2026/11/${sequence}` }];
}));

const sampleBundleSequences = new Map<string, number>();

function withProductSnapshot(record: ProductionPlanningRecord): ProductionPlanningRecord {
  const metadata = new Map<string, typeof planningProductSamples[number]>();
  const sources = record.sources.map((source, index): ProductionPlanningSource => {
    const product = planningProductSamples[source.sourceType === "EXTRA" ? 5 : index % planningProductSamples.length];
    const project = source.sourceType === "SO" && source.orderCode ? sampleProjectsByOrder.get(source.orderCode) : undefined;
    const itemCode = generateItemCode(product.code, source.lengthMm);
    const { rows: [volume] } = summarizeConcreteVolume([{
      kind: "WITHOUT_SO", id: source.id, category: "PANEL", itemCode,
      snapProductCode: product.code, snapProductName: product.name, snapDisplaySpecification: product.specification,
      quantity: source.plannedQty, lengthMm: source.lengthMm,
      widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, concreteDensityKgPerM3: product.density,
    }]);
    metadata.set(source.id, product);
    return {
      ...source,
      orderCode: project?.orderCode ?? source.orderCode,
      projectName: project?.projectName,
      customerName: project?.customerName,
      productCode: itemCode,
      productName: product.name,
      reference: project && source.displayOrder != null ? `${project.orderCode} / Line ${source.displayOrder}`
        : source.sourceType === "WITHOUT_SO" ? `Without Sales Order / ${itemCode}` : source.reference,
      volumeM3: volume.volumeM3,
      volumeState: volume.volumeM3 == null ? "UNAVAILABLE" : "AVAILABLE",
      volumeError: volume.error,
    };
  });
  const byId = new Map(sources.map((source) => [source.id, source]));
  const editSeed: DraftEditSeed | undefined = record.editSeed ? {
    ...record.editSeed,
    sources: record.editSeed.sources.map((line) => {
      const product = metadata.get(line.id)!;
      const source = byId.get(line.id)!;
      return {
        ...line, ProductMasterId: product.id, itemCode: source.productCode,
        snapProductCode: product.code, snapProductName: product.name, snapDisplaySpecification: product.specification,
        panelType: product.panelType, thicknessMm: 100, diameterMm: 64,
        widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, concreteDensityKgPerM3: product.density,
      };
    }),
  } : undefined;
  return buildPlan({
    ...record, editSeed, sources,
    lanes: record.lanes.map((lane) => ({ ...lane, group: "100 x 64 mm" })),
    bundles: record.bundles.map((bundle) => {
      const source = byId.get(bundle.sourceId)!;
      let bundleCode: string | undefined;
      if (record.status === "PROCESSED") {
        const sequence = (sampleBundleSequences.get(source.productCode) ?? 0) + 1;
        sampleBundleSequences.set(source.productCode, sequence);
        bundleCode = `${source.productCode}-${String(sequence).padStart(4, "0")}`;
      }
      return {
        ...bundle, bundleCode,
        productCode: source.productCode, productName: source.productName,
        sampleQrCode: bundle.qrStatus === "SAMPLE" && bundleCode ? `QR-SAMPLE-${bundleCode}` : undefined,
      };
    }),
  });
}

export const productionPlanningRecords: ProductionPlanningRecord[] = [
  buildPlan({
    id: "planning-001",
    status: "PROCESSED",
    stockIn: { status: "PARTIAL", statusLabel: "Partial", bundles: 10 },
    stockOut: { status: "PARTIAL", statusLabel: "Partial", bundles: 4 },
    planningCode: "PP-2611-00001",
    productionDueDate: "2026-11-16",
    createdBy: "Ammar Pasifiky",
    createdAt: "2026-11-15T09:30:00+08:00",
    yardCode: "M1",
    yardName: "Manual Yard 1",
    sources: planOneSources,
    poGroups: [
      {
        id: "po-regular-m1-01",
        type: "REGULAR",
        label: "Regular PO - Lane M1-01",
        yardCode: "M1",
        laneCode: "M1-01",
        sourceCount: 2,
        bundleCount: 5,
        totalQty: 30,
        totalLengthMm: 90_000,
        poNumber: "PROD26-09901",
        bcStatus: "SYNCED",
      },
      {
        id: "po-regular-m1-02",
        type: "REGULAR",
        label: "Regular PO - Lane M1-02",
        yardCode: "M1",
        laneCode: "M1-02",
        sourceCount: 2,
        bundleCount: 5,
        totalQty: 30,
        totalLengthMm: 90_000,
        poNumber: "PROD26-09902",
        bcStatus: "SYNCED",
      },
      {
        id: "po-regular-m1-04",
        type: "REGULAR",
        label: "Regular PO - Lane M1-04",
        yardCode: "M1",
        laneCode: "M1-04",
        sourceCount: 1,
        bundleCount: 4,
        totalQty: 24,
        totalLengthMm: 57_600,
        bcStatus: "FAILED",
        bcError: "BC connection failed.",
        canRetryBcSync: true,
      },
      {
        id: "po-extra-plan-001",
        type: "EXTRA",
        label: "Extra PO - All Extra Items",
        yardCode: "M1",
        sourceCount: 1,
        bundleCount: 1,
        totalQty: 6,
        totalLengthMm: 7200,
        bcStatus: "SYNCING",
      },
    ],
    lanes: [
      { yardCode: "M1", laneCode: "M1-01", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 97_200, balanceMm: 2800, bundleCount: 6, pcs: 36 },
      { yardCode: "M1", laneCode: "M1-02", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 90_000, balanceMm: 10_000, bundleCount: 5, pcs: 30 },
      { yardCode: "M1", laneCode: "M1-04", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 57_600, balanceMm: 42_400, bundleCount: 4, pcs: 24 },
    ],
    bundles: planOneBundles,
  }),
  buildPlan({
    id: "planning-002",
    status: "PROCESSED",
    stockIn: { status: "FULL", statusLabel: "Full", bundles: 14 },
    stockOut: { status: "NOT_STARTED", statusLabel: "Not Started", bundles: 0 },
    planningCode: "PP-2611-00002",
    productionDueDate: "2026-11-17",
    createdBy: "Sample Production Planning Administrator With A Very Long Display Name For Regional Manufacturing Operations And Production Coordination",
    createdAt: "2026-11-15T13:15:00+08:00",
    yardCode: "M2",
    yardName: "Manual Yard 2",
    sources: [
      {
        id: "source-004",
        sourceType: "SO",
        reference: "SO-2026-00094 / Line 2",
        orderCode: "SO-2026-00094",
        customerPoNumber: null,
        orderItemId: "order-item-004",
        displayOrder: 2,
        projectName: "Sample Commercial Project",
        customerName: "Sample Builder Pte Ltd",
        productCode: "YC125500500000N00",
        productName: "Joe Green Wall Panel - X2",
        lengthMm: 3000,
        plannedQty: 80,
        bundleCount: 14,
        yardCode: "M2",
        laneCode: "M2-01 / M2-02 / M2-03",
        volumeM3: 9.4,
        volumeState: "AVAILABLE",
      },
    ],
    poGroups: [
      {
        id: "po-regular-m2-01",
        type: "REGULAR",
        label: "Regular PO - Lane M2-01",
        yardCode: "M2",
        laneCode: "M2-01",
        sourceCount: 1,
        bundleCount: 5,
        totalQty: 30,
        totalLengthMm: 90_000,
        poNumber: "PROD26-09903",
        bcStatus: "SYNCED",
      },
      {
        id: "po-regular-m2-02",
        type: "REGULAR",
        label: "Regular PO - Lane M2-02",
        yardCode: "M2",
        laneCode: "M2-02",
        sourceCount: 1,
        bundleCount: 5,
        totalQty: 30,
        totalLengthMm: 90_000,
        poNumber: "PROD26-09904",
        bcStatus: "SYNCED",
      },
      {
        id: "po-regular-m2-03",
        type: "REGULAR",
        label: "Regular PO - Lane M2-03",
        yardCode: "M2",
        laneCode: "M2-03",
        sourceCount: 1,
        bundleCount: 4,
        totalQty: 20,
        totalLengthMm: 60_000,
        poNumber: "PROD26-09905",
        bcStatus: "SYNCED",
      },
    ],
    lanes: [
      { yardCode: "M2", laneCode: "M2-01", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 90_000, balanceMm: 10_000, bundleCount: 5, pcs: 30 },
      { yardCode: "M2", laneCode: "M2-02", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 90_000, balanceMm: 10_000, bundleCount: 5, pcs: 30 },
      { yardCode: "M2", laneCode: "M2-03", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 60_000, balanceMm: 40_000, bundleCount: 4, pcs: 20 },
    ],
    bundles: Array.from({ length: 14 }, (_, index) => {
      const laneCode = index < 5 ? "M2-01" : index < 10 ? "M2-02" : "M2-03";
      const poGroupId = index < 5 ? "po-regular-m2-01" : index < 10 ? "po-regular-m2-02" : "po-regular-m2-03";
      const pcs = index < 12 ? 6 : 4;
      return {
        id: `bundle-004-${index + 1}`,
        sourceId: "source-004",
        sourceType: "SO" as const,
        productCode: "YC125500500000N00",
        productName: "Joe Green Wall Panel - X2",
        lengthMm: 3000,
        pcs,
        usageMm: pcs * 3000,
        yardCode: "M2",
        laneCode,
        poGroupId,
        qrStatus: index < 3 ? "SAMPLE" as const : "NOT_GENERATED" as const,
        sampleQrCode: index < 3 ? `QR-SAMPLE-PP0002-${String(index + 1).padStart(4, "0")}` : undefined,
      };
    }),
  }),
  buildPlan({
    id: "planning-003",
    status: "DRAFT",
    editSeed: {
      sources: [{
        kind: "WITHOUT_SO", id: "source-draft-001", ProductMasterId: "sample-product-draft-001",
        category: "PANEL", itemCode: planOneSources[1].productCode,
        snapProductCode: planOneSources[1].productCode, snapProductName: planOneSources[1].productName,
        snapDisplaySpecification: "Sample panel / 100 mm thickness / 64 mm diameter",
        quantity: planOneSources[1].plannedQty, lengthMm: planOneSources[1].lengthMm, thicknessMm: 100, diameterMm: 64,
        minPcsPerBundle: 4, maxPcsPerBundle: 6,
        widthMm: null, dryWeightPerM2: null, concreteDensityKgPerM3: null,
      }],
      lanesByGroup: { "100:64": ["M1-04"] },
    },
    planningCode: "PP-2611-00003",
    productionDueDate: "2026-11-20",
    createdBy: "Production Admin",
    createdAt: "2026-11-17T10:00:00+08:00",
    yardCode: "M1",
    yardName: "Manual Yard 1",
    sources: [{ ...planOneSources[1], id: "source-draft-001", volumeM3: null, volumeState: "UNAVAILABLE", volumeError: "Panel width, dry weight and concrete density are unavailable." }],
    bundles: planOneBundles.filter((bundle) => bundle.sourceId === "source-002").map((bundle, index) => ({
      ...bundle,
      id: `bundle-draft-${index + 1}`,
      sourceId: "source-draft-001",
      poGroupId: "po-draft-m1-04",
      qrStatus: "NOT_GENERATED" as const,
      sampleQrCode: undefined,
    })),
    poGroups: [{ id: "po-draft-m1-04", type: "REGULAR", label: "Regular PO - Lane M1-04", yardCode: "M1", laneCode: "M1-04", sourceCount: 1, bundleCount: 4, totalQty: 24, totalLengthMm: 57_600, bcStatus: "NOT_SENT" }],
    lanes: [{ yardCode: "M1", laneCode: "M1-04", group: "100 x 64 mm", capacityMm: laneCapacityMm, usedMm: 57_600, balanceMm: 42_400, bundleCount: 4, pcs: 24 }],
  }),
  buildManySourcesPreview(),
  buildPlan({
    id: "planning-005",
    planningCode: "PP-2611-00005",
    status: "PROCESSED",
    productionDueDate: "2026-11-25",
    createdBy: "Sample Production Coordinator",
    createdAt: "2026-11-19T02:00:00Z",
    yardCode: "M1",
    yardName: "Manual Yard 1",
    sources: [{ ...planOneSources[0], id: "source-followup-001", plannedQty: 6, bundleCount: 1 }],
    bundles: [{
      ...planOneBundles[0], id: "bundle-followup-001", sourceId: "source-followup-001",
      pcs: 6, usageMm: 18_000, poGroupId: "po-followup-001",
      qrStatus: "NOT_GENERATED", sampleQrCode: undefined,
    }],
    poGroups: [{
      id: "po-followup-001", type: "REGULAR", label: "Regular PO - Lane M1-01",
      yardCode: "M1", laneCode: "M1-01", sourceCount: 1,
      bundleCount: 1, totalQty: 6, totalLengthMm: 18_000, bcStatus: "NOT_SENT",
    }],
    lanes: [{
      yardCode: "M1", laneCode: "M1-01", group: "100 x 64 mm",
      capacityMm: laneCapacityMm, usedMm: 18_000, balanceMm: 82_000, bundleCount: 1, pcs: 6,
    }],
  }),
].map(withProductSnapshot);

export const productionPlanningSourceTypeLabels: Record<ProductionPlanningSourceType, string> = {
  SO: "Sales Order",
  WITHOUT_SO: "Without Sales Order",
  EXTRA: "Extra",
};

export function getProductionPlanningRecord(id: string) {
  return productionPlanningRecords.find((record) => record.id === id);
}

export function formatMillimeters(value: number) {
  return formatNumber(value / 1000, { maximumFractionDigits: 3, unit: "m" });
}

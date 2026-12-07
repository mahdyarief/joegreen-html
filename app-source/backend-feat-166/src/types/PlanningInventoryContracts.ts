import type {
    InventoryMovementReason,
    InventoryMovementType,
    PlanningBundleStatus,
    PlanningLaneReportStatus,
    PlanningReportStatus,
} from "../constants/InventoryMovementConstants";
import type {
    PlanningActor,
    PlanningPage,
} from "./ProductionPlanningContracts";

/** JSON quantities/IDs are checked safe integers at DTO mapping; never serialize raw DB BIGINT. */
export interface PlanningInventoryLookup {
    id: string;
    bundleCode: string;
    piecesCount: number;
    status: PlanningBundleStatus;
    bcProdOrderNo: string | null;
    Item: { id: string; itemCode: string; lengthMm: number };
    ProductMaster: {
        id: string;
        category: "PANEL" | "ACCESSORY" | null;
        code: string;
        name: string;
        displaySpecification: string | null;
        unitOfMeasure: string | null;
    };
    ProductionPlanning: { id: string; code: string; status: "PROCESSED" };
    Lane: { id: string; laneCode: string };
}
export interface InventoryMovementHistoryRecord {
    id: number;
    movementCode: string;
    ItemId: string;
    movementType: InventoryMovementType;
    qty: number;
    qtyBefore: number;
    qtyAfter: number;
    refType: "PRODUCTION_PLANNING";
    refId: string;
    refCode: string;
    createdAt: string;
    CreatedByAccount: PlanningActor | null;
}
export type InventoryMovementResult =
    | { bundleId: string; status: "SUCCESS" }
    | {
          bundleId: string;
          status: "FAILED";
          reason: InventoryMovementReason;
          reasonMessage: string;
      };
export interface InventoryMovementSubmitResult {
    total: number;
    successCount: number;
    failedCount: number;
    results: InventoryMovementResult[];
}
export interface ProductionPlanReportSummary {
    plannedBundles: number;
    stockInBundles: number;
    gapBundles: number;
    percentageStockIn: number | null;
}
export interface ProductionPlanReportListRecord extends ProductionPlanReportSummary {
    id: string;
    code: string;
    productionDueDate: string;
    yardCode: string;
    salesOrderCount: number;
    laneCount: number;
    completedLaneCount: number;
    notCompletedLaneCount: number;
    reportStatus: PlanningReportStatus;
}
export interface ProductionPlanReportSource {
    id: string;
    ProductionPlanningSourceId: string;
    sourceType: "SO" | "WITHOUT_SO" | "EXTRA";
    orderCode: string | null;
    itemCode: string;
    productName: string;
    lengthMm: number;
    plannedBundles: number;
    plannedPcs: number;
    stockInBundles: number;
    stockInPcs: number;
    gapBundles: number;
    gapPcs: number;
    returnedPcs: number | null;
}
export interface ProductionPlanReportLane {
    id: string;
    laneCode: string;
    plannedBundles: number;
    plannedPcs: number;
    stockInBundles: number;
    stockInPcs: number;
    gapBundles: number;
    gapPcs: number;
    reportStatus: PlanningLaneReportStatus;
    canValidate: boolean;
    returnedPcs: number | null;
    validation: {
        note: string;
        validatedAt: string;
        validatedBy: PlanningActor | null;
    } | null;
    sources: ProductionPlanReportSource[];
}
export interface ProductionPlanReportDetail extends ProductionPlanReportListRecord {
    plannedPcs: number;
    stockInPcs: number;
    gapPcs: number;
    lanes: ProductionPlanReportLane[];
}
export type InventoryMovementHistoryPage =
    PlanningPage<InventoryMovementHistoryRecord>;
export type ProductionPlanReportPage =
    PlanningPage<ProductionPlanReportListRecord>;

/** Additive reader projections integrated in A7; not defaults for historical data. */
export interface PlanningInventoryListProjection {
    stockInBundles: number;
}
export interface PlanningInventoryDetailProjection extends PlanningInventoryListProjection {
    stockInPcs: number;
    stockOutBundles: number;
}
export interface PlanningBundleInventoryProjection {
    status: PlanningBundleStatus | null;
    stockInGapAt: string | null;
}
export interface PlanningMonitorReturnProjection {
    returnedPcs: number;
    currentPlannedPcs: number;
}

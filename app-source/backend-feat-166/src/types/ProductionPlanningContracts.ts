import type {
    ProductionPlanningStatus,
    ProductionPlanningSourceType,
    ProductionPlanningSourceCategory,
    ProductionPlanningPoType,
    ProductionPlanningVolumeState,
} from "../constants/ProductionPlanningConstants";
import type { OrderStatusType, PanelTypeType } from "../constants/AppConstants";

export interface PlanningPage<T> {
    count: number;
    records: T[];
    page: number;
    pageSize: number;
    pageNum: number;
}
export interface PlanningIssue {
    path: string;
    message: string;
}
export interface PlanningActor {
    id: string;
    fullName: string;
}
export interface PlanningProject {
    id: string;
    code: string;
    name: string;
}
export interface PlanningCustomer {
    id: string;
    company: string;
}
export interface PlanningYardOption {
    id: string;
    code: string;
    name: string;
}
export interface PlanningHistoricalYardOption {
    id: string;
    code: string;
}
export interface PlanningLaneOption {
    BcResourceId: string;
    no: string;
    name: string;
    laneStatus: "CONFIGURED" | "NEW" | "NEEDS_CONFIGURATION";
    capacityMm: number | null;
    disabledReason: string | null;
}
export interface PlanningLaneOptions {
    YardConfigurationId: string;
    code: string;
    name: string;
    lanes: PlanningLaneOption[];
}
export interface PlanningMutationResult {
    id: string;
    code: string;
    status: ProductionPlanningStatus;
    version: number;
}
export interface PlanningListRecord extends PlanningMutationResult {
    stockInBundles: number;
    productionDueDate: string;
    sourceCategory: ProductionPlanningSourceCategory;
    salesOrderCount: number;
    yardCode: string;
    laneCount: number;
    totalPcs: number;
    totalBundles: number;
    concreteVolumeM3: string | null;
    volumeState: ProductionPlanningVolumeState;
    CreatedByAccount: PlanningActor | null;
    permissions: { canEdit: boolean; canDelete: boolean };
}
export interface PlanningSavedSource {
    id: string;
    sourceType: ProductionPlanningSourceType;
    OrderId: number | null;
    OrderItemId: string | null;
    ProductMasterId: string;
    productCodeSnapshot: string;
    itemCodeSnapshot: string;
    productNameSnapshot: string;
    lengthMm: number;
    plannedQty: number;
    thicknessMm: number;
    diameterMm: number;
    minPcsPerBundle: number | null;
    maxPcsPerBundle: number | null;
    widthMm: number | null;
    dryWeightPerM2: string | null;
    densityUsedKgPerM3: number;
    isDensityEstimated: boolean;
    concreteVolumeM3: string | null;
    orderCode: string | null;
    customerPoNumber: string | null;
    displayOrder: number | null;
    Project: PlanningProject | null;
    Customer: PlanningCustomer | null;
}
export interface PlanningSavedLane {
    id: string;
    BcResourceId: string;
    laneCode: string;
    capacityMm: number;
}
export interface PlanningLane extends PlanningSavedLane {
    usedMm: number;
    balanceMm: number;
}
export interface PlanningPo {
    id: string;
    poType: ProductionPlanningPoType;
    ProductionPlanningLaneId: string | null;
    bcProdOrderNo: string | null;
    bcProductionOrderCreateStatus: 1 | 2 | 3 | 4 | null;
}
export interface PlanningPoLine {
    id: string;
    ProductionPlanningPoId: string;
    ProductionPlanningSourceId: string;
    ProductionPlanningLaneId: string;
    allocatedQty: number;
    bundleCount: number;
}
export interface PlanningDetail extends PlanningListRecord {
    stockInPcs: number;
    stockOutBundles: number;
    YardConfigurationId: string;
    yardName: string | null;
    totalLengthMm: number;
    createdAt: string;
    updatedAt: string | null;
    processedAt: string | null;
    ProcessedByAccount: PlanningActor | null;
    sources: PlanningSavedSource[];
    lanes: PlanningLane[];
    pos: PlanningPo[];
    poLines: PlanningPoLine[];
}
export interface PlanningBundle {
    status:
        | import("../constants/InventoryMovementConstants").PlanningBundleStatus
        | null;
    stockInGapAt: string | null;
    id: string;
    ProductionPlanningPoLineId: string;
    bundleCode: string | null;
    piecesCount: number;
}
export interface PlanningBundlePage extends PlanningPage<PlanningBundle> {
    version: number;
}
export interface PlanningBundleGroup {
    ProductionPlanningSourceId: string;
    ProductionPlanningLaneId: string;
    piecesCount: number;
    bundleCount: number;
}
export interface PlanningCurrentSource {
    ProductionPlanningSourceId: string;
    ProductMasterId: string | null;
    itemCode: string | null;
    lengthMm: number | null;
    quantity: number | null;
    qtyProductionPlanned: number | null;
    qtyRemainingToPlan: number | null;
    thicknessMm: number | null;
    diameterMm: number | null;
    panelType: PanelTypeType | null;
    minPcsPerBundle: number | null;
    maxPcsPerBundle: number | null;
    minLengthMm: number | null;
    maxLengthMm: number | null;
    lengthStepMm: number | null;
    widthMm: number | null;
    dryWeightPerM2: string | null;
    concreteDensityKgPerM3: number | null;
    densityUsedKgPerM3: number;
    isDensityEstimated: boolean;
    concreteVolumeM3: string | null;
}
export interface PlanningEditData {
    draft: {
        id: string;
        code: string;
        version: number;
        productionDueDate: string;
        YardConfigurationId: string;
        sources: PlanningSavedSource[];
        lanes: PlanningSavedLane[];
        bundleGroups: PlanningBundleGroup[];
    };
    current: {
        salesOrders: Array<{
            id: number;
            deliveryStartDate: string | null;
            deliveryEndDate: string | null;
            customerRegistrationNumber: string | null;
        }>;
        sources: PlanningCurrentSource[];
        yard: {
            id: string;
            name: string;
            status: "ACTIVE" | "INACTIVE";
        } | null;
        lanes: Array<{
            ProductionPlanningLaneId: string;
            laneStatus:
                | "CONFIGURED"
                | "NEW"
                | "NEEDS_CONFIGURATION"
                | "MISSING_FROM_BC";
            capacityMm: number | null;
        }>;
        volumeState: ProductionPlanningVolumeState;
        concreteVolumeM3: string | null;
    };
    validation: { requiresReset: boolean; issues: PlanningIssue[] };
}
export type PlanningMonitorStatus = "NOT_PLANNED" | "PARTIAL" | "FULL";
export interface PlanningSalesOrderCandidate {
    id: number;
    orderCode: string;
    customerPoNumber: string | null;
    deliveryStartDate: string;
    deliveryEndDate: string;
    Project:
        | (PlanningProject & {
              Customer:
                  | (PlanningCustomer & { registrationNumber: string })
                  | null;
          })
        | null;
    panelLineCount: number;
    fullLineCount: number;
    partialLineCount: number;
    notPlannedLineCount: number;
}
export interface PlanningMonitorRecord {
    id: number;
    orderCode: string;
    customerPoNumber: string | null;
    Project: (PlanningProject & { Customer: PlanningCustomer | null }) | null;
    panelLineCount: number;
    fullLineCount: number;
    partialLineCount: number;
    notPlannedLineCount: number;
    planningStatus: PlanningMonitorStatus;
}
export interface PlanningMonitorOverview extends PlanningMonitorRecord {
    status: OrderStatusType;
}
export interface PlanningMonitorAllocation {
    returnedPcs: number;
    currentPlannedPcs: number;
    id: string;
    planningId: string;
    planningCode: string;
    bcProdOrderNo: string | null;
    yardCode: string;
    laneCode: string;
    allocatedQty: number;
}
export interface PlanningMonitorLine {
    id: string;
    displayOrder: number;
    snapProductCode: string;
    snapProductName: string;
    itemCode: string | null;
    lengthMm: number | null;
    quantity: number;
    qtyProductionPlanned: number;
    qtyRemainingToPlan: number;
    planningStatus: PlanningMonitorStatus;
    allocations: PlanningMonitorAllocation[];
}

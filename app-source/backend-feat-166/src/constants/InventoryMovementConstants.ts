/** New Planning Bundle flow only. Legacy QR/stock numbering and writers are unchanged. */
export const INVENTORY_MOVEMENT = {
    TYPE: { IN: "IN", OUT: "OUT" },
    REFERENCE_TYPE: {
        PRODUCTION_PLANNING: "PRODUCTION_PLANNING",
        ADJUSTMENT: "ADJUSTMENT",
    },
    REASON: {
        NOT_FOUND: "NOT_FOUND",
        ALREADY_IN_STOCK: "ALREADY_IN_STOCK",
        INVALID_STATUS: "INVALID_STATUS",
        PLANNING_LANE_VALIDATED: "PLANNING_LANE_VALIDATED",
        INSUFFICIENT_STOCK: "INSUFFICIENT_STOCK",
        STOCK_LIMIT_EXCEEDED: "STOCK_LIMIT_EXCEEDED",
        SYSTEM_ERROR: "SYSTEM_ERROR",
        // Reserved only; this delivery does not query BC mapping or conversions.
        BC_MAPPING_INCOMPLETE: "BC_MAPPING_INCOMPLETE",
        BC_PC_UOM_MISSING: "BC_PC_UOM_MISSING",
    },
    MAX_SUBMIT_BUNDLES: 100,
    MAX_STOCK_PCS: 4294967295,
    DEFAULT_PAGE_SIZE: 10,
    MAX_PAGE_SIZE: 100,
    CODE_MAX_LENGTH: 30,
    CODE_PREFIX: "MV",
    SEQUENCE_NAME: "inventory_movement_code",
    SEQUENCE_PAD: 5,
} as const;

/** Foundation contract; activation/numbering integration is performed in A1/A2. */
export const PLANNING_INVENTORY = {
    BUNDLE_STATUS: {
        QR_GENERATED: "QR_GENERATED",
        IN_STOCK: "IN_STOCK",
        STOCK_OUT: "STOCK_OUT",
        INVALID: "INVALID",
    },
    LANE_STATUS: {
        ON_CHECKING: "ON_CHECKING",
        COMPLETED: "COMPLETED",
        NOT_COMPLETED: "NOT_COMPLETED",
    },
    REPORT_STATUS: {
        ON_CHECKING: "ON_CHECKING",
        FULL_STOCK_IN: "FULL_STOCK_IN",
        PARTIAL_STOCK_IN: "PARTIAL_STOCK_IN",
    },
    EXPORT_STATUS: {
        PENDING: "PENDING",
        PROCESSING: "PROCESSING",
        READY: "READY",
        FAILED: "FAILED",
    },
    ITEM_CODE_MAX_LENGTH: 40,
    BUNDLE_CODE_MAX_LENGTH: 52,
    BUNDLE_SEQUENCE_MIN: 1000,
    BUNDLE_SEQUENCE_MAX: 9999,
    VALIDATION_NOTE_MAX_LENGTH: 1000,
    REPORT_MAX_MONTHS: 3,
} as const;

export type InventoryMovementType =
    (typeof INVENTORY_MOVEMENT.TYPE)[keyof typeof INVENTORY_MOVEMENT.TYPE];
export type InventoryMovementReason =
    (typeof INVENTORY_MOVEMENT.REASON)[keyof typeof INVENTORY_MOVEMENT.REASON];
export type PlanningBundleStatus =
    (typeof PLANNING_INVENTORY.BUNDLE_STATUS)[keyof typeof PLANNING_INVENTORY.BUNDLE_STATUS];
export type PlanningLaneReportStatus =
    (typeof PLANNING_INVENTORY.LANE_STATUS)[keyof typeof PLANNING_INVENTORY.LANE_STATUS];
export type PlanningReportStatus =
    (typeof PLANNING_INVENTORY.REPORT_STATUS)[keyof typeof PLANNING_INVENTORY.REPORT_STATUS];
export type PlanningExportStatus =
    (typeof PLANNING_INVENTORY.EXPORT_STATUS)[keyof typeof PLANNING_INVENTORY.EXPORT_STATUS];

/** Locale mapping belongs to the new flow; old endpoint reason codes are unchanged. */
export const INVENTORY_MOVEMENT_REASON_MESSAGE: Record<
    InventoryMovementReason,
    string
> = {
    NOT_FOUND: "InventoryMovementNotFound",
    ALREADY_IN_STOCK: "InventoryMovementAlreadyInStock",
    INVALID_STATUS: "InventoryMovementInvalidStatus",
    PLANNING_LANE_VALIDATED: "InventoryMovementPlanningLaneValidated",
    INSUFFICIENT_STOCK: "InventoryMovementInsufficientStock",
    STOCK_LIMIT_EXCEEDED: "InventoryMovementStockLimitExceeded",
    SYSTEM_ERROR: "InventoryMovementSystemError",
    BC_MAPPING_INCOMPLETE: "InventoryMovementBcMappingIncomplete",
    BC_PC_UOM_MISSING: "InventoryMovementBcPcUomMissing",
};

export const PLAN_REPORT_ERROR_CODE = {
    NOT_FOUND: "PLAN_REPORT_NOT_FOUND",
    LANE_ALREADY_VALIDATED: "PLAN_REPORT_LANE_ALREADY_VALIDATED",
    LANE_COMPLETED: "PLAN_REPORT_LANE_COMPLETED",
    LANE_NO_STOCK_IN: "PLAN_REPORT_LANE_NO_STOCK_IN",
    PROGRESS_CHANGED: "PLAN_REPORT_PROGRESS_CHANGED",
} as const;

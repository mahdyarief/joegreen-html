/**
 * Application Constants
 * Centralized magic values for consistency
 * Grouped by module/entity
 */

// ============================================
// PASSWORD & SECURITY
// ============================================
export const BCRYPT_SALT_ROUNDS = 10

// ============================================
// CUSTOMER
// ============================================
export const CUSTOMER = {
    REGISTRATION_PREFIX: 'CUST',
    REGISTRATION_PAD_LENGTH: 4,
    SEQUENCE_NAME: 'customer_registration',
    FIELD_MAX_LENGTH: {
        REGISTRATION_NUMBER: 20,
        BUSINESS_REGISTRATION_NUMBER: 50,
        COMPANY: 150,
        NAME: 120,
        EMAIL: 254,
        PHONE: 30,
        POSTAL_CODE: 20,
        EXTERNAL_KEY: 191,
    },
} as const

// ============================================
// ROLE IDs (Fixed UUIDs for seeding)
// ============================================
export const ROLE_ID = {
    ADMIN: '019bc01c-0bcc-744f-83e0-5643f68d4380',
    SALES: '019bc01c-0bd3-734b-954f-ea56329f51aa',
    WAREHOUSE: '019bc01c-0bd3-734b-954f-ec5eb62c1d44',
    CUSTOMER_CREATOR: '019bc01c-0bd3-734b-954f-f1c82c5b73bf',
    CUSTOMER_APPROVER: '019bc01c-0bd4-744f-8a5f-51ff05f533c3',
} as const

// ============================================
// ROLE
// ============================================
export const ROLE = {
    FIELD_MAX_LENGTH: {
        NAME: 50,
    },
} as const


// ============================================
// ACCOUNT
// ============================================
export const ACCOUNT = {
    TYPE: {
        INTERNAL: 'INTERNAL',
        EXTERNAL: 'EXTERNAL',
    },
    PROTECTED_EMAIL: {
        ADMIN: 'admin@gmail.com',
    },
    FIELD_MAX_LENGTH: {
        EMAIL: 254,
    },
} as const

export type AccountType = typeof ACCOUNT.TYPE[keyof typeof ACCOUNT.TYPE]

// ============================================
// PERMISSION
// ============================================
export const PERMISSION = {
    AUDIENCE: {
        INTERNAL: ACCOUNT.TYPE.INTERNAL,
        EXTERNAL: ACCOUNT.TYPE.EXTERNAL,
        BOTH: 'BOTH',
    },
    ME_VIEW: {
        FLAT: 'flat',
        TREE: 'tree',
        BOTH: 'both',
    },
    CHECK_MODE: {
        ALL: 'all',
        ANY: 'any',
    },
} as const

export type PermissionAudienceType =
    typeof PERMISSION.AUDIENCE[keyof typeof PERMISSION.AUDIENCE]
export type PermissionMeViewType =
    typeof PERMISSION.ME_VIEW[keyof typeof PERMISSION.ME_VIEW]
export type PermissionCheckModeType =
    typeof PERMISSION.CHECK_MODE[keyof typeof PERMISSION.CHECK_MODE]

// ============================================
// STATUS
// ============================================
export const STATUS = {
    ACTIVE: 'ACTIVE',
    INACTIVE: 'INACTIVE',
} as const

export type StatusType = (typeof STATUS)[keyof typeof STATUS]

// ============================================
// SOFT DELETE
// ============================================
export const SOFT_DELETE = {
    MARKER: '__del__',
    BULK_MAX_IDS: 100,
    SCOPE: {
        ACTIVE: 'active',
        DELETED: 'deleted',
        ALL: 'all',
    },
} as const

// ============================================
// PROJECT
// ============================================
export const PROJECT = {
    CODE_PREFIX: 'PRJ',
    CODE_LENGTH: 13,         // PRJ-2026-0001
    CODE_PAD_LENGTH: 4,      // 0001
    SEQUENCE_NAME: 'project_code',
    FIELD_MAX_LENGTH: {
        CODE: 20,
        BSO_STATUS: 30,
    },
    // EO stores BSO business status as canonical enum values; BC raw labels stay in BC snapshot tables.
    BSO_STATUS: {
        IN_PROGRESS: 'IN_PROGRESS',
        COMPLETED: 'COMPLETED',
    },
} as const

export type ProjectBsoStatusType =
    typeof PROJECT.BSO_STATUS[keyof typeof PROJECT.BSO_STATUS]

// ============================================
// PRODUCT MASTER
// ============================================
export const PRODUCT_MASTER = {
    CATEGORY: {
        PANEL: 'PANEL',
        ACCESSORY: 'ACCESSORY',
    },
    FIELD_MAX_LENGTH: {
        CODE: 40,
    },
    STATUS: {
        DRAFT: 'DRAFT',
        PUBLISHED: 'PUBLISHED',
        INACTIVE: 'INACTIVE',
    },
    PANEL_TYPE: [
        'XS',
        'XS_WATERPROOF',
        'XS_L_SHAPE',
        'XS_T_SHAPE',
        'X3',
        'X3_WATERPROOF',
        'X3_L_SHAPE',
        'X3_T_SHAPE',
        'X2',
        'X2_WATERPROOF',
        'X2_L_SHAPE',
        'X2_T_SHAPE',
        'X1',
        'X1_WATERPROOF',
        'X1_L_SHAPE',
        'X1_T_SHAPE',
        'UL',
        'UL_WATERPROOF',
        'UL_L_SHAPE',
        'UL_T_SHAPE',
    ],
    PANEL_PREFIX: {
        XS: 'PX',
        XS_WATERPROOF: 'PW',
        XS_L_SHAPE: 'PL',
        XS_T_SHAPE: 'PT',
        X3: 'ZX',
        X3_WATERPROOF: 'ZW',
        X3_L_SHAPE: 'ZL',
        X3_T_SHAPE: 'ZT',
        X2: 'YX',
        X2_WATERPROOF: 'YW',
        X2_L_SHAPE: 'YL',
        X2_T_SHAPE: 'YT',
        X1: 'XX',
        X1_WATERPROOF: 'XW',
        X1_L_SHAPE: 'XL',
        X1_T_SHAPE: 'XT',
        UL: 'UX',
        UL_WATERPROOF: 'UW',
        UL_L_SHAPE: 'UL',
        UL_T_SHAPE: 'UT',
    },
    WIRE_TYPE: {
        WIRED: 'WIRED',
        NON_WIRE: 'NON_WIRE',
        NON_WIRE_V: 'NON_WIRE_V',
        V_SHAPE: 'V_SHAPE',
        TWELVE: 'TWELVE',
        REAR: 'REAR',
        NON_WIRE_V_GROOVE: 'NON_WIRE_V_GROOVE',
    },
    WIRED_CODE: ['00', '30', '45', '54', '60'],
    ACCESSORY_CODE_PREFIX: '2',
    ACCESSORY_SEQUENCE_NAME: 'product_master_accessory',
    ACCESSORY_CODE_PAD_LENGTH: 7,
} as const

// Derived types for Product Master
export type ProductMasterCategoryType = typeof PRODUCT_MASTER.CATEGORY[keyof typeof PRODUCT_MASTER.CATEGORY]
export type ProductMasterStatusType = typeof PRODUCT_MASTER.STATUS[keyof typeof PRODUCT_MASTER.STATUS]
export type PanelTypeType = typeof PRODUCT_MASTER.PANEL_TYPE[number]
export type WireTypeType = typeof PRODUCT_MASTER.WIRE_TYPE[keyof typeof PRODUCT_MASTER.WIRE_TYPE]
export type WiredCodeType = typeof PRODUCT_MASTER.WIRED_CODE[number]

// ============================================
// TRUCK
// ============================================
export const TRUCK = {
    SIZE: {
        STANDARD: 'STANDARD',
        MEDIUM: 'MEDIUM',
        LARGE: 'LARGE',
    },
} as const

export type TruckSizeType = typeof TRUCK.SIZE[keyof typeof TRUCK.SIZE]

// ============================================
// ORDER
// ============================================
export const ORDER = {
    // Selected on create; persisted metadata never replays quantity multiplication or splitting on edit.
    CREATION_MODE: {
        COMBINE: 'COMBINE',
        REPEAT: 'REPEAT',
        SPLIT: 'SPLIT',
    },
    DELIVERY_PERIOD: {
        DAY: 'DAY',
        WEEK: 'WEEK',
        MONTH: 'MONTH',
    },
    // Bound batch size and combined item rows without limiting ordered piece quantities.
    LIMITS: {
        MAX_TRUCK_COUNT: 20,
        MAX_SPLIT_ORDERS: 20,
        MAX_ITEMS: 50,
    },
    /**
     * Confirm-only mapping error contract. The row cap limits response size,
     * not validation coverage or the all-item totals reported in the summary.
     */
    BSO_CONFIRM: {
        LINE_MAPPING_REQUIRED_CODE: 'ORDER_BSO_LINE_MAPPING_REQUIRED',
        UNMAPPED_ITEMS_LIMIT: 20,
    },
    // Final reference: base (25) + '-' (1) + environment (3) + full base36 ID (6).
    CUSTOMER_PO: {
        MAX_BASE_LENGTH: 25,
        MAX_NUMBER_LENGTH: 35,
        ENV_CODE_LENGTH: 3,
        ID_LENGTH: 6,
        SUFFIX_LENGTH: 9,
        MAX_ORDER_ID: 36 ** 6 - 1,
        ENV_CODES: ['DID', 'DMY', 'DSG', 'SID', 'SMY', 'SSG', 'PID', 'PMY', 'PSG'],
    },
    FULFILLMENT_METHOD: {
        DELIVERY: 'DELIVERY',
        SELF_COLLECTION: 'SELF_COLLECTION',
    },
    STATUS: {
        ORDER_CREATED: 'order_created',
        ORDER_REJECTED_BY_CUSTOMER: 'order_rejected_by_customer',
        ORDER_SENT: 'order_sent',
        ORDER_REJECTED_BY_ADMIN: 'order_rejected_by_admin',
        ORDER_CONFIRMED: 'order_confirmed',
        ORDER_CANCELLED: 'order_cancelled',
        ON_DELIVERY: 'on_delivery',
        DELIVERED: 'delivered',
    },
    EDITABLE_STATUSES: [
        'order_created',
        'order_rejected_by_customer',
        'order_rejected_by_admin',
    ],
    CODE_PREFIX: 'ORD',
    CODE_PAD_LENGTH: 6,
    SEQUENCE_NAME: 'order_code',
    ACTOR_ROLE: {
        CUSTOMER_CREATOR: "Customer Creator",
        CUSTOMER_APPROVER: "Customer Approver",
        ADMIN: "Admin",
    },
    ORDER_ITEM_STATUS: {
        PENDING: 'PENDING',
        FULFILLED: 'FULFILLED',
    },
} as const

export type OrderFulfillmentMethodType =
    typeof ORDER.FULFILLMENT_METHOD[keyof typeof ORDER.FULFILLMENT_METHOD]
export type OrderCreationModeType = typeof ORDER.CREATION_MODE[keyof typeof ORDER.CREATION_MODE]
export type OrderDeliveryPeriodType = typeof ORDER.DELIVERY_PERIOD[keyof typeof ORDER.DELIVERY_PERIOD]
export type OrderPoEnvCodeType = typeof ORDER.CUSTOMER_PO.ENV_CODES[number]
export type OrderStatusType = typeof ORDER.STATUS[keyof typeof ORDER.STATUS]
export type OrderActorRoleType = typeof ORDER.ACTOR_ROLE[keyof typeof ORDER.ACTOR_ROLE]
export type OrderItemStatusType = typeof ORDER.ORDER_ITEM_STATUS[keyof typeof ORDER.ORDER_ITEM_STATUS]

// ============================================
// ORDER LOG
// ============================================
export const ORDER_LOG_EVENT_TYPE = {
    ORDER_STATUS_CHANGED: 1,
    ORDER_ACTION: 2,
    REPLACEMENT_CLAIM_SUBMITTED: 21,
    REPLACEMENT_CLAIM_UNDER_REVIEW: 22,
    REPLACEMENT_CLAIM_APPROVED: 23,
    REPLACEMENT_CLAIM_REJECTED: 24,
} as const

export type OrderLogEventType =
    typeof ORDER_LOG_EVENT_TYPE[keyof typeof ORDER_LOG_EVENT_TYPE]

// ============================================
// ORDER REPLACEMENT CLAIM
// ============================================
export const ORDER_REPLACEMENT_CLAIM = {
    CODE_PREFIX: 'RPLC',
    TYPE: {
        PHYSICAL_REPLACEMENT: 'PHYSICAL_REPLACEMENT',
        CREDIT: 'CREDIT',
    },
    REASON_CODE: {
        PANEL: {
            CRACK_BROKEN_PANEL: 'CRACK_BROKEN_PANEL',
            SURFACE_FLATNESS: 'SURFACE_FLATNESS',
            CHIPPED_EDGES: 'CHIPPED_EDGES',
            POROUS_SURFACE: 'POROUS_SURFACE',
            STAINED_SURFACE: 'STAINED_SURFACE',
        },
        ACCESSORY: {
            TOO_COARSE: 'TOO_COARSE',
            NOT_STICKY: 'NOT_STICKY',
            SLOW_SETTING: 'SLOW_SETTING',
            OTHERS: 'OTHERS',
        },
    },
    REASON_LABEL: {
        CRACK_BROKEN_PANEL: 'Crack / Broken Panel',
        SURFACE_FLATNESS: 'Surface Flatness',
        CHIPPED_EDGES: 'Chipped Edges',
        POROUS_SURFACE: 'Porous Surface',
        STAINED_SURFACE: 'Stained Surface',
        TOO_COARSE: 'Too Coarse',
        NOT_STICKY: 'Not Sticky',
        SLOW_SETTING: 'Slow Setting',
        OTHERS: 'Others',
    },
    STATUS: {
        SUBMITTED: 'SUBMITTED',
        UNDER_REVIEW: 'UNDER_REVIEW',
        APPROVED: 'APPROVED',
        REJECTED: 'REJECTED',
        CANCELLED: 'CANCELLED',
    },
    REVIEW_ACTION: {
        UNDER_REVIEW: 'under_review',
        APPROVE: 'approve',
        REJECT: 'reject',
    },
} as const

export type OrderReplacementClaimTypeType =
    typeof ORDER_REPLACEMENT_CLAIM.TYPE[keyof typeof ORDER_REPLACEMENT_CLAIM.TYPE]
export type OrderReplacementClaimReasonCodeType =
    typeof ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL[keyof typeof ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL] |
    typeof ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY[keyof typeof ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY]
export type OrderReplacementClaimStatusType =
    typeof ORDER_REPLACEMENT_CLAIM.STATUS[keyof typeof ORDER_REPLACEMENT_CLAIM.STATUS]
export type OrderReplacementClaimReviewActionType =
    typeof ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION[keyof typeof ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION]

// ============================================
// SYSTEM SETTINGS
// ============================================
export const SYSTEM_SETTING = {
    VALUE_TYPE: {
        INT: 'INT',
        BOOL: 'BOOL',
        STRING: 'STRING',
    },
    KEY: {
        DELIVERY_LEAD_TIME_DAYS: 'delivery.leadTimeDays',
        DELIVERY_BLACKOUT_VALIDATION_ENABLED: 'delivery.blackoutValidationEnabled',
        COLLECTION_LEAD_TIME_DAYS: 'collection.leadTimeDays',
    },
} as const

export type SystemSettingValueType = typeof SYSTEM_SETTING.VALUE_TYPE[keyof typeof SYSTEM_SETTING.VALUE_TYPE]

// ============================================
// DELIVERY BLACKOUT
// ============================================
export const DELIVERY_BLACKOUT = {
    TYPE: {
        HOLIDAY: 'HOLIDAY',
        OPERATIONAL: 'OPERATIONAL',
    },
} as const

export type DeliveryBlackoutType = typeof DELIVERY_BLACKOUT.TYPE[keyof typeof DELIVERY_BLACKOUT.TYPE]

// ============================================
// USER GUIDE
// ============================================
export const USER_GUIDE = {
    FORMAT: {
        PDF: 'pdf',
        VIDEO: 'video',
        BOTH: 'both',
    },
    UPLOAD_CONTEXT: {
        PDF: 'user-guide:pdf',
        VIDEO: 'user-guide:video',
    },
} as const

export type UserGuideFormatType = typeof USER_GUIDE.FORMAT[keyof typeof USER_GUIDE.FORMAT]

// ============================================
// UPLOAD
// ============================================
export const UPLOAD = {
    STATUS: {
        PENDING: 'PENDING',
        CONFIRMED: 'CONFIRMED',
        DELETED: 'DELETED',
    },
    TEMP_PREFIX: 'temp/',
    PERMANENT_PREFIX: 'permanent/',
} as const

export type UploadStatusType = typeof UPLOAD.STATUS[keyof typeof UPLOAD.STATUS]

// ============================================
// ITEM
// ============================================
export const ITEM = {
    CODE_MAX_LENGTH: 40,
    PX_STANDARD_LENGTHS: [3000, 3300, 5200, 6000],
    CODE_SEGMENT_PAD: {
        THICKNESS: 3,
        DIAMETER: 2,
        HOLLOW: 2,
        WIDTH: 3,
        LENGTH: 4,
    },
    /**
     * Hard ceiling for any panel `lengthMm`.
     *
     * Derived from `CODE_SEGMENT_PAD.LENGTH = 4`: a length of 10000 needs five
     * characters and no longer fits its own slot in the item code. `padStart(4)`
     * does not truncate, so without this guard `generateItemCode` would emit a
     * code outside its own grammar.
     *
     * Every schema accepting a panel length must reference this rather than
     * hardcoding the number. `smallint unsigned` columns still allow 65535 — the
     * limit is the code format, not the column.
     */
    MAX_PANEL_LENGTH_MM: 9999,
    PANEL_CODE_PREFIX: {
        PX_STANDARD: 'PS',
        PX_CUSTOM: 'PC',
    },
    PANEL_PREFIX_BY_TYPE: {
        XS: { STANDARD: 'PS', CUSTOM: 'PC' },
        XS_WATERPROOF: { STANDARD: 'PW', CUSTOM: 'PW' },
        XS_L_SHAPE: { STANDARD: 'PL', CUSTOM: 'PL' },
        XS_T_SHAPE: { STANDARD: 'PT', CUSTOM: 'PT' },
        X3: { STANDARD: 'ZS', CUSTOM: 'ZC' },
        X3_WATERPROOF: { STANDARD: 'ZW', CUSTOM: 'ZW' },
        X3_L_SHAPE: { STANDARD: 'ZL', CUSTOM: 'ZL' },
        X3_T_SHAPE: { STANDARD: 'ZT', CUSTOM: 'ZT' },
        X2: { STANDARD: 'YS', CUSTOM: 'YC' },
        X2_WATERPROOF: { STANDARD: 'YW', CUSTOM: 'YW' },
        X2_L_SHAPE: { STANDARD: 'YL', CUSTOM: 'YL' },
        X2_T_SHAPE: { STANDARD: 'YT', CUSTOM: 'YT' },
        X1: { STANDARD: 'XS', CUSTOM: 'XC' },
        X1_WATERPROOF: { STANDARD: 'XW', CUSTOM: 'XW' },
        X1_L_SHAPE: { STANDARD: 'XL', CUSTOM: 'XL' },
        X1_T_SHAPE: { STANDARD: 'XT', CUSTOM: 'XT' },
        UL: { STANDARD: 'US', CUSTOM: 'UC' },
        UL_WATERPROOF: { STANDARD: 'UW', CUSTOM: 'UW' },
        UL_L_SHAPE: { STANDARD: 'UL', CUSTOM: 'UL' },
        UL_T_SHAPE: { STANDARD: 'UT', CUSTOM: 'UT' },
    },
} as const

// ============================================
// QR BUNDLE
// ============================================
export const QR_BUNDLE = {
    STATUS: {
        QR_GENERATED: 'QR_GENERATED',
        IN_STOCK: 'IN_STOCK',
        STOCK_OUT: 'STOCK_OUT',
        INVALID: 'INVALID',
    },
    // Preferred automatic division targets, not minimum Create QR validation.
    MIN_PCS_PER_BUNDLE_BY_THICKNESS_MM: {
        75: 5,
        90: 4,
        100: 4,
        125: 2,
        150: 2,
        200: 2,
    },
    MAX_PCS_PER_BUNDLE_BY_THICKNESS_MM: {
        75: 8,
        90: 6,
        100: 6,
        125: 5,
        150: 4,
        200: 3,
    },
    MIN_LENGTH_MM_FOR_THICKNESS_CAP: 500,
    BUNDLE_CODE_MAX_SEQUENCE: 9999,
    BATCH_CODE_PREFIX: 'BATCH',
    BATCH_SEQUENCE_NAME: 'batch_code',
    BATCH_SEQUENCE_PAD_LENGTH: 4,
    BUNDLE_SEQUENCE_NAME: 'bundle_code',
    BUNDLE_SEQUENCE_PAD_LENGTH: 4,
} as const

export type QrBundleStatusType = typeof QR_BUNDLE.STATUS[keyof typeof QR_BUNDLE.STATUS]

/**
 * Return the preferred automatic bundle minimum for a configured thickness.
 * This is a planning target, not a lower bound for real QR creation; unknown thickness returns null.
 */
export const getQrBundleMinPcsByThickness = (
    thicknessMm: number | null | undefined
): number | null => {
    if (thicknessMm == null) return null

    return (QR_BUNDLE.MIN_PCS_PER_BUNDLE_BY_THICKNESS_MM as Record<number, number>)[thicknessMm] ?? null
}

/**
 * Return the configured thickness cap, or null when no cap is configured.
 * Callers apply length exemptions separately; planning uses this range at every length.
 */
export const getQrBundleMaxPcsByThickness = (
    thicknessMm: number | null | undefined
): number | null => {
    if (thicknessMm == null) return null

    return (QR_BUNDLE.MAX_PCS_PER_BUNDLE_BY_THICKNESS_MM as Record<number, number>)[thicknessMm] ?? null
}

// ============================================
// PRODUCTION PLANNING PROTOTYPE
// ============================================
/** Opt-in response projections; omitting context preserves existing dropdown behavior. */
export const DROPDOWN_CONTEXT = {
    /** Real SO planning reads require confirmed orders; product lookup keeps its existing projection. */
    PRODUCTION_PLANNING: 'PRODUCTION_PLANNING',
    /** Read-only SO prototype projection that permits any parent status. */
    PRODUCTION_PLANNING_PROTOTYPE: 'PRODUCTION_PLANNING_PROTOTYPE',
} as const

export type DropdownContextType = typeof DROPDOWN_CONTEXT[keyof typeof DROPDOWN_CONTEXT]

export const PRODUCTION_PLANNING = {
    // PM-supplied kg/m3 values. Waterproof and UL variants are unconfirmed.
    CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE: {
        XS: 2370,
        XS_L_SHAPE: 2370,
        XS_T_SHAPE: 2370,
        X1: 900,
        X1_L_SHAPE: 900,
        X1_T_SHAPE: 900,
        X2: 1300,
        X2_L_SHAPE: 1300,
        X2_T_SHAPE: 1300,
        X3: 1600,
        X3_L_SHAPE: 1600,
        X3_T_SHAPE: 1600,
    } as const satisfies Partial<Record<PanelTypeType, number>>,
} as const

/**
 * Return confirmed concrete density in kg/m3 by exact panel type, or null when unavailable.
 * Unknown variants must not inherit a base-family density or an Object prototype property.
 */
export const getProductionPlanningConcreteDensityKgPerM3 = (
    panelType: string | null | undefined
): number | null => {
    const densities = PRODUCTION_PLANNING.CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE
    if (panelType == null || !Object.prototype.hasOwnProperty.call(densities, panelType)) return null

    return densities[panelType as keyof typeof densities]
}

// ============================================
// REPACKING
// ============================================
export const REPACKING = {
    CODE_PREFIX: 'RPK',
    CODE_PAD_LENGTH: 4,
    SEQUENCE_NAME: 'repacking_code',
    RESULT_CLASSIFICATION: {
        REPACKING: 'REPACKING',
        RECUTTING: 'RECUTTING',
    },
} as const

export type RepackingResultClassificationType =
    typeof REPACKING.RESULT_CLASSIFICATION[keyof typeof REPACKING.RESULT_CLASSIFICATION]

// ============================================
// QR BATCH PROGRESS
// ============================================
export const QR_BATCH_PROGRESS_STATUS = {
    NOT_STARTED: 'NOT_STARTED',
    PARTIAL: 'PARTIAL',
    FULL: 'FULL',
    NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const

export const QR_BATCH_PROGRESS_STATUS_LABEL = {
    [QR_BATCH_PROGRESS_STATUS.NOT_STARTED]: 'Not Started',
    [QR_BATCH_PROGRESS_STATUS.PARTIAL]: 'Partial',
    [QR_BATCH_PROGRESS_STATUS.FULL]: 'Full',
    [QR_BATCH_PROGRESS_STATUS.NOT_APPLICABLE]: 'N/A',
} as const

export type QrBatchProgressStatusType =
    typeof QR_BATCH_PROGRESS_STATUS[keyof typeof QR_BATCH_PROGRESS_STATUS]
export type QrBatchProgressStatusLabelType =
    typeof QR_BATCH_PROGRESS_STATUS_LABEL[keyof typeof QR_BATCH_PROGRESS_STATUS_LABEL]

// ============================================
// QR BATCH EXPORT
// ============================================
export const QR_BATCH_EXPORT_STATUS = {
    PENDING: 'PENDING',
    PROCESSING: 'PROCESSING',
    READY: 'READY',
    FAILED: 'FAILED',
} as const

export type QrBatchExportStatusType =
    typeof QR_BATCH_EXPORT_STATUS[keyof typeof QR_BATCH_EXPORT_STATUS]

export const BC_PRODUCTION_ORDER_CREATE_STATUS = {
    /** QR Batch is committed locally and waiting for BC_PUSH_OUTBOX worker pickup. */
    PENDING: 1,
    /** Worker has claimed the outbox and is pushing/reading back BC data. */
    PROCESSING: 2,
    /** BC created the Released Production Order and QR Batch snapshot is updated. */
    SUCCESS: 3,
    /** BC create/readback failed; latest sanitized error is stored on QR Batch detail. */
    FAILED: 4,
} as const

/** Backend-owned labels returned to FE so FE does not duplicate status wording. */
export const BC_PRODUCTION_ORDER_CREATE_STATUS_LABEL = {
    [BC_PRODUCTION_ORDER_CREATE_STATUS.PENDING]: 'Pending',
    [BC_PRODUCTION_ORDER_CREATE_STATUS.PROCESSING]: 'Syncing',
    [BC_PRODUCTION_ORDER_CREATE_STATUS.SUCCESS]: 'Synced',
    [BC_PRODUCTION_ORDER_CREATE_STATUS.FAILED]: 'Failed',
} as const

export type BcProductionOrderCreateStatusType =
    typeof BC_PRODUCTION_ORDER_CREATE_STATUS[keyof typeof BC_PRODUCTION_ORDER_CREATE_STATUS]

/** Convert nullable tinyint status into the public QR Batch API label. */
export const getBcProductionOrderCreateStatusLabel = (
    status: BcProductionOrderCreateStatusType | null | undefined
) => (status == null ? null : BC_PRODUCTION_ORDER_CREATE_STATUS_LABEL[status] ?? null)

// ============================================
// QR LABEL PRINT
// ============================================
export const QR_LABEL_PRINT = {
    FILE_SUFFIX: '-labels',
    /**
     * Splits a panel bundle code into the two rows printed on a 40x20mm label.
     *
     * Anchored from the right on purpose: group 1 absorbs however many dimension
     * digits precede the length, so a change to any segment width cannot silently
     * shift the split point. The wire tail is matched generically
     * (`[A-Z][A-Z0-9]{1,2}`) rather than enumerated — the previous enumeration
     * listed only `W##`, `NV` and `N00`, so `V##`, `T##`, `F##` and `N0V` never
     * matched and printed as a clipped single row in production.
     *
     * Groups: 1 = prefix + dimensions, 2 = length + wire tail, 3 = `-NNNN` bundle
     * sequence (optional, appended to row 2).
     *
     * The worker (`qrBatchExport/artifact.ts`) and the mobile app
     * (`src/constants/panelCode.ts`) carry this same pattern. All three must stay
     * byte-identical — a bundle must not look different depending on which path
     * printed it.
     */
    DISPLAY_BUNDLE_CODE_PATTERN: /^([A-Z]{2}\d+?)(\d{4}[A-Z][A-Z0-9]{1,2})(-\d{4})?$/,
    /**
     * Expected length of group 1 — `prefix(2) + thickness(3) + diameter(2) +
     * hollow(2) + width(3)`, mirroring `ITEM.CODE_SEGMENT_PAD`. Used as a
     * cross-check: a match whose head is a different length means the shared
     * grammar has drifted.
     */
    DISPLAY_HEAD_LENGTH: 12,
    LABEL_SIZE_MM: {
        WIDTH: 40,
        HEIGHT: 20,
        MARGIN: 1.2,
    },
    LAYOUT: {
        GAP_MM: 1,
        QR_SIZE_MM: 16.5,
        ITEM_CODE_FONT_SIZE: 5,
        DATE_FONT_SIZE: 4.5,
        PCS_FONT_SIZE: 5.5,
        ITEM_CODE_LINE_1_TOP_MM: 1.5,
        ITEM_CODE_LINE_2_TOP_MM: 4.3,
        DATE_TOP_MM: 8,
        PCS_TOP_MM: 12,
        ITEM_CODE_HEIGHT_MM: 3,
    },
} as const

export const QR_BATCH_PRINT_MODE = {
    LABEL_PDF: 'label_pdf',
    EXISTING_PDF: 'existing_pdf',
} as const

export type QrBatchPrintModeType =
    typeof QR_BATCH_PRINT_MODE[keyof typeof QR_BATCH_PRINT_MODE]

export const QR_BATCH_PRINT_REQUEST_MODE = {
    SYNC: 'sync',
    ARTIFACT: 'artifact',
} as const

export type QrBatchPrintRequestModeType =
    typeof QR_BATCH_PRINT_REQUEST_MODE[keyof typeof QR_BATCH_PRINT_REQUEST_MODE]

// ============================================
// STOCK MOVEMENT
// ============================================
export const STOCK_MOVEMENT = {
    CODE_PREFIX: 'MOV',
    CODE_PAD_LENGTH: 5,
    SEQUENCE_NAME: 'stock_movement_code',
    TYPE: {
        IN: 'IN',
        OUT: 'OUT',
    },
    REF_TYPE: {
        BATCH: 'BATCH',
        ORDER_ITEM: 'ORDER_ITEM',
        MANUAL: 'MANUAL',
        REPACKING: 'REPACKING',
    },
    // Dummy refId for manual stock-out
    MANUAL_REF_ID: '00000000-0000-0000-0000-000000000000',
    MAX_BUNDLE_IDS_PER_REQUEST: 100,
    BACKFILL_DEFAULT_LIMIT: 100,
    BACKFILL_MAX_LIMIT: 500,
    MAX_QTY: 4294967295,
    FIELD_MAX_LENGTH: {
        MOVEMENT_CODE: 30,
        UNDO_REASON_CODE: 32,
        UNDO_NOTE: 255,
    },
    UNDO_REASON: {
        WRONG_ITEM_SCANNED: 'WRONG_ITEM_SCANNED',
        WRONG_QUANTITY: 'WRONG_QUANTITY',
        DUPLICATE_ENTRY: 'DUPLICATE_ENTRY',
        DELIVERY_CANCELLED: 'DELIVERY_CANCELLED',
        OTHER: 'OTHER',
    },
    UNDO_BLOCKER: {
        UNDO_PERMISSION_REQUIRED: 'UNDO_PERMISSION_REQUIRED',
        UNSUPPORTED_MOVEMENT: 'UNSUPPORTED_MOVEMENT',
        ALREADY_UNDONE: 'ALREADY_UNDONE',
        MOVEMENT_CODE_MISSING: 'MOVEMENT_CODE_MISSING',
        INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
        STOCK_LIMIT_EXCEEDED: 'STOCK_LIMIT_EXCEEDED',
        BUNDLE_DATA_MISMATCH: 'BUNDLE_DATA_MISMATCH',
        BUNDLE_STATUS_MISMATCH: 'BUNDLE_STATUS_MISMATCH',
        BC_UNDO_BLOCKED: 'BC_UNDO_BLOCKED',
        SUBSEQUENT_BC_UNDO_BLOCKED: 'SUBSEQUENT_BC_UNDO_BLOCKED',
    },
} as const

export type StockMovementType = typeof STOCK_MOVEMENT.TYPE[keyof typeof STOCK_MOVEMENT.TYPE]
export type StockMovementRefType = typeof STOCK_MOVEMENT.REF_TYPE[keyof typeof STOCK_MOVEMENT.REF_TYPE]
export type StockMovementUndoReasonType = typeof STOCK_MOVEMENT.UNDO_REASON[keyof typeof STOCK_MOVEMENT.UNDO_REASON]
export type StockMovementUndoBlockerType = typeof STOCK_MOVEMENT.UNDO_BLOCKER[keyof typeof STOCK_MOVEMENT.UNDO_BLOCKER]

// ============================================
// SCAN REPORT
// ============================================
export const SCAN_REPORT = {
    MAX_DATE_RANGE_MONTHS: 3,
    // Keep local midnights and the exclusive end boundary inside supported SQL years.
    MIN_DATE: '1001-01-01',
    MAX_DATE: '9998-12-31',
    DEFAULT_PAGE_SIZE: 10,
    MAX_PAGE_SIZE: 100,
    TIMEZONE_MAX_LENGTH: 100,
} as const

// ============================================
// STOCK REPORT
// ============================================
export const STOCK_REPORT = {
    MAX_DATE_RANGE_MONTHS: 3,
    // Reserve adjacent years for UTC conversion and the exclusive end boundary.
    MIN_DATE: '1001-01-01',
    MAX_DATE: '9998-12-31',
    DEFAULT_PAGE_SIZE: 10,
    MAX_PAGE_SIZE: 100,
    TIMEZONE_MAX_LENGTH: 100,
    PERCENTAGE_DECIMALS: 2,
} as const

// ============================================
// BUSINESS CENTRAL INTEGRATION OUTBOX
// ============================================
export const BC_INTEGRATION_OUTBOX = {
    FLOW_TYPE: {
        SO_STAGING: 'SO_STAGING',
        PRODUCTION_ENTRY: 'PRODUCTION_ENTRY',
        /** Generate QR flow that asks BC to create a Released Production Order. */
        PRODUCTION_ORDER_CREATE: 'PRODUCTION_ORDER_CREATE',
    },
    SOURCE_TYPE: {
        ORDER: 'ORDER',
        ORDER_ITEM: 'ORDER_ITEM',
        QR_BATCH: 'QR_BATCH',
        STOCK_MOVEMENT: 'STOCK_MOVEMENT',
    },
    STATUS: {
        PENDING: 'PENDING',
        PROCESSING: 'PROCESSING',
        SUCCESS: 'SUCCESS',
        FAILED: 'FAILED',
        RETRY_SCHEDULED: 'RETRY_SCHEDULED',
        CANCELLED: 'CANCELLED',
    },
} as const

export type BcIntegrationOutboxFlowType =
    typeof BC_INTEGRATION_OUTBOX.FLOW_TYPE[keyof typeof BC_INTEGRATION_OUTBOX.FLOW_TYPE]
export type BcIntegrationOutboxSourceType =
    typeof BC_INTEGRATION_OUTBOX.SOURCE_TYPE[keyof typeof BC_INTEGRATION_OUTBOX.SOURCE_TYPE]
export type BcIntegrationOutboxStatusType =
    typeof BC_INTEGRATION_OUTBOX.STATUS[keyof typeof BC_INTEGRATION_OUTBOX.STATUS]

// ============================================
// BUSINESS CENTRAL INTEGRATION RUNS
// ============================================
export const BC_INTEGRATION_RUN = {
    DIRECTION: {
        BC_TO_EORDERING: 'BC_TO_EORDERING',
        EORDERING_TO_BC: 'EORDERING_TO_BC',
    },
    DOMAIN: {
        CUSTOMER: 'CUSTOMER',
        ITEM: 'ITEM',
        BLANKET_SALES_ORDER: 'BLANKET_SALES_ORDER',
        PRODUCTION_ORDER: 'PRODUCTION_ORDER',
        INVENTORY_BALANCE: 'INVENTORY_BALANCE',
        RESOURCE: 'RESOURCE',
        SO_STAGING: 'SO_STAGING',
        PRODUCTION_ENTRY: 'PRODUCTION_ENTRY',
        SYSTEM: 'SYSTEM',
    },
    ACTION: {
        PULL: 'PULL',
        IMPORT: 'IMPORT',
        PUSH: 'PUSH',
    },
    TRIGGER_TYPE: {
        MANUAL: 'MANUAL',
        SCHEDULED: 'SCHEDULED',
        EVENT: 'EVENT',
        RETRY: 'RETRY',
    },
    STATUS: {
        PENDING: 'PENDING',
        PROCESSING: 'PROCESSING',
        SUCCESS: 'SUCCESS',
        PARTIAL_SUCCESS: 'PARTIAL_SUCCESS',
        FAILED: 'FAILED',
        RETRY_SCHEDULED: 'RETRY_SCHEDULED',
        CANCELLED: 'CANCELLED',
    },
    SEARCH_FIELD: {
        ALL: 'ALL',
        RUN_ID: 'RUN_ID',
        SOURCE_ID: 'SOURCE_ID',
        REFERENCE_ID: 'REFERENCE_ID',
        QUEUE_JOB_ID: 'QUEUE_JOB_ID',
        ERROR: 'ERROR',
    },
    REFERENCE_TYPE: {
        OUTBOX: 'OUTBOX',
        IMPORT_BATCH: 'IMPORT_BATCH',
    },
    SOURCE_TYPE: {
        ORDER: 'ORDER',
        QR_BATCH: 'QR_BATCH',
        STOCK_MOVEMENT: 'STOCK_MOVEMENT',
    },
} as const

export type BcIntegrationRunDirectionType =
    typeof BC_INTEGRATION_RUN.DIRECTION[keyof typeof BC_INTEGRATION_RUN.DIRECTION]
export type BcIntegrationRunDomainType =
    typeof BC_INTEGRATION_RUN.DOMAIN[keyof typeof BC_INTEGRATION_RUN.DOMAIN]
export type BcIntegrationRunActionType =
    typeof BC_INTEGRATION_RUN.ACTION[keyof typeof BC_INTEGRATION_RUN.ACTION]
export type BcIntegrationRunTriggerType =
    typeof BC_INTEGRATION_RUN.TRIGGER_TYPE[keyof typeof BC_INTEGRATION_RUN.TRIGGER_TYPE]
export type BcIntegrationRunStatusType =
    typeof BC_INTEGRATION_RUN.STATUS[keyof typeof BC_INTEGRATION_RUN.STATUS]
export type BcIntegrationRunSearchFieldType =
    typeof BC_INTEGRATION_RUN.SEARCH_FIELD[keyof typeof BC_INTEGRATION_RUN.SEARCH_FIELD]
export type BcIntegrationRunReferenceType =
    typeof BC_INTEGRATION_RUN.REFERENCE_TYPE[keyof typeof BC_INTEGRATION_RUN.REFERENCE_TYPE]
export type BcIntegrationRunSourceType =
    typeof BC_INTEGRATION_RUN.SOURCE_TYPE[keyof typeof BC_INTEGRATION_RUN.SOURCE_TYPE]

export const BC_SO_STAGING_ENTRY_LOG = {
    STATUS: {
        PENDING: 'PENDING',
        PROCESSING: 'PROCESSING',
        SUCCESS: 'SUCCESS',
        FAILED: 'FAILED',
    },
} as const

export type BcSoStagingEntryLogStatusType =
    typeof BC_SO_STAGING_ENTRY_LOG.STATUS[keyof typeof BC_SO_STAGING_ENTRY_LOG.STATUS]

// ============================================
// BUSINESS CENTRAL SYNC
// ============================================
export const BC_SYNC = {
    ENTITY_TYPE: {
        CUSTOMER: 'CUSTOMER',
        ITEM: 'ITEM',
        BLANKET_SALES_ORDER: 'BLANKET_SALES_ORDER',
        PRODUCTION_ORDER: 'PRODUCTION_ORDER',
        RESOURCE: 'RESOURCE',
    },
    STATUS: {
        SYNCED: 'SYNCED',
        MERGED: 'MERGED',
        CONFLICT: 'CONFLICT',
        FAILED: 'FAILED',
        SKIPPED: 'SKIPPED',
    },
    LOCAL_MATCH_STATUS: {
        MATCHED: 'MATCHED',
        UNMATCHED: 'UNMATCHED',
    },
    CUSTOMER_REASON_CODE: {
        CREATED: 'CUSTOMER_CREATED',
        UPDATED: 'CUSTOMER_UPDATED',
        MERGED_BY_REGISTRATION_NUMBER: 'MERGED_BY_REGISTRATION_NUMBER',
        COMPANY_DUPLICATE_SUFFIXED: 'COMPANY_DUPLICATE_SUFFIXED',
        REGISTRATION_NUMBER_CONFLICT: 'REGISTRATION_NUMBER_CONFLICT',
        INVALID_PAYLOAD: 'INVALID_PAYLOAD',
        MISSING_CUSTOMER_NO: 'MISSING_CUSTOMER_NO',
    },
    ITEM_REASON_CODE: {
        BC_ITEM_REFERENCE_UPSERTED: 'BC_ITEM_REFERENCE_UPSERTED',
        BC_ITEM_UOM_REFERENCE_UPSERTED: 'BC_ITEM_UOM_REFERENCE_UPSERTED',
        PRODUCT_MASTER_CREATED: 'PRODUCT_MASTER_CREATED',
        PRODUCT_MASTER_ADOPTED: 'PRODUCT_MASTER_ADOPTED',
        ITEM_CREATED: 'ITEM_CREATED',
        ITEM_ADOPTED: 'ITEM_ADOPTED',
        ACCESSORY_CREATED: 'ACCESSORY_CREATED',
        ACCESSORY_ADOPTED: 'ACCESSORY_ADOPTED',
        UNKNOWN_PANEL_PREFIX: 'UNKNOWN_PANEL_PREFIX',
        INVALID_PAYLOAD: 'INVALID_PAYLOAD',
        MISSING_ITEM_NO: 'MISSING_ITEM_NO',
        INVALID_ITEM_UOM_KEY: 'INVALID_ITEM_UOM_KEY',
        INVALID_DIMENSION: 'INVALID_DIMENSION',
        DIMENSION_OUT_OF_RANGE: 'DIMENSION_OUT_OF_RANGE',
        UNKNOWN_WIRE_TAIL: 'UNKNOWN_WIRE_TAIL',
        UNSUPPORTED_ITEM_CATEGORY: 'UNSUPPORTED_ITEM_CATEGORY',
        BC_CODE_DIMENSION_MISMATCH: 'BC_CODE_DIMENSION_MISMATCH',
        PRODUCT_MASTER_CONFLICT: 'PRODUCT_MASTER_CONFLICT',
        SOFT_DELETED_PRODUCT_MASTER: 'SOFT_DELETED_PRODUCT_MASTER',
        ITEM_CONFLICT: 'ITEM_CONFLICT',
        GROUP_ATTRIBUTE_MISMATCH: 'GROUP_ATTRIBUTE_MISMATCH',
    },
    EXTERNAL_KEY_PREFIX: {
        CUSTOMER: 'BC:CUSTOMER',
        PRODUCT: 'BC:PRODUCT',
        ITEM: 'BC:ITEM',
        BSO: 'BC:BSO',
    },
} as const

export type BcSyncEntityType = typeof BC_SYNC.ENTITY_TYPE[keyof typeof BC_SYNC.ENTITY_TYPE]
export type BcSyncStatusType = typeof BC_SYNC.STATUS[keyof typeof BC_SYNC.STATUS]
export type BcSyncLocalMatchStatusType =
    typeof BC_SYNC.LOCAL_MATCH_STATUS[keyof typeof BC_SYNC.LOCAL_MATCH_STATUS]
export type BcCustomerSyncReasonCodeType =
    typeof BC_SYNC.CUSTOMER_REASON_CODE[keyof typeof BC_SYNC.CUSTOMER_REASON_CODE]
export type BcItemSyncReasonCodeType =
    typeof BC_SYNC.ITEM_REASON_CODE[keyof typeof BC_SYNC.ITEM_REASON_CODE]

// ============================================
// REPORTS
// ============================================
export const REPORT = {
    CUSTOMER_COMPLAINT: {
        INCLUDED_STATUSES: [
            ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
            ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
            ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
            ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED,
        ],
        DEFAULT_CATEGORY: PRODUCT_MASTER.CATEGORY.PANEL,
        GRANULARITY: {
            DAILY: 'daily',
            WEEKLY: 'weekly',
            MONTHLY: 'monthly',
        },
        MAX_DATE_RANGE_MONTHS: 6,
        // Reserve adjacent calendar years for UTC, weekly, and monthly boundaries.
        MIN_DATE: '1001-01-01',
        MAX_DATE: '9998-12-31',
        TOP_PRODUCTS_LIMIT: 10,
        DETAIL_PAGE_SIZE: 10,
        PANEL_UOM: 'PCS',
    },
    CUSTOMER_ACTIVITY: {
        METRIC: {
            M2: 'm2',
            PIECES: 'pieces',
        },
        STATUS: {
            ACTIVE: 'ACTIVE',
            AT_RISK: 'AT_RISK',
        },
        DEFAULT_TOP_LIMIT: 10,
        DEFAULT_AT_RISK_DAYS: 30,
        MAX_TOP_LIMIT: 100,
        MAX_AT_RISK_DAYS: 365,
    },
    PRODUCT_CONTRIBUTION: {
        METRIC: {
            M2: 'm2',
            PIECES: 'pieces',
        },
        DEFAULT_TOP_LIMIT: 10,
        MAX_TOP_LIMIT: 100,
    },
    ORDER_VOLUME_TREND: {
        GRANULARITY: {
            DAILY: 'daily',
            WEEKLY: 'weekly',
            MONTHLY: 'monthly',
        },
        METRIC: {
            M2: 'm2',
            PIECES: 'pieces',
        },
        HISTORY_SORT_BY: {
            ORDER_CODE: 'orderCode',
            ORDER_DATE: 'orderDate',
            CUSTOMER_COMPANY: 'customerCompany',
            PROJECT_NAME: 'projectName',
            TOTAL_M2: 'totalM2',
            TOTAL_PIECES: 'totalPieces',
            STATUS: 'status',
            DELIVERY_START_DATE: 'deliveryStartDate',
            DELIVERY_END_DATE: 'deliveryEndDate',
        },
    },
} as const

export type CustomerComplaintStatusType =
    typeof REPORT.CUSTOMER_COMPLAINT.INCLUDED_STATUSES[number]
export type CustomerComplaintGranularityType =
    typeof REPORT.CUSTOMER_COMPLAINT.GRANULARITY[keyof typeof REPORT.CUSTOMER_COMPLAINT.GRANULARITY]
export type CustomerActivityMetricType =
    typeof REPORT.CUSTOMER_ACTIVITY.METRIC[keyof typeof REPORT.CUSTOMER_ACTIVITY.METRIC]
export type CustomerActivityStatusType =
    typeof REPORT.CUSTOMER_ACTIVITY.STATUS[keyof typeof REPORT.CUSTOMER_ACTIVITY.STATUS]
export type ProductContributionMetricType =
    typeof REPORT.PRODUCT_CONTRIBUTION.METRIC[keyof typeof REPORT.PRODUCT_CONTRIBUTION.METRIC]
export type OrderVolumeTrendGranularityType =
    typeof REPORT.ORDER_VOLUME_TREND.GRANULARITY[keyof typeof REPORT.ORDER_VOLUME_TREND.GRANULARITY]
export type OrderVolumeTrendMetricType =
    typeof REPORT.ORDER_VOLUME_TREND.METRIC[keyof typeof REPORT.ORDER_VOLUME_TREND.METRIC]

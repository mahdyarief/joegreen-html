"use strict";

// Approved Mireska contracts. A documented 200 shape does not activate a 503 scaffold.
const UUID = "019a3210-0000-7000-8000-000000000001";
const UINT = 4294967295;
const SAFE = Number.MAX_SAFE_INTEGER;
const text = (description, example, options = {}) => ({
    type: "string",
    nullable: false,
    description,
    example,
    ...options,
});
const uuid = (description) => text(description, UUID, { format: "uuid" });
const count = (description, example = 0, maximum = SAFE) => ({
    type: "integer",
    nullable: false,
    minimum: 0,
    maximum,
    description,
    example,
});
const object = (description, properties, options = {}) => ({
    type: "object",
    nullable: false,
    description,
    required: Object.keys(properties),
    properties,
    example: Object.fromEntries(
        Object.entries(properties).map(([key, value]) => [key, value.example]),
    ),
    ...options,
});
const ref = (name, description, example, options = {}) => ({
    type: "object",
    allOf: [{ $ref: `#/components/schemas/${name}` }],
    nullable: false,
    description,
    example,
    ...options,
});
const array = (description, items, options = {}) => ({
    type: "array",
    nullable: false,
    description,
    items,
    example: [],
    ...options,
});
const message = text(
    "Localized message; use stable codes for control flow.",
    "Data retrieved successfully",
);
const response = (description, data) => object(description, { message, data });
const paged = (description, record) =>
    object(description, {
        count: count(
            "Total matching records; unchanged for an out-of-range page.",
        ),
        records: array("Requested page; empty when no records match.", record, {
            maxItems: 100,
        }),
        page: {
            ...count("Requested page; default 1.", 1),
            minimum: 1,
            default: 1,
        },
        pageSize: {
            ...count("Page size; default 10, maximum 100.", 10, 100),
            minimum: 1,
            default: 10,
        },
        pageNum: count("Total pages; zero when count is zero."),
    });
const percentage = {
    type: "number",
    nullable: true,
    minimum: 0,
    maximum: 100,
    description:
        "Current stockInBundles / plannedBundles * 100, rounded to two decimal places; null for zero planned. Period summary uses combined totals, not average percentages.",
    example: 66.67,
};
const reportStatus = text(
    "ON_CHECKING while any Lane is open; FULL_STOCK_IN when all are COMPLETED; PARTIAL_STOCK_IN when all are closed with a validated gap.",
    "ON_CHECKING",
    {
        enum: ["ON_CHECKING", "FULL_STOCK_IN", "PARTIAL_STOCK_IN"],
    },
);
const bundleStatus = text(
    "Actual operational status; lookup does not guarantee action eligibility. QR_GENERATED does not promise an image/PDF.",
    "QR_GENERATED",
    {
        enum: ["QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID"],
    },
);
const progress = {
    plannedBundles: {
        ...count(
            "Original bundle total, including SO/WITHOUT_SO/EXTRA and validated gaps.",
            3,
            1000,
        ),
        minimum: 1,
    },
    plannedPcs: {
        ...count("Original PCS from saved allocations.", 24, 65535000),
        minimum: 1,
    },
    stockInBundles: count(
        "Unique bundles ever reaching IN; OUT/re-IN do not reduce/increase this milestone.",
        2,
        1000,
    ),
    stockInPcs: count("PCS of unique reached-IN bundles.", 16, 65535000),
    gapBundles: count(
        "Original planned minus reached-IN bundles; Lane validation freezes its gap.",
        1,
        1000,
    ),
    gapPcs: count(
        "Original planned minus reached-IN PCS; Lane validation freezes its gap.",
        8,
        65535000,
    ),
};
const reportIdentity = {
    id: uuid("Planning UUID."),
    code: text(
        "Saved monthly Planning number; unchanged by inventory actions.",
        "PP-2611-00001",
        { maxLength: 20 },
    ),
    productionDueDate: text(
        "Saved productionDueDate DATEONLY; no timezone conversion or historical progress cutoff.",
        "2026-11-25",
        { format: "date" },
    ),
    yardCode: text("Saved Yard code snapshot.", "M1", { maxLength: 20 }),
    salesOrderCount: count("Distinct Sales Orders in the Planning.", 1, 100),
    laneCount: { ...count("Saved physical Lane count.", 1, 100), minimum: 1 },
    completedLaneCount: count(
        "Lanes with every original bundle reaching IN.",
        0,
        100,
    ),
    notCompletedLaneCount: count(
        "Lanes irreversibly validated with a gap.",
        0,
        100,
    ),
};
const actor = ref(
    "RealPlanningActor",
    "Historical account metadata; null when unavailable, without fabricated labels.",
    null,
    { nullable: true },
);
const period =
    "Required dueDateFrom/dueDateTo YYYY-MM-DD, inclusive on productionDueDate, From <= To, maximum three calendar months with end-of-month clamping. Current progress for selected PROCESSED plans; no timezone, Yard, search or status filter.";

const lookup = object(
    "Authenticated Planning Bundle lookup; no extra permission guard. Required trimmed code query length 1..52. Invalid code 400, missing/Draft 404, inconsistent relations/binding safe 500; existing auth envelopes. One read; no Item repair or action side effects.",
    {
        id: uuid("Planning Bundle UUID, distinct from legacy QR Bundle."),
        bundleCode: text(
            "Persisted {itemCode}-{iteration}-{yymmdd}; Item Code <=40, daily per-Item iteration 1000..9999 captured in APP_TZ at Process. Retry/reprint reuses the issued code.",
            "PANEL-A-1000-261125",
            { maxLength: 52 },
        ),
        piecesCount: {
            ...count(
                "Trusted whole-bundle PCS; display UOM does not convert this quantity.",
                8,
                65535,
            ),
            minimum: 1,
        },
        status: bundleStatus,
        bcProdOrderNo: text(
            "Nullable BC PO on this bundle's own saved PO; not a movement prerequisite.",
            null,
            { nullable: true, maxLength: 20 },
        ),
        Item: object(
            "Source Item binding with saved identity/length; no current stock projection.",
            {
                id: uuid("Canonical Source.ItemId bound at Process."),
                itemCode: text("Saved Source Item Code.", "PANEL-A", {
                    maxLength: 40,
                }),
                lengthMm: {
                    ...count("Saved Source length in integer mm.", 3000, 65535),
                    minimum: 1,
                },
            },
        ),
        ProductMaster: object(
            "Saved product identity/code/name with nullable current display metadata.",
            {
                id: uuid(
                    "Saved Source.ProductMasterId; required even when current display metadata is unavailable.",
                ),
                category: text(
                    "Current category; null when current metadata is unavailable.",
                    "PANEL",
                    { nullable: true, enum: ["PANEL", "ACCESSORY", null] },
                ),
                code: text("Saved product code snapshot.", "PANEL", {
                    maxLength: 40,
                }),
                name: text(
                    "Saved product name snapshot.",
                    "Precast Wall Panel",
                    { maxLength: 150 },
                ),
                displaySpecification: text(
                    "Current display specification; not a historical snapshot.",
                    null,
                    { nullable: true },
                ),
                unitOfMeasure: text(
                    "Current display UOM; quantities remain PCS.",
                    null,
                    { nullable: true },
                ),
            },
        ),
        ProductionPlanning: object("Owning Processed Planning.", {
            id: uuid("Planning UUID."),
            code: reportIdentity.code,
            status: text(
                "Lookup never returns a Draft Planning.",
                "PROCESSED",
                { enum: ["PROCESSED"] },
            ),
        }),
        Lane: object(
            "Physical saved Lane resolved through PO Line, including EXTRA.",
            {
                id: uuid("Saved Planning Lane UUID, not master Lane ID."),
                laneCode: text("Saved Lane code snapshot.", "M1-01", {
                    maxLength: 20,
                }),
            },
        ),
    },
);
const historyRecord = object(
    "One new-ledger movement header/event, not one Bundle. No BC/Undo enrichment.",
    {
        id: {
            ...count(
                "Movement header ID as a checked JSON integer, never a raw DB numeric string.",
                101,
            ),
            minimum: 1,
        },
        movementCode: text(
            "Immutable MV-YYMM-NNNNN; shared monthly IN/OUT sequence in APP_TZ, five-digit minimum padding may grow.",
            "MV-2611-00001",
            { maxLength: 30 },
        ),
        ItemId: uuid("Item UUID required by the history query."),
        movementType: text("Movement direction.", "IN", {
            enum: ["IN", "OUT"],
        }),
        qty: { ...count("Positive whole PCS moved.", 8, UINT), minimum: 1 },
        qtyBefore: count(
            "Item balance immediately before this event.",
            10,
            UINT,
        ),
        qtyAfter: count("Item balance immediately after this event.", 18, UINT),
        refType: text(
            "Only Planning references are written in this delivery; Adjustment writers remain deferred.",
            "PRODUCTION_PLANNING",
            { enum: ["PRODUCTION_PLANNING"] },
        ),
        refId: uuid("Referenced Planning UUID."),
        refCode: reportIdentity.code,
        createdAt: text(
            "UTC event instant; render/filter the calendar date using requested IANA timezone.",
            "2026-11-25T03:00:00.000Z",
            { format: "date-time" },
        ),
        CreatedByAccount: actor,
    },
);
const successResult = object(
    "Known committed outcome; reason and reasonMessage are absent on SUCCESS.",
    {
        bundleId: uuid("Requested Planning Bundle UUID."),
        status: text("Committed success.", "SUCCESS", { enum: ["SUCCESS"] }),
    },
    { additionalProperties: false },
);
const failedResult = object(
    "Known failed/rolled-back outcome, never an uncertain commit or lost response.",
    {
        bundleId: {
            ...uuid("Requested Planning Bundle UUID."),
            example: "019a3210-0000-7000-8000-000000000002",
        },
        status: text("Known failure.", "FAILED", { enum: ["FAILED"] }),
        reason: text(
            "Shared stable catalogue. IN: NOT_FOUND, ALREADY_IN_STOCK, INVALID_STATUS, PLANNING_LANE_VALIDATED (preferred for resolved validated Lane), STOCK_LIMIT_EXCEEDED, SYSTEM_ERROR. OUT: NOT_FOUND, INVALID_STATUS, INSUFFICIENT_STOCK, SYSTEM_ERROR. BC_MAPPING_INCOMPLETE and BC_PC_UOM_MISSING are reserved and never emitted by current local-only flow.",
            "ALREADY_IN_STOCK",
            {
                enum: [
                    "NOT_FOUND",
                    "ALREADY_IN_STOCK",
                    "INVALID_STATUS",
                    "PLANNING_LANE_VALIDATED",
                    "INSUFFICIENT_STOCK",
                    "STOCK_LIMIT_EXCEEDED",
                    "SYSTEM_ERROR",
                    "BC_MAPPING_INCOMPLETE",
                    "BC_PC_UOM_MISSING",
                ],
            },
        ),
        reasonMessage: text(
            "Required localized EN/ID ordinary-stock explanation; display this rather than the reason code. No raw database errors.",
            "This bundle is already in stock.",
        ),
    },
    { additionalProperties: false },
);
const reportSource = object(
    "One PO Line/Source allocation on one saved Lane; saved labels/length, no bundle/file payload.",
    {
        id: uuid("PO Line UUID; not Source UUID."),
        ProductionPlanningSourceId: uuid(
            "Saved Source UUID; identity retained across Lane splits.",
        ),
        sourceType: text("Allocation ownership kind.", "SO", {
            enum: ["SO", "WITHOUT_SO", "EXTRA"],
        }),
        orderCode: text(
            "Saved SO reference; null for WITHOUT_SO/EXTRA.",
            "PRJ-2026-0001/2026/11/000101",
            { nullable: true },
        ),
        itemCode: text("Saved Item code snapshot.", "PANEL-A", {
            maxLength: 40,
        }),
        productName: text(
            "Saved product name snapshot.",
            "Precast Wall Panel",
            { maxLength: 150 },
        ),
        lengthMm: {
            ...count("Saved Source length in integer mm.", 3000, 65535),
            minimum: 1,
        },
        ...progress,
        returnedPcs: {
            ...count(
                "Null before Lane Validate and for non-SO; after Validate actual committed SO return = allocatedQty - stockInPcs, including zero.",
                8,
                UINT,
            ),
            nullable: true,
            example: null,
        },
    },
);
const validation = object(
    "Committed irreversible Lane validation; written atomically with gap and SO release.",
    {
        note: text(
            "Saved trimmed reason.",
            "Two bundles could not be produced.",
            { minLength: 1, maxLength: 1000 },
        ),
        validatedAt: text(
            "UTC validation instant.",
            "2026-11-25T03:00:00.000Z",
            { format: "date-time" },
        ),
        validatedBy: actor,
    },
    { nullable: true, example: null },
);
const reportLane = object(
    "Saved physical Lane progress. Gap is live before Validate and frozen afterward.",
    {
        id: uuid("Saved Planning Lane UUID; not master Lane ID."),
        laneCode: text("Saved Lane code snapshot.", "M1-01", { maxLength: 20 }),
        ...progress,
        reportStatus: text(
            "Zero/partial IN unvalidated = ON_CHECKING; all reached-IN = COMPLETED; gap Validate = NOT_COMPLETED.",
            "ON_CHECKING",
            { enum: ["ON_CHECKING", "COMPLETED", "NOT_COMPLETED"] },
        ),
        canValidate: {
            type: "boolean",
            nullable: false,
            description:
                "Actor has Validate permission, Lane unvalidated and 0 < stockInBundles < plannedBundles. Server rechecks under locks.",
            example: true,
        },
        returnedPcs: {
            ...count(
                "Null before Validate; committed total SO returns afterward, including zero; excludes non-SO gaps.",
                0,
                65535000,
            ),
            nullable: true,
            example: null,
        },
        validation,
        sources: array(
            "All allocation rows for this Lane; loaded with Detail, never fetched on expand. At most 1000 PO Lines across the whole Planning.",
            ref(
                "ProductionPlanReportSource",
                "Source allocation on this Lane.",
                reportSource.example,
            ),
            { minItems: 1, maxItems: 1000, example: [reportSource.example] },
        ),
    },
);
const reportListRecord = object(
    "Current stored progress for one Processed Planning; original denominators include validated gaps.",
    {
        ...reportIdentity,
        plannedBundles: progress.plannedBundles,
        stockInBundles: progress.stockInBundles,
        gapBundles: progress.gapBundles,
        percentageStockIn: percentage,
        reportStatus,
    },
);

module.exports = {
    PlanningInventoryLookupResponse: response(
        "GET /v1/inventory-bundles/lookup response; eligibility is rechecked at submit.",
        lookup,
    ),
    InventoryMovementHistoryRecord: historyRecord,
    InventoryMovementHistoryResponse: response(
        "GET /v1/inventory-movements 200 contract. Required ItemId UUID; optional trimmed search <=150 (empty disables), createdAt YYYY-MM-DD, timezone valid IANA (default APP_TZ), page >=1 default 1, pageSize 1..100 default 10. Sort createdAt DESC, id DESC; invalid query 422. Requires inventory.stock_movement.read.",
        paged(
            "Item-scoped new-ledger movement page.",
            ref(
                "InventoryMovementHistoryRecord",
                "One movement event.",
                historyRecord.example,
            ),
        ),
    ),
    InventoryMovementSubmitBody: object(
        "Shared POST stock-in/stock-out body. Only trusted server data supplies Item, PCS and ownership; invalid body 422. No automatic replay on timeout/uncertain commit.",
        {
            bundleIds: array(
                "1..100 unique valid Planning Bundle UUIDs; duplicate IDs rejected.",
                uuid("Planning Bundle UUID."),
                {
                    minItems: 1,
                    maxItems: 100,
                    uniqueItems: true,
                    example: [UUID],
                },
            ),
        },
    ),
    InventoryMovementSuccessResult: successResult,
    InventoryMovementFailedResult: failedResult,
    InventoryMovementSubmitResponse: response(
        "Approved HTTP 200 contract for both IN/OUT; may be partial/all failed. Per-Item transactions; one result per input in request order. Unknown commit outcomes are not fabricated FAILED results. Requires corresponding inventory.stock_movement.stock_in/stock_out permission.",
        object(
            "Known outcomes; total = successCount + failedCount = results.length.",
            {
                total: { ...count("Number requested.", 2, 100), minimum: 1 },
                successCount: count("Committed successful Bundles.", 1, 100),
                failedCount: count("Known failed Bundles.", 1, 100),
                results: array(
                    "Request-order results; SUCCESS omits both reason fields, FAILED requires both.",
                    {
                        type: "object",
                        nullable: false,
                        oneOf: [
                            {
                                $ref: "#/components/schemas/InventoryMovementSuccessResult",
                            },
                            {
                                $ref: "#/components/schemas/InventoryMovementFailedResult",
                            },
                        ],
                        description: "Exactly one success/failure shape.",
                        example: successResult.example,
                    },
                    {
                        minItems: 1,
                        maxItems: 100,
                        example: [successResult.example, failedResult.example],
                    },
                ),
            },
        ),
    ),
    ProductionPlanReportSummaryResponse: response(
        `GET /v1/production-plan-reports/summary 200 contract. ${period} Internal audience, inventory.production_plan_report.read. Empty period: all counts zero, percentage null. Independent live read from List.`,
        object(
            "Exactly four period cards from combined stored Planning totals.",
            {
                plannedBundles: count(
                    "Combined original bundles, including validated gaps.",
                    3,
                ),
                stockInBundles: count("Combined unique reached-IN bundles.", 2),
                gapBundles: count(
                    "Combined planned minus reached-IN bundles.",
                    1,
                ),
                percentageStockIn: percentage,
            },
            { additionalProperties: false },
        ),
    ),
    ProductionPlanReportListRecord: reportListRecord,
    ProductionPlanReportListResponse: response(
        `GET /v1/production-plan-reports 200 contract. ${period} Internal audience, inventory.production_plan_report.read. page/pageSize defaults 1/10; maximum pageSize 100; safe OFFSET required. Ordered productionDueDate DESC, id DESC.`,
        paged(
            "Current progress page; no shared snapshot promise with Summary.",
            ref(
                "ProductionPlanReportListRecord",
                "One Processed Planning.",
                reportListRecord.example,
            ),
        ),
    ),
    ProductionPlanReportSource: reportSource,
    ProductionPlanReportLane: reportLane,
    ProductionPlanReportDetailResponse: response(
        "Approved GET /v1/production-plan-reports/:id 200 contract; Planning UUID, no query/body. Internal audience, inventory.production_plan_report.read. One bounded coherent snapshot, no fetch on expand/local pagination. No OUT counters, QR/files, movements or full Bundle arrays.",
        object(
            "Entire report snapshot; original header totalBundles/totalPcs map to planned fields.",
            {
                ...reportIdentity,
                ...progress,
                percentageStockIn: percentage,
                reportStatus,
                lanes: array(
                    "All saved Lanes, maximum 100; source identities maximum 100 and physical Bundles maximum 1000 across the entire Planning. Overflow fails, never truncates.",
                    ref(
                        "ProductionPlanReportLane",
                        "Saved Lane and its Sources.",
                        reportLane.example,
                    ),
                    {
                        minItems: 1,
                        maxItems: 100,
                        example: [reportLane.example],
                    },
                ),
            },
        ),
    ),
    ProductionPlanReportValidateBody: object(
        "POST /v1/production-plan-reports/:id/lanes/:laneId/validate. Both path IDs UUIDs (saved Lane). No query. Internal audience, inventory.production_plan_report.validate (implies report Read only). Invalid input 422; no automatic POST retry on lost response.",
        {
            note: text(
                "Required trimmed nonblank reason; actor does not supply returned quantity.",
                "Two bundles could not be produced.",
                { minLength: 1, maxLength: 1000 },
            ),
            expectedStockInBundles: {
                ...count(
                    "Displayed reached-IN count for stale-view comparison with authoritative locked progress; not a trusted movement/return quantity.",
                    2,
                    1000,
                ),
                minimum: 1,
            },
        },
    ),
    ProductionPlanReportValidateResponse: object(
        "HTTP 200 message only, after commit. Refetch saved Detail; a failed GET refresh does not undo successful Validate. Lost POST response remains unconfirmed; never blindly replay.",
        {
            message: { ...message, example: "Data updated successfully" },
        },
        { additionalProperties: false },
    ),
    ProductionPlanReportErrorResponse: object(
        "Report 404/409 envelope. After target resolution and locks conflict precedence: Already Validated, Completed, No Stock In, Expected Changed. Empty List/Summary are 200. Existing 401/403/422 envelopes apply; invalid stored data/SO release uses safe 500 PlanningDataInconsistent with rollback, not a fabricated conflict or raw DB exception.",
        {
            message: text(
                "Localized EN/ID explanation.",
                "This Lane has already been validated.",
            ),
            code: text(
                "Stable report category; 404 NOT_FOUND includes missing/non-Processed Planning or foreign Lane. Remaining codes are 409.",
                "PLAN_REPORT_LANE_ALREADY_VALIDATED",
                {
                    enum: [
                        "PLAN_REPORT_NOT_FOUND",
                        "PLAN_REPORT_LANE_ALREADY_VALIDATED",
                        "PLAN_REPORT_LANE_COMPLETED",
                        "PLAN_REPORT_LANE_NO_STOCK_IN",
                        "PLAN_REPORT_PROGRESS_CHANGED",
                    ],
                },
            ),
        },
    ),
};

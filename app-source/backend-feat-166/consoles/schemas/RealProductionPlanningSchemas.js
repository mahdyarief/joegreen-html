"use strict";

// Complete field metadata for the real local module. QR/Stock schemas remain separate.
module.exports = {
    RealPlanningActor: {
        type: "object",
        required: ["id", "fullName"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Actor record.",
                example: "019a3210-0000-7000-8000-000000000083",
            },
            fullName: {
                type: "string",
                nullable: false,
                maxLength: 120,
                description:
                    "Current actor display name; absence of the actor projection does not remove planning history.",
                example: "Production Admin",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Actor.",
        example: {
            id: "019a3210-0000-7000-8000-000000000083",
            fullName: "Production Admin",
        },
    },
    RealPlanningProject: {
        type: "object",
        required: ["id", "code", "name"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Project record.",
                example: "019a3210-0000-7000-8000-000000000081",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PRJ-2026-0001",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Current business display name of this referenced entity.",
                example: "Example Project",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Project.",
        example: {
            id: "019a3210-0000-7000-8000-000000000081",
            code: "PRJ-2026-0001",
            name: "Example Project",
        },
    },
    RealPlanningCustomer: {
        type: "object",
        required: ["id", "company"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Customer record.",
                example: "019a3210-0000-7000-8000-000000000082",
            },
            company: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Customer company name used for the Company Name display.",
                example: "Example Construction",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Customer.",
        example: {
            id: "019a3210-0000-7000-8000-000000000082",
            company: "Example Construction",
        },
    },
    RealPlanningYardOption: {
        type: "object",
        required: ["id", "code", "name"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this YardOption record.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "M1",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Current business display name of this referenced entity.",
                example: "Main Yard",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Yard Option.",
        example: {
            id: "019a3210-0000-7000-8000-000000000002",
            code: "M1",
            name: "Main Yard",
        },
    },
    RealPlanningHistoricalYardOption: {
        type: "object",
        required: ["id", "code"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "UUID identifying this HistoricalYardOption record.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "M1",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Historical Yard Option.",
        example: {
            id: "019a3210-0000-7000-8000-000000000002",
            code: "M1",
        },
    },
    RealPlanningLaneOption: {
        type: "object",
        required: [
            "BcResourceId",
            "no",
            "name",
            "laneStatus",
            "capacityMm",
            "disabledReason",
        ],
        properties: {
            BcResourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Retained local BC Resource UUID identifying the physical Lane; not a Yard configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
            },
            no: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Physical Resource/Lane code from the local Resource mirror.",
                example: "M1-01",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 100,
                description:
                    "Current business display name of this referenced entity.",
                example: "Main Yard",
            },
            laneStatus: {
                type: "string",
                enum: ["CONFIGURED", "NEW", "NEEDS_CONFIGURATION"],
                nullable: false,
                description:
                    "Derived configuration/availability classification. Returning Lanes require configuration again.",
                example: "CONFIGURED",
            },
            capacityMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 9999999,
                description:
                    "Individual Lane capacity in integer millimeters; null when the current Lane is not ready.",
                example: 100000,
            },
            disabledReason: {
                type: "string",
                nullable: true,
                description:
                    "Localized reason the Lane cannot be selected. Null for a valid CONFIGURED option.",
                example: null,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Lane Option.",
        example: {
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            no: "M1-01",
            name: "Main Yard",
            laneStatus: "CONFIGURED",
            capacityMm: 100000,
            disabledReason: null,
        },
    },
    RealPlanningLaneOptions: {
        type: "object",
        required: ["YardConfigurationId", "code", "name", "lanes"],
        properties: {
            YardConfigurationId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Yard Configuration UUID. Never substitute a Yard Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "M1",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Current business display name of this referenced entity.",
                example: "Main Yard",
            },
            lanes: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningLaneOption",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Lane Options.",
                    example: {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M1-01",
                        name: "Main Yard",
                        laneStatus: "CONFIGURED",
                        capacityMm: 100000,
                        disabledReason: null,
                    },
                },
                maxItems: 1000,
                nullable: false,
                description:
                    "Physical Lane options, selections or saved placements scoped to this planning's single Yard.",
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M1-01",
                        name: "Main Yard",
                        laneStatus: "CONFIGURED",
                        capacityMm: 100000,
                        disabledReason: null,
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Lane Options.",
        example: {
            YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
            code: "M1",
            name: "Main Yard",
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    no: "M1-01",
                    name: "Main Yard",
                    laneStatus: "CONFIGURED",
                    capacityMm: 100000,
                    disabledReason: null,
                },
            ],
        },
    },
    RealPlanningMutation: {
        type: "object",
        required: ["id", "code", "status", "version"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Mutation record.",
                example: "019a3210-0000-7000-8000-000000000001",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PP-2611-00001",
            },
            status: {
                type: "string",
                enum: ["DRAFT", "PROCESSED"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "DRAFT",
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Mutation.",
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "PP-2611-00001",
            status: "DRAFT",
            version: 3,
        },
    },
    RealPlanningListRecord: {
        type: "object",
        required: [
            "id",
            "code",
            "status",
            "version",
            "productionDueDate",
            "sourceCategory",
            "salesOrderCount",
            "yardCode",
            "laneCount",
            "totalPcs",
            "totalBundles",
            "concreteVolumeM3",
            "volumeState",
            "CreatedByAccount",
            "permissions",
            "stockInBundles",
        ],
        properties: {
            stockInBundles: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 1000,
                description:
                    "Unique bundles ever reaching Stock In; zero in Draft. OUT/re-IN do not reverse or double count. Use original totalBundles including validated gaps as denominator.",
                example: 0,
            },
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this ListRecord record.",
                example: "019a3210-0000-7000-8000-000000000001",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PP-2611-00001",
            },
            status: {
                type: "string",
                enum: ["DRAFT", "PROCESSED"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "DRAFT",
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
            productionDueDate: {
                type: "string",
                format: "date",
                example: "2026-11-25",
                nullable: false,
                description:
                    "Production date as YYYY-MM-DD without timezone conversion. Required for Draft and Process; valid past/future dates are allowed.",
            },
            sourceCategory: {
                type: "string",
                enum: [
                    "SALES_ORDER_ONLY",
                    "SALES_ORDER_CUSTOM",
                    "WITHOUT_SALES_ORDER",
                ],
                nullable: false,
                description:
                    "Server-derived source mix; independent of planning status or operational stock/BC progress.",
                example: "WITHOUT_SALES_ORDER",
            },
            salesOrderCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 100,
                description:
                    "Number of distinct Sales Orders referenced by this planning, not source-line count.",
                example: 0,
            },
            yardCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Accepted historical Yard code from the saved planning header.",
                example: "M1",
            },
            laneCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 100,
                description:
                    "Number of physical Lanes with saved allocation; unused selections are excluded.",
                example: 1,
            },
            totalPcs: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535000,
                description:
                    "Total PCS across SO, WITHOUT_SO and EXTRA sources in this planning.",
                example: 8,
            },
            totalBundles: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 1000,
                description:
                    "Count of individual physical bundles, including Extra; not grouped bundle rows.",
                example: 2,
            },
            concreteVolumeM3: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,10}\\.\\d{6}$",
                example: "0.456000",
                description:
                    "Exact DECIMAL(16,6) string, HALF_UP once per source; null differs from zero.",
            },
            volumeState: {
                type: "string",
                enum: ["COMPLETE", "PARTIAL"],
                nullable: false,
                description:
                    "COMPLETE requires confirmed, calculable source inputs. Estimated/unavailable inputs make volume PARTIAL and prevent Process.",
                example: "COMPLETE",
            },
            CreatedByAccount: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningActor",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current creator projection. Null if the retained account's display data is unavailable.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000083",
                    fullName: "Production Admin",
                },
            },
            permissions: {
                type: "object",
                required: ["canEdit", "canDelete"],
                properties: {
                    canEdit: {
                        type: "boolean",
                        nullable: false,
                        description:
                            "True only for DRAFT with planning update permission; not a guarantee that saved calculations remain valid.",
                        example: false,
                    },
                    canDelete: {
                        type: "boolean",
                        nullable: false,
                        description:
                            "True only for DRAFT with planning delete permission.",
                        example: false,
                    },
                },
                nullable: false,
                description:
                    "BE action hints derived from status and user permissions; mutations independently enforce authorization and version.",
                example: {
                    canEdit: false,
                    canDelete: false,
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning List Record.",
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "PP-2611-00001",
            status: "DRAFT",
            version: 3,
            productionDueDate: "2026-11-25",
            sourceCategory: "WITHOUT_SALES_ORDER",
            salesOrderCount: 0,
            yardCode: "M1",
            laneCount: 1,
            totalPcs: 8,
            totalBundles: 2,
            stockInBundles: 0,
            concreteVolumeM3: "0.456000",
            volumeState: "COMPLETE",
            CreatedByAccount: {
                id: "019a3210-0000-7000-8000-000000000083",
                fullName: "Production Admin",
            },
            permissions: {
                canEdit: false,
                canDelete: false,
            },
        },
    },
    RealPlanningSavedSource: {
        type: "object",
        required: [
            "id",
            "sourceType",
            "OrderId",
            "OrderItemId",
            "ProductMasterId",
            "productCodeSnapshot",
            "itemCodeSnapshot",
            "productNameSnapshot",
            "lengthMm",
            "plannedQty",
            "thicknessMm",
            "diameterMm",
            "minPcsPerBundle",
            "maxPcsPerBundle",
            "widthMm",
            "dryWeightPerM2",
            "densityUsedKgPerM3",
            "isDensityEstimated",
            "concreteVolumeM3",
            "orderCode",
            "customerPoNumber",
            "displayOrder",
            "Project",
            "Customer",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this SavedSource record.",
                example: "019a3210-0000-7000-8000-000000000011",
            },
            sourceType: {
                type: "string",
                enum: ["SO", "WITHOUT_SO", "EXTRA"],
                nullable: false,
                description:
                    "Demand ownership: SO consumes only its own SO-line remaining on Process; WITHOUT_SO/EXTRA do not consume SO remaining.",
                example: "WITHOUT_SO",
            },
            OrderId: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Existing numeric Sales Order header ID; required for SO sources and null for custom/Extra sources.",
                example: null,
            },
            OrderItemId: {
                type: "string",
                format: "uuid",
                nullable: true,
                description:
                    "Saved Sales Order line UUID; required for SO inputs. Server resolves its Order/product/length/snapshot provenance.",
                example: null,
            },
            ProductMasterId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Referenced Product Master UUID; for custom sources select an eligible PANEL product.",
                example: "019a3210-0000-7000-8000-000000000021",
            },
            productCodeSnapshot: {
                type: "string",
                nullable: false,
                maxLength: 40,
                description:
                    "Product code captured in the saved planning source; distinct from its length-specific item code.",
                example: "PANEL-A",
            },
            itemCodeSnapshot: {
                type: "string",
                nullable: false,
                maxLength: 40,
                description:
                    "Nonblank item code captured in the saved source. Process accepts up to 40 characters for daily bundle-code issuance.",
                example: "PC10064076002250N00",
            },
            productNameSnapshot: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Product label captured in the saved source; not refreshed from the current Product Master for history.",
                example: "Panel A",
            },
            lengthMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "Panel length in integer millimeters. SO uses its saved line length; custom input must satisfy current length rules.",
                example: 2250,
            },
            plannedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Requested PCS for this source in this planning, not the total SO commitment across plans.",
                example: 8,
            },
            thicknessMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "Technical thickness in integer millimeters used for regular bundle/Lane grouping.",
                example: 100,
            },
            diameterMm: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 255,
                description:
                    "Technical diameter in integer millimeters used for grouping. Zero is valid and differs from unavailable/null.",
                example: 64,
            },
            minPcsPerBundle: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 255,
                description:
                    "Regular bundle target minimum; a valid smaller remainder may exist. Null for Extra or unavailable metadata.",
                example: 4,
            },
            maxPcsPerBundle: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 255,
                description:
                    "Regular maximum PCS per bundle; null for Extra or unavailable metadata.",
                example: 6,
            },
            widthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Applicable width in integer millimeters for volume. SO provenance uses the saved SO snapshot.",
                example: 760,
            },
            dryWeightPerM2: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,4}\\.\\d{2}$",
                example: "79.00",
                description:
                    "Exact dry weight per square meter as a two-decimal string; null when unavailable.",
            },
            densityUsedKgPerM3: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "Density used for calculation in kg/m3. Missing confirmed density uses labeled estimate 1000, never a confirmed master value.",
                example: 2370,
            },
            isDensityEstimated: {
                type: "boolean",
                nullable: false,
                description:
                    "True only when confirmed density is missing and the fallback estimate is used; do not infer from density equal to 1000.",
                example: false,
            },
            concreteVolumeM3: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,10}\\.\\d{6}$",
                example: "0.456000",
                description:
                    "Exact DECIMAL(16,6) string, HALF_UP once per source; null differs from zero.",
            },
            orderCode: {
                type: "string",
                nullable: true,
                maxLength: 35,
                description:
                    "Application Sales Order business code (UI Order ID), distinct from bcSalesOrderNo.",
                example: null,
            },
            customerPoNumber: {
                type: "string",
                nullable: true,
                maxLength: 35,
                description:
                    "Current customer purchase-order reference; null/blank is displayed as a dash.",
                example: null,
            },
            displayOrder: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Existing saved Sales Order line number, not a new planning Source ordering column.",
                example: null,
            },
            Project: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningProject",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current Project identity/code/name. Missing labels must not erase retained history.",
                example: null,
            },
            Customer: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningCustomer",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current Customer identity/company projection.",
                example: null,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Saved Source.",
        example: {
            id: "019a3210-0000-7000-8000-000000000011",
            sourceType: "WITHOUT_SO",
            OrderId: null,
            OrderItemId: null,
            ProductMasterId: "019a3210-0000-7000-8000-000000000021",
            productCodeSnapshot: "PANEL-A",
            itemCodeSnapshot: "PC10064076002250N00",
            productNameSnapshot: "Panel A",
            lengthMm: 2250,
            plannedQty: 8,
            thicknessMm: 100,
            diameterMm: 64,
            minPcsPerBundle: 4,
            maxPcsPerBundle: 6,
            widthMm: 760,
            dryWeightPerM2: "79.00",
            densityUsedKgPerM3: 2370,
            isDensityEstimated: false,
            concreteVolumeM3: "0.456000",
            orderCode: null,
            customerPoNumber: null,
            displayOrder: null,
            Project: null,
            Customer: null,
        },
    },
    RealPlanningSavedLane: {
        type: "object",
        required: ["id", "BcResourceId", "laneCode", "capacityMm"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this SavedLane record.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            BcResourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Retained local BC Resource UUID identifying the physical Lane; not a Yard configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
            },
            laneCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Physical Lane code captured in the saved planning Lane snapshot.",
                example: "M1-01",
            },
            capacityMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9999999,
                description:
                    "Individual Lane capacity in integer millimeters; null when the current Lane is not ready.",
                example: 100000,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Saved Lane.",
        example: {
            id: "019a3210-0000-7000-8000-000000000041",
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            laneCode: "M1-01",
            capacityMm: 100000,
        },
    },
    RealPlanningLane: {
        type: "object",
        required: [
            "id",
            "BcResourceId",
            "laneCode",
            "capacityMm",
            "usedMm",
            "balanceMm",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Lane record.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            BcResourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Retained local BC Resource UUID identifying the physical Lane; not a Yard configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
            },
            laneCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Physical Lane code captured in the saved planning Lane snapshot.",
                example: "M1-01",
            },
            capacityMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9999999,
                description:
                    "Individual Lane capacity in integer millimeters; null when the current Lane is not ready.",
                example: 100000,
            },
            usedMm: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9999999,
                description:
                    "Saved allocation usage in integer millimeters, derived from allocated PCS times source length, including Extra.",
                example: 18000,
            },
            balanceMm: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9999999,
                description:
                    "Saved capacity minus total regular/Extra usage in integer millimeters.",
                example: 82000,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Lane.",
        example: {
            id: "019a3210-0000-7000-8000-000000000041",
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            laneCode: "M1-01",
            capacityMm: 100000,
            usedMm: 18000,
            balanceMm: 82000,
        },
    },
    RealPlanningPo: {
        type: "object",
        required: [
            "id",
            "poType",
            "ProductionPlanningLaneId",
            "bcProdOrderNo",
            "bcProductionOrderCreateStatus",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Po record.",
                example: "019a3210-0000-7000-8000-000000000051",
            },
            poType: {
                type: "string",
                enum: ["REGULAR", "EXTRA"],
                nullable: false,
                description:
                    "REGULAR owns one used physical Lane; at most one EXTRA PO groups all Extra while lines retain their origin Lanes.",
                example: "REGULAR",
            },
            ProductionPlanningLaneId: {
                type: "string",
                format: "uuid",
                nullable: true,
                description:
                    "Saved planning Lane UUID identifying physical allocation, not the master Lane configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            bcProdOrderNo: {
                type: "string",
                nullable: true,
                maxLength: 20,
                description:
                    "BC-assigned Production Order document number; null in the current local-only scope.",
                example: null,
            },
            bcProductionOrderCreateStatus: {
                type: "integer",
                enum: [1, 2, 3, 4],
                nullable: true,
                description:
                    "Existing BC create mapping: 1=PENDING, 2=PROCESSING, 3=SUCCESS, 4=FAILED. Null when no BC request exists.",
                example: null,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Po.",
        example: {
            id: "019a3210-0000-7000-8000-000000000051",
            poType: "REGULAR",
            ProductionPlanningLaneId: "019a3210-0000-7000-8000-000000000041",
            bcProdOrderNo: null,
            bcProductionOrderCreateStatus: null,
        },
    },
    RealPlanningPoLine: {
        type: "object",
        required: [
            "id",
            "ProductionPlanningPoId",
            "ProductionPlanningSourceId",
            "ProductionPlanningLaneId",
            "allocatedQty",
            "bundleCount",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this PoLine record.",
                example: "019a3210-0000-7000-8000-000000000061",
            },
            ProductionPlanningPoId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Local saved planning PO UUID; not a BC staging entry or BC document number.",
                example: "019a3210-0000-7000-8000-000000000051",
            },
            ProductionPlanningSourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Persisted planning Source UUID; does not expose request-local sourceKey.",
                example: "019a3210-0000-7000-8000-000000000011",
            },
            ProductionPlanningLaneId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved planning Lane UUID identifying physical allocation, not the master Lane configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            allocatedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive PCS of this source allocated to this local PO/physical Lane; read directly from PO Line.",
                example: 8,
            },
            bundleCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 1000,
                description:
                    "Count of physical bundles represented by this line/group. Does not multiply a physical bundle row.",
                example: 2,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Po Line.",
        example: {
            id: "019a3210-0000-7000-8000-000000000061",
            ProductionPlanningPoId: "019a3210-0000-7000-8000-000000000051",
            ProductionPlanningSourceId: "019a3210-0000-7000-8000-000000000011",
            ProductionPlanningLaneId: "019a3210-0000-7000-8000-000000000041",
            allocatedQty: 8,
            bundleCount: 2,
        },
    },
    RealPlanningDetail: {
        type: "object",
        required: [
            "id",
            "code",
            "status",
            "version",
            "productionDueDate",
            "sourceCategory",
            "salesOrderCount",
            "yardCode",
            "laneCount",
            "totalPcs",
            "totalBundles",
            "concreteVolumeM3",
            "volumeState",
            "CreatedByAccount",
            "permissions",
            "YardConfigurationId",
            "yardName",
            "totalLengthMm",
            "createdAt",
            "updatedAt",
            "processedAt",
            "ProcessedByAccount",
            "sources",
            "lanes",
            "pos",
            "poLines",
            "stockInBundles",
            "stockInPcs",
            "stockOutBundles",
        ],
        properties: {
            stockInBundles: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 1000,
                description:
                    "Unique bundles ever reaching Stock In; zero in Draft. OUT/re-IN do not reverse or double count. Use original totalBundles including validated gaps as denominator.",
                example: 0,
            },
            stockInPcs: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 65535000,
                description:
                    "PCS of unique reached-IN bundles; zero in Draft, not current Item stock.",
                example: 0,
            },
            stockOutBundles: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 1000,
                description:
                    "Unique bundles ever reaching OUT; OUT -> IN -> OUT counts once. Overview milestone only, not current stock or report progress.",
                example: 0,
            },
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Detail record.",
                example: "019a3210-0000-7000-8000-000000000001",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PP-2611-00001",
            },
            status: {
                type: "string",
                enum: ["DRAFT", "PROCESSED"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "DRAFT",
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
            productionDueDate: {
                type: "string",
                format: "date",
                example: "2026-11-25",
                nullable: false,
                description:
                    "Production date as YYYY-MM-DD without timezone conversion. Required for Draft and Process; valid past/future dates are allowed.",
            },
            sourceCategory: {
                type: "string",
                enum: [
                    "SALES_ORDER_ONLY",
                    "SALES_ORDER_CUSTOM",
                    "WITHOUT_SALES_ORDER",
                ],
                nullable: false,
                description:
                    "Server-derived source mix; independent of planning status or operational stock/BC progress.",
                example: "WITHOUT_SALES_ORDER",
            },
            salesOrderCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 100,
                description:
                    "Number of distinct Sales Orders referenced by this planning, not source-line count.",
                example: 0,
            },
            yardCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Accepted historical Yard code from the saved planning header.",
                example: "M1",
            },
            laneCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 100,
                description:
                    "Number of physical Lanes with saved allocation; unused selections are excluded.",
                example: 1,
            },
            totalPcs: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535000,
                description:
                    "Total PCS across SO, WITHOUT_SO and EXTRA sources in this planning.",
                example: 8,
            },
            totalBundles: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 1000,
                description:
                    "Count of individual physical bundles, including Extra; not grouped bundle rows.",
                example: 2,
            },
            concreteVolumeM3: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,10}\\.\\d{6}$",
                example: "0.456000",
                description:
                    "Exact DECIMAL(16,6) string, HALF_UP once per source; null differs from zero.",
            },
            volumeState: {
                type: "string",
                enum: ["COMPLETE", "PARTIAL"],
                nullable: false,
                description:
                    "COMPLETE requires confirmed, calculable source inputs. Estimated/unavailable inputs make volume PARTIAL and prevent Process.",
                example: "COMPLETE",
            },
            CreatedByAccount: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningActor",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current creator projection. Null if the retained account's display data is unavailable.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000083",
                    fullName: "Production Admin",
                },
            },
            permissions: {
                type: "object",
                required: ["canEdit", "canDelete"],
                properties: {
                    canEdit: {
                        type: "boolean",
                        nullable: false,
                        description:
                            "True only for DRAFT with planning update permission; not a guarantee that saved calculations remain valid.",
                        example: false,
                    },
                    canDelete: {
                        type: "boolean",
                        nullable: false,
                        description:
                            "True only for DRAFT with planning delete permission.",
                        example: false,
                    },
                },
                nullable: false,
                description:
                    "BE action hints derived from status and user permissions; mutations independently enforce authorization and version.",
                example: {
                    canEdit: false,
                    canDelete: false,
                },
            },
            YardConfigurationId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Yard Configuration UUID. Never substitute a Yard Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            yardName: {
                type: "string",
                nullable: true,
                maxLength: 150,
                description:
                    "Optional current saved Yard business label; Yard code remains the historical snapshot.",
                example: "Main Yard",
            },
            totalLengthMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294836225000,
                description:
                    "Total combined panel length in integer millimeters across all sources.",
                example: 18000,
            },
            createdAt: {
                type: "string",
                format: "date-time",
                nullable: false,
                example: "2026-11-22T01:00:00Z",
                description:
                    "UTC ISO creation instant, separate from the date-only production due date.",
            },
            updatedAt: {
                type: "string",
                format: "date-time",
                nullable: true,
                example: null,
                description: "UTC ISO last-update instant; null when not set.",
            },
            processedAt: {
                type: "string",
                format: "date-time",
                nullable: true,
                example: null,
                description:
                    "UTC ISO successful Process instant; null in Draft.",
            },
            ProcessedByAccount: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningActor",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current processor display projection; null in Draft or when the actor label is unavailable.",
                example: null,
            },
            sources: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningSavedSource",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Detail.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        sourceType: "SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: "PRJ-2026-0001/2026/11/000101",
                        customerPoNumber: null,
                        displayOrder: 1,
                        Project: {
                            id: "019a3210-0000-7000-8000-000000000001",
                            code: "PP-2611-00001",
                            name: "Main Yard",
                        },
                        Customer: {
                            id: "019a3210-0000-7000-8000-000000000001",
                            company: "Example Construction",
                        },
                    },
                },
                maxItems: 100,
                nullable: false,
                description:
                    "Complete saved/requested source set. Maximum 100 including SO, WITHOUT_SO and EXTRA.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000011",
                        sourceType: "WITHOUT_SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: null,
                        customerPoNumber: null,
                        displayOrder: null,
                        Project: null,
                        Customer: null,
                    },
                ],
            },
            lanes: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningLane",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Detail.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                        usedMm: 18000,
                        balanceMm: 82000,
                    },
                },
                maxItems: 100,
                nullable: false,
                description:
                    "Physical Lane options, selections or saved placements scoped to this planning's single Yard.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000041",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                        usedMm: 18000,
                        balanceMm: 82000,
                    },
                ],
            },
            pos: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningPo",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Detail.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        poType: "REGULAR",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        bcProdOrderNo: null,
                        bcProductionOrderCreateStatus: null,
                    },
                },
                maxItems: 101,
                nullable: false,
                description:
                    "Local PO groups in the planning, at most one REGULAR per used Lane plus one optional EXTRA.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000051",
                        poType: "REGULAR",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        bcProdOrderNo: null,
                        bcProductionOrderCreateStatus: null,
                    },
                ],
            },
            poLines: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningPoLine",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Detail.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        ProductionPlanningPoId:
                            "019a3210-0000-7000-8000-000000000051",
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        allocatedQty: 25,
                        bundleCount: 2,
                    },
                },
                maxItems: 1000,
                nullable: false,
                description:
                    "Local source/PO/physical-Lane allocations retaining ownership. Not an approved BC document-line mapping.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000061",
                        ProductionPlanningPoId:
                            "019a3210-0000-7000-8000-000000000051",
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        allocatedQty: 8,
                        bundleCount: 2,
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Detail.",
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "PP-2611-00001",
            status: "DRAFT",
            version: 3,
            productionDueDate: "2026-11-25",
            sourceCategory: "WITHOUT_SALES_ORDER",
            salesOrderCount: 0,
            yardCode: "M1",
            laneCount: 1,
            totalPcs: 8,
            totalBundles: 2,
            stockInBundles: 0,
            stockInPcs: 0,
            stockOutBundles: 0,
            concreteVolumeM3: "0.456000",
            volumeState: "COMPLETE",
            CreatedByAccount: {
                id: "019a3210-0000-7000-8000-000000000083",
                fullName: "Production Admin",
            },
            permissions: {
                canEdit: false,
                canDelete: false,
            },
            YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
            yardName: "Main Yard",
            totalLengthMm: 18000,
            createdAt: "2026-11-22T01:00:00Z",
            updatedAt: null,
            processedAt: null,
            ProcessedByAccount: null,
            sources: [
                {
                    id: "019a3210-0000-7000-8000-000000000011",
                    sourceType: "WITHOUT_SO",
                    OrderId: null,
                    OrderItemId: null,
                    ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                    productCodeSnapshot: "PANEL-A",
                    itemCodeSnapshot: "PC10064076002250N00",
                    productNameSnapshot: "Panel A",
                    lengthMm: 2250,
                    plannedQty: 8,
                    thicknessMm: 100,
                    diameterMm: 64,
                    minPcsPerBundle: 4,
                    maxPcsPerBundle: 6,
                    widthMm: 760,
                    dryWeightPerM2: "79.00",
                    densityUsedKgPerM3: 2370,
                    isDensityEstimated: false,
                    concreteVolumeM3: "0.456000",
                    orderCode: null,
                    customerPoNumber: null,
                    displayOrder: null,
                    Project: null,
                    Customer: null,
                },
            ],
            lanes: [
                {
                    id: "019a3210-0000-7000-8000-000000000041",
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    laneCode: "M1-01",
                    capacityMm: 100000,
                    usedMm: 18000,
                    balanceMm: 82000,
                },
            ],
            pos: [
                {
                    id: "019a3210-0000-7000-8000-000000000051",
                    poType: "REGULAR",
                    ProductionPlanningLaneId:
                        "019a3210-0000-7000-8000-000000000041",
                    bcProdOrderNo: null,
                    bcProductionOrderCreateStatus: null,
                },
            ],
            poLines: [
                {
                    id: "019a3210-0000-7000-8000-000000000061",
                    ProductionPlanningPoId:
                        "019a3210-0000-7000-8000-000000000051",
                    ProductionPlanningSourceId:
                        "019a3210-0000-7000-8000-000000000011",
                    ProductionPlanningLaneId:
                        "019a3210-0000-7000-8000-000000000041",
                    allocatedQty: 8,
                    bundleCount: 2,
                },
            ],
        },
    },
    RealPlanningBundle: {
        type: "object",
        required: [
            "id",
            "ProductionPlanningPoLineId",
            "bundleCode",
            "piecesCount",
            "status",
            "stockInGapAt",
        ],
        properties: {
            status: {
                type: "string",
                nullable: true,
                enum: [
                    "QR_GENERATED",
                    "IN_STOCK",
                    "STOCK_OUT",
                    "INVALID",
                    null,
                ],
                description:
                    "Null in Draft; QR_GENERATED at Process without requiring artifacts. Operational state is separate from QR/file readiness. INVALID gap rows remain visible in original totals.",
                example: null,
            },
            stockInGapAt: {
                type: "string",
                format: "date-time",
                nullable: true,
                description:
                    "UTC committed Lane-validation gap timestamp; null when not a validated gap. INVALID alone is not proof of an SO release.",
                example: null,
            },
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Bundle record.",
                example: "019a3210-0000-7000-8000-000000000071",
            },
            ProductionPlanningPoLineId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved local PO Line UUID from which source, PO and Lane are resolved.",
                example: "019a3210-0000-7000-8000-000000000061",
            },
            bundleCode: {
                type: "string",
                nullable: true,
                maxLength: 52,
                example: "PANEL-A-1000-261125",
                description:
                    "Issued {itemCode}-{iteration}-{yymmdd}, max 52 characters with Item Code max 40. Per Item/day iteration 1000..9999; one Process timestamp in APP_TZ supplies YYYY-MM-DD sequence period and yymmdd suffix. Exhaustion rolls back Process; retry/reprint reuses the saved code. Null in Draft; QR/PDF readiness is separate.",
            },
            piecesCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "PCS in one whole physical bundle, from 1 to 65535. One array entry is one bundle without a grouped multiplier.",
                example: 4,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Bundle.",
        example: {
            id: "019a3210-0000-7000-8000-000000000071",
            ProductionPlanningPoLineId: "019a3210-0000-7000-8000-000000000061",
            bundleCode: null,
            status: null,
            stockInGapAt: null,
            piecesCount: 4,
        },
    },
    RealPlanningList: {
        type: "object",
        required: ["count", "records", "page", "pageSize", "pageNum"],
        properties: {
            count: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Number of matching parent records before pagination, not the number of nested allocations or PCS.",
                example: 1,
            },
            records: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningListRecord",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning List.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                        status: "DRAFT",
                        version: 3,
                        productionDueDate: "2026-11-25",
                        sourceCategory: "SALES_ORDER_ONLY",
                        salesOrderCount: 0,
                        yardCode: "M1",
                        laneCount: 1,
                        totalPcs: 8,
                        totalBundles: 2,
                        stockInBundles: 0,
                        concreteVolumeM3: "0.456000",
                        volumeState: "COMPLETE",
                        CreatedByAccount: {
                            id: "019a3210-0000-7000-8000-000000000001",
                            fullName: "Production Admin",
                        },
                        permissions: {
                            canEdit: false,
                            canDelete: false,
                        },
                    },
                },
                nullable: false,
                description:
                    "Requested bounded page of matching records. Empty matches/out-of-range pages return an empty array.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                        status: "DRAFT",
                        version: 3,
                        productionDueDate: "2026-11-25",
                        sourceCategory: "WITHOUT_SALES_ORDER",
                        salesOrderCount: 0,
                        yardCode: "M1",
                        laneCount: 1,
                        totalPcs: 8,
                        totalBundles: 2,
                        stockInBundles: 0,
                        concreteVolumeM3: "0.456000",
                        volumeState: "COMPLETE",
                        CreatedByAccount: {
                            id: "019a3210-0000-7000-8000-000000000083",
                            fullName: "Production Admin",
                        },
                        permissions: {
                            canEdit: false,
                            canDelete: false,
                        },
                    },
                ],
            },
            page: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Requested one-based page number; safe pagination arithmetic is required.",
                example: 1,
            },
            pageSize: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 100,
                description:
                    "Maximum parent records returned on this page; Monitor Lines defaults to 10 and is capped at 20.",
                example: 10,
            },
            pageNum: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Total pages computed as ceil(count / pageSize); zero when count is zero.",
                example: 1,
            },
        },
        nullable: false,
        description: "Contract for Real Planning List.",
        example: {
            count: 1,
            records: [
                {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "PP-2611-00001",
                    status: "DRAFT",
                    version: 3,
                    productionDueDate: "2026-11-25",
                    sourceCategory: "WITHOUT_SALES_ORDER",
                    salesOrderCount: 0,
                    yardCode: "M1",
                    laneCount: 1,
                    totalPcs: 8,
                    totalBundles: 2,
                    stockInBundles: 0,
                    concreteVolumeM3: "0.456000",
                    volumeState: "COMPLETE",
                    CreatedByAccount: {
                        id: "019a3210-0000-7000-8000-000000000083",
                        fullName: "Production Admin",
                    },
                    permissions: {
                        canEdit: false,
                        canDelete: false,
                    },
                },
            ],
            page: 1,
            pageSize: 10,
            pageNum: 1,
        },
    },
    RealPlanningBundlePage: {
        type: "object",
        required: [
            "count",
            "records",
            "page",
            "pageSize",
            "pageNum",
            "version",
        ],
        properties: {
            count: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Number of matching parent records before pagination, not the number of nested allocations or PCS.",
                example: 1,
            },
            records: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningBundle",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Bundle Page.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        ProductionPlanningPoLineId:
                            "019a3210-0000-7000-8000-000000000061",
                        bundleCode: null,
                        status: null,
                        stockInGapAt: null,
                        piecesCount: 4,
                    },
                },
                nullable: false,
                description:
                    "Requested bounded page of matching records. Empty matches/out-of-range pages return an empty array.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000071",
                        ProductionPlanningPoLineId:
                            "019a3210-0000-7000-8000-000000000061",
                        bundleCode: null,
                        status: null,
                        stockInGapAt: null,
                        piecesCount: 4,
                    },
                ],
            },
            page: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Requested one-based page number; safe pagination arithmetic is required.",
                example: 1,
            },
            pageSize: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 100,
                description:
                    "Maximum parent records returned on this page; Monitor Lines defaults to 10 and is capped at 20.",
                example: 10,
            },
            pageNum: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Total pages computed as ceil(count / pageSize); zero when count is zero.",
                example: 1,
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Bundle Page.",
        example: {
            count: 1,
            records: [
                {
                    id: "019a3210-0000-7000-8000-000000000071",
                    ProductionPlanningPoLineId:
                        "019a3210-0000-7000-8000-000000000061",
                    bundleCode: null,
                    status: null,
                    stockInGapAt: null,
                    piecesCount: 4,
                },
            ],
            page: 1,
            pageSize: 10,
            pageNum: 1,
            version: 3,
        },
    },
    RealPlanningIssue: {
        type: "object",
        required: ["path", "message"],
        properties: {
            path: {
                type: "string",
                nullable: false,
                description:
                    "Original request/response field path for localized feedback; FE resolves saved IDs before reordering rows.",
                example: "sources.0.plannedQty",
            },
            message: {
                type: "string",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
                example:
                    "Bundle PCS must equal the requested quantity for this source.",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Issue.",
        example: {
            path: "sources.0.plannedQty",
            message:
                "Bundle PCS must equal the requested quantity for this source.",
        },
    },
    RealPlanningBundleGroup: {
        type: "object",
        required: [
            "ProductionPlanningSourceId",
            "ProductionPlanningLaneId",
            "piecesCount",
            "bundleCount",
        ],
        properties: {
            ProductionPlanningSourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Persisted planning Source UUID; does not expose request-local sourceKey.",
                example: "019a3210-0000-7000-8000-000000000011",
            },
            ProductionPlanningLaneId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved planning Lane UUID identifying physical allocation, not the master Lane configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            piecesCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "PCS in one whole physical bundle, from 1 to 65535. One array entry is one bundle without a grouped multiplier.",
                example: 4,
            },
            bundleCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 1000,
                description:
                    "Count of physical bundles represented by this line/group. Does not multiply a physical bundle row.",
                example: 2,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Bundle Group.",
        example: {
            ProductionPlanningSourceId: "019a3210-0000-7000-8000-000000000011",
            ProductionPlanningLaneId: "019a3210-0000-7000-8000-000000000041",
            piecesCount: 4,
            bundleCount: 2,
        },
    },
    RealPlanningCurrentSource: {
        type: "object",
        required: [
            "ProductionPlanningSourceId",
            "ProductMasterId",
            "itemCode",
            "lengthMm",
            "quantity",
            "qtyProductionPlanned",
            "qtyRemainingToPlan",
            "thicknessMm",
            "diameterMm",
            "panelType",
            "minPcsPerBundle",
            "maxPcsPerBundle",
            "minLengthMm",
            "maxLengthMm",
            "lengthStepMm",
            "widthMm",
            "dryWeightPerM2",
            "concreteDensityKgPerM3",
            "densityUsedKgPerM3",
            "isDensityEstimated",
            "concreteVolumeM3",
        ],
        properties: {
            ProductionPlanningSourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Persisted planning Source UUID; does not expose request-local sourceKey.",
                example: "019a3210-0000-7000-8000-000000000011",
            },
            ProductMasterId: {
                type: "string",
                format: "uuid",
                nullable: true,
                description:
                    "Referenced Product Master UUID; for custom sources select an eligible PANEL product.",
                example: "019a3210-0000-7000-8000-000000000021",
            },
            itemCode: {
                type: "string",
                nullable: true,
                maxLength: 40,
                description:
                    "Length-specific item code. Nullable existing SO/current read values are preserved; this does not relax planning write eligibility.",
                example: "PC10064076002250N00",
            },
            lengthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Panel length in integer millimeters. SO uses its saved line length; custom input must satisfy current length rules.",
                example: 2250,
            },
            quantity: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Ordered SO-line PCS. Planning Process leaves this value unchanged.",
                example: null,
            },
            qtyProductionPlanned: {
                type: "integer",
                nullable: true,
                minimum: 0,
                maximum: 4294967295,
                description:
                    "Committed SO-line PCS from Processed planning only; Draft contributes zero. Not stock movement or a separate completion event.",
                example: null,
            },
            qtyRemainingToPlan: {
                type: "integer",
                nullable: true,
                minimum: -4294967295,
                maximum: 4294967295,
                description:
                    "SO ordered quantity minus committed planning PCS; never silently clamp inconsistent data.",
                example: null,
            },
            thicknessMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Technical thickness in integer millimeters used for regular bundle/Lane grouping.",
                example: 100,
            },
            diameterMm: {
                type: "integer",
                nullable: true,
                minimum: 0,
                maximum: 255,
                description:
                    "Technical diameter in integer millimeters used for grouping. Zero is valid and differs from unavailable/null.",
                example: 64,
            },
            panelType: {
                type: "string",
                enum: [
                    "XS",
                    "XS_WATERPROOF",
                    "XS_L_SHAPE",
                    "XS_T_SHAPE",
                    "X3",
                    "X3_WATERPROOF",
                    "X3_L_SHAPE",
                    "X3_T_SHAPE",
                    "X2",
                    "X2_WATERPROOF",
                    "X2_L_SHAPE",
                    "X2_T_SHAPE",
                    "X1",
                    "X1_WATERPROOF",
                    "X1_L_SHAPE",
                    "X1_T_SHAPE",
                    "UL",
                    "UL_WATERPROOF",
                    "UL_L_SHAPE",
                    "UL_T_SHAPE",
                ],
                nullable: true,
                description:
                    "Exact existing Product Master panel type. Null when unavailable; density rules may be unavailable for a valid type.",
                example: "XS",
            },
            minPcsPerBundle: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 255,
                description:
                    "Regular bundle target minimum; a valid smaller remainder may exist. Null for Extra or unavailable metadata.",
                example: 4,
            },
            maxPcsPerBundle: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 255,
                description:
                    "Regular maximum PCS per bundle; null for Extra or unavailable metadata.",
                example: 6,
            },
            minLengthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Current custom-source minimum length in integer millimeters; null for SO or unavailable metadata.",
                example: 1,
            },
            maxLengthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Current custom-source maximum length in integer millimeters; null for SO or unavailable metadata.",
                example: 9999,
            },
            lengthStepMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Current custom-source length increment from its minimum; null for SO or unavailable metadata.",
                example: 1,
            },
            widthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Applicable width in integer millimeters for volume. SO provenance uses the saved SO snapshot.",
                example: 760,
            },
            dryWeightPerM2: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,4}\\.\\d{2}$",
                example: "79.00",
                description:
                    "Exact dry weight per square meter as a two-decimal string; null when unavailable.",
            },
            concreteDensityKgPerM3: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Confirmed configuration-derived density in kg/m3; null when missing, separate from the estimate actually used.",
                example: 2370,
            },
            densityUsedKgPerM3: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "Density used for calculation in kg/m3. Missing confirmed density uses labeled estimate 1000, never a confirmed master value.",
                example: 2370,
            },
            isDensityEstimated: {
                type: "boolean",
                nullable: false,
                description:
                    "True only when confirmed density is missing and the fallback estimate is used; do not infer from density equal to 1000.",
                example: false,
            },
            concreteVolumeM3: {
                type: "string",
                nullable: true,
                pattern: "^\\d{1,10}\\.\\d{6}$",
                example: "0.456000",
                description:
                    "Exact DECIMAL(16,6) string, HALF_UP once per source; null differs from zero.",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Current Source.",
        example: {
            ProductionPlanningSourceId: "019a3210-0000-7000-8000-000000000011",
            ProductMasterId: "019a3210-0000-7000-8000-000000000021",
            itemCode: "PC10064076002250N00",
            lengthMm: 2250,
            quantity: null,
            qtyProductionPlanned: null,
            qtyRemainingToPlan: null,
            thicknessMm: 100,
            diameterMm: 64,
            panelType: "XS",
            minPcsPerBundle: 4,
            maxPcsPerBundle: 6,
            minLengthMm: 1,
            maxLengthMm: 9999,
            lengthStepMm: 1,
            widthMm: 760,
            dryWeightPerM2: "79.00",
            concreteDensityKgPerM3: 2370,
            densityUsedKgPerM3: 2370,
            isDensityEstimated: false,
            concreteVolumeM3: "0.456000",
        },
    },
    RealPlanningEditDraft: {
        type: "object",
        required: [
            "id",
            "code",
            "version",
            "productionDueDate",
            "YardConfigurationId",
            "sources",
            "lanes",
            "bundleGroups",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this EditDraft record.",
                example: "019a3210-0000-7000-8000-000000000001",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PP-2611-00001",
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
            productionDueDate: {
                type: "string",
                format: "date",
                nullable: false,
                description:
                    "Production date as YYYY-MM-DD without timezone conversion. Required for Draft and Process; valid past/future dates are allowed.",
                example: "2026-11-25",
            },
            YardConfigurationId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Yard Configuration UUID. Never substitute a Yard Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            sources: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningSavedSource",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Edit Draft.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        sourceType: "SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: "PRJ-2026-0001/2026/11/000101",
                        customerPoNumber: null,
                        displayOrder: 1,
                        Project: {
                            id: "019a3210-0000-7000-8000-000000000001",
                            code: "PP-2611-00001",
                            name: "Main Yard",
                        },
                        Customer: {
                            id: "019a3210-0000-7000-8000-000000000001",
                            company: "Example Construction",
                        },
                    },
                },
                maxItems: 100,
                nullable: false,
                description:
                    "Complete saved/requested source set. Maximum 100 including SO, WITHOUT_SO and EXTRA.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000011",
                        sourceType: "WITHOUT_SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: null,
                        customerPoNumber: null,
                        displayOrder: null,
                        Project: null,
                        Customer: null,
                    },
                ],
            },
            lanes: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningSavedLane",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Edit Draft.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                    },
                },
                maxItems: 100,
                nullable: false,
                description:
                    "Physical Lane options, selections or saved placements scoped to this planning's single Yard.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000041",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                    },
                ],
            },
            bundleGroups: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningBundleGroup",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Edit Draft.",
                    example: {
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        piecesCount: 4,
                        bundleCount: 2,
                    },
                },
                maxItems: 1000,
                nullable: false,
                description:
                    "Compact saved Draft division by source, Lane and PCS-per-bundle. Sum bundleCount is bounded by 1000.",
                example: [
                    {
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        piecesCount: 4,
                        bundleCount: 2,
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Edit Draft.",
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "PP-2611-00001",
            version: 3,
            productionDueDate: "2026-11-25",
            YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
            sources: [
                {
                    id: "019a3210-0000-7000-8000-000000000011",
                    sourceType: "WITHOUT_SO",
                    OrderId: null,
                    OrderItemId: null,
                    ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                    productCodeSnapshot: "PANEL-A",
                    itemCodeSnapshot: "PC10064076002250N00",
                    productNameSnapshot: "Panel A",
                    lengthMm: 2250,
                    plannedQty: 8,
                    thicknessMm: 100,
                    diameterMm: 64,
                    minPcsPerBundle: 4,
                    maxPcsPerBundle: 6,
                    widthMm: 760,
                    dryWeightPerM2: "79.00",
                    densityUsedKgPerM3: 2370,
                    isDensityEstimated: false,
                    concreteVolumeM3: "0.456000",
                    orderCode: null,
                    customerPoNumber: null,
                    displayOrder: null,
                    Project: null,
                    Customer: null,
                },
            ],
            lanes: [
                {
                    id: "019a3210-0000-7000-8000-000000000041",
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    laneCode: "M1-01",
                    capacityMm: 100000,
                },
            ],
            bundleGroups: [
                {
                    ProductionPlanningSourceId:
                        "019a3210-0000-7000-8000-000000000011",
                    ProductionPlanningLaneId:
                        "019a3210-0000-7000-8000-000000000041",
                    piecesCount: 4,
                    bundleCount: 2,
                },
            ],
        },
    },
    RealPlanningCurrentYard: {
        type: "object",
        required: ["id", "name", "status"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this CurrentYard record.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Current business display name of this referenced entity.",
                example: "Main Yard",
            },
            status: {
                type: "string",
                enum: ["ACTIVE", "INACTIVE"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "ACTIVE",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Current Yard.",
        example: {
            id: "019a3210-0000-7000-8000-000000000002",
            name: "Main Yard",
            status: "ACTIVE",
        },
    },
    RealPlanningCurrentLane: {
        type: "object",
        required: ["ProductionPlanningLaneId", "laneStatus", "capacityMm"],
        properties: {
            ProductionPlanningLaneId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved planning Lane UUID identifying physical allocation, not the master Lane configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000041",
            },
            laneStatus: {
                type: "string",
                enum: [
                    "CONFIGURED",
                    "NEW",
                    "NEEDS_CONFIGURATION",
                    "MISSING_FROM_BC",
                ],
                nullable: false,
                description:
                    "Derived configuration/availability classification. Returning Lanes require configuration again.",
                example: "CONFIGURED",
            },
            capacityMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 9999999,
                description:
                    "Individual Lane capacity in integer millimeters; null when the current Lane is not ready.",
                example: 100000,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Current Lane.",
        example: {
            ProductionPlanningLaneId: "019a3210-0000-7000-8000-000000000041",
            laneStatus: "CONFIGURED",
            capacityMm: 100000,
        },
    },
    RealPlanningEditData: {
        type: "object",
        required: ["draft", "current", "validation"],
        properties: {
            draft: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningEditDraft",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Preserved saved Draft inputs/snapshots and compact placements; loading Edit does not modify them.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "PP-2611-00001",
                    version: 3,
                    productionDueDate: "2026-11-25",
                    YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                    sources: [
                        {
                            id: "019a3210-0000-7000-8000-000000000011",
                            sourceType: "WITHOUT_SO",
                            OrderId: null,
                            OrderItemId: null,
                            ProductMasterId:
                                "019a3210-0000-7000-8000-000000000021",
                            productCodeSnapshot: "PANEL-A",
                            itemCodeSnapshot: "PC10064076002250N00",
                            productNameSnapshot: "Panel A",
                            lengthMm: 2250,
                            plannedQty: 8,
                            thicknessMm: 100,
                            diameterMm: 64,
                            minPcsPerBundle: 4,
                            maxPcsPerBundle: 6,
                            widthMm: 760,
                            dryWeightPerM2: "79.00",
                            densityUsedKgPerM3: 2370,
                            isDensityEstimated: false,
                            concreteVolumeM3: "0.456000",
                            orderCode: null,
                            customerPoNumber: null,
                            displayOrder: null,
                            Project: null,
                            Customer: null,
                        },
                    ],
                    lanes: [
                        {
                            id: "019a3210-0000-7000-8000-000000000041",
                            BcResourceId:
                                "019a3210-0000-7000-8000-000000000003",
                            laneCode: "M1-01",
                            capacityMm: 100000,
                        },
                    ],
                    bundleGroups: [
                        {
                            ProductionPlanningSourceId:
                                "019a3210-0000-7000-8000-000000000011",
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            piecesCount: 4,
                            bundleCount: 2,
                        },
                    ],
                },
            },
            current: {
                type: "object",
                required: [
                    "salesOrders",
                    "sources",
                    "yard",
                    "lanes",
                    "volumeState",
                    "concreteVolumeM3",
                ],
                properties: {
                    salesOrders: {
                        type: "array",
                        nullable: false,
                        description:
                            "Unique saved SO identities with current delivery dates and Customer Code. No candidate filters or quantity reservation; empty for WITHOUT_SO-only Drafts.",
                        items: {
                            $ref: "#/components/schemas/RealPlanningCurrentSalesOrder",
                        },
                        example: [
                            {
                                id: 101,
                                deliveryStartDate: "2026-11-24",
                                deliveryEndDate: "2026-11-30",
                                customerRegistrationNumber: "CUST-0001",
                            },
                        ],
                    },
                    sources: {
                        type: "array",
                        items: {
                            allOf: [
                                {
                                    $ref: "#/components/schemas/RealPlanningCurrentSource",
                                },
                            ],
                            type: "object",
                            nullable: false,
                            description:
                                "Contract for Real Planning Edit Data.",
                            example: {
                                ProductionPlanningSourceId:
                                    "019a3210-0000-7000-8000-000000000011",
                                ProductMasterId:
                                    "019a3210-0000-7000-8000-000000000021",
                                itemCode: "PC10064076002250N00",
                                lengthMm: 2250,
                                quantity: 100,
                                qtyProductionPlanned: 50,
                                qtyRemainingToPlan: 50,
                                thicknessMm: 100,
                                diameterMm: 64,
                                panelType: "XS",
                                minPcsPerBundle: 4,
                                maxPcsPerBundle: 6,
                                minLengthMm: 1,
                                maxLengthMm: 9999,
                                lengthStepMm: 1,
                                widthMm: 760,
                                dryWeightPerM2: "79.00",
                                concreteDensityKgPerM3: 2370,
                                densityUsedKgPerM3: 2370,
                                isDensityEstimated: false,
                                concreteVolumeM3: "0.456000",
                            },
                        },
                        maxItems: 100,
                        nullable: false,
                        description:
                            "Complete saved/requested source set. Maximum 100 including SO, WITHOUT_SO and EXTRA.",
                        example: [
                            {
                                ProductionPlanningSourceId:
                                    "019a3210-0000-7000-8000-000000000011",
                                ProductMasterId:
                                    "019a3210-0000-7000-8000-000000000021",
                                itemCode: "PC10064076002250N00",
                                lengthMm: 2250,
                                quantity: null,
                                qtyProductionPlanned: null,
                                qtyRemainingToPlan: null,
                                thicknessMm: 100,
                                diameterMm: 64,
                                panelType: "XS",
                                minPcsPerBundle: 4,
                                maxPcsPerBundle: 6,
                                minLengthMm: 1,
                                maxLengthMm: 9999,
                                lengthStepMm: 1,
                                widthMm: 760,
                                dryWeightPerM2: "79.00",
                                concreteDensityKgPerM3: 2370,
                                densityUsedKgPerM3: 2370,
                                isDensityEstimated: false,
                                concreteVolumeM3: "0.456000",
                            },
                        ],
                    },
                    yard: {
                        allOf: [
                            {
                                $ref: "#/components/schemas/RealPlanningCurrentYard",
                            },
                        ],
                        nullable: true,
                        type: "object",
                        description: "Contract for Real Planning Edit Data.",
                        example: {
                            id: "019a3210-0000-7000-8000-000000000002",
                            name: "Main Yard",
                            status: "ACTIVE",
                        },
                    },
                    lanes: {
                        type: "array",
                        items: {
                            allOf: [
                                {
                                    $ref: "#/components/schemas/RealPlanningCurrentLane",
                                },
                            ],
                            type: "object",
                            nullable: false,
                            description:
                                "Contract for Real Planning Edit Data.",
                            example: {
                                ProductionPlanningLaneId:
                                    "019a3210-0000-7000-8000-000000000041",
                                laneStatus: "CONFIGURED",
                                capacityMm: 100000,
                            },
                        },
                        maxItems: 100,
                        nullable: false,
                        description:
                            "Physical Lane options, selections or saved placements scoped to this planning's single Yard.",
                        example: [
                            {
                                ProductionPlanningLaneId:
                                    "019a3210-0000-7000-8000-000000000041",
                                laneStatus: "CONFIGURED",
                                capacityMm: 100000,
                            },
                        ],
                    },
                    volumeState: {
                        type: "string",
                        enum: ["COMPLETE", "PARTIAL"],
                        nullable: false,
                        description:
                            "COMPLETE requires confirmed, calculable source inputs. Estimated/unavailable inputs make volume PARTIAL and prevent Process.",
                        example: "COMPLETE",
                    },
                    concreteVolumeM3: {
                        type: "string",
                        nullable: true,
                        pattern: "^\\d{1,10}\\.\\d{6}$",
                        example: "0.456000",
                        description:
                            "Exact DECIMAL(16,6) string, HALF_UP once per source; null differs from zero.",
                    },
                },
                nullable: false,
                description:
                    "Current referenced SO/product/Yard/Lane facts for Draft validation, not a reservation or write authorization.",
                example: {
                    salesOrders: [],
                    sources: [
                        {
                            ProductionPlanningSourceId:
                                "019a3210-0000-7000-8000-000000000011",
                            ProductMasterId:
                                "019a3210-0000-7000-8000-000000000021",
                            itemCode: "PC10064076002250N00",
                            lengthMm: 2250,
                            quantity: 100,
                            qtyProductionPlanned: 50,
                            qtyRemainingToPlan: 50,
                            thicknessMm: 100,
                            diameterMm: 64,
                            panelType: "XS",
                            minPcsPerBundle: 4,
                            maxPcsPerBundle: 6,
                            minLengthMm: 1,
                            maxLengthMm: 9999,
                            lengthStepMm: 1,
                            widthMm: 760,
                            dryWeightPerM2: "79.00",
                            concreteDensityKgPerM3: 2370,
                            densityUsedKgPerM3: 2370,
                            isDensityEstimated: false,
                            concreteVolumeM3: "0.456000",
                        },
                    ],
                    yard: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        name: "Main Yard",
                        status: "ACTIVE",
                    },
                    lanes: [
                        {
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            laneStatus: "CONFIGURED",
                            capacityMm: 100000,
                        },
                    ],
                    volumeState: "COMPLETE",
                    concreteVolumeM3: "0.456000",
                },
            },
            validation: {
                type: "object",
                required: ["requiresReset", "issues"],
                properties: {
                    requiresReset: {
                        type: "boolean",
                        nullable: false,
                        description:
                            "True only when saved derived bundle/allocation results are invalid; Partial volume alone does not require Reset.",
                        example: false,
                    },
                    issues: {
                        type: "array",
                        items: {
                            allOf: [
                                {
                                    $ref: "#/components/schemas/RealPlanningIssue",
                                },
                            ],
                            type: "object",
                            nullable: false,
                            description:
                                "Contract for Real Planning Edit Data.",
                            example: {
                                path: "sources.0.plannedQty",
                                message: "Data retrieved successfully",
                            },
                        },
                        nullable: false,
                        description:
                            "Localized field issues referencing original saved Draft source/Lane positions.",
                        example: [],
                    },
                },
                nullable: false,
                description:
                    "Result of successful current-data checks. User-correctable issues preserve input; query failure never returns unchecked success.",
                example: {
                    requiresReset: false,
                    issues: [],
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning Edit Data.",
        example: {
            draft: {
                id: "019a3210-0000-7000-8000-000000000001",
                code: "PP-2611-00001",
                version: 3,
                productionDueDate: "2026-11-25",
                YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                sources: [
                    {
                        id: "019a3210-0000-7000-8000-000000000011",
                        sourceType: "WITHOUT_SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: null,
                        customerPoNumber: null,
                        displayOrder: null,
                        Project: null,
                        Customer: null,
                    },
                ],
                lanes: [
                    {
                        id: "019a3210-0000-7000-8000-000000000041",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                    },
                ],
                bundleGroups: [
                    {
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        piecesCount: 4,
                        bundleCount: 2,
                    },
                ],
            },
            current: {
                salesOrders: [],
                sources: [
                    {
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        itemCode: "PC10064076002250N00",
                        lengthMm: 2250,
                        quantity: null,
                        qtyProductionPlanned: null,
                        qtyRemainingToPlan: null,
                        thicknessMm: 100,
                        diameterMm: 64,
                        panelType: "XS",
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        minLengthMm: 1,
                        maxLengthMm: 9999,
                        lengthStepMm: 1,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        concreteDensityKgPerM3: 2370,
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                    },
                ],
                yard: {
                    id: "019a3210-0000-7000-8000-000000000002",
                    name: "Main Yard",
                    status: "ACTIVE",
                },
                lanes: [
                    {
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        laneStatus: "CONFIGURED",
                        capacityMm: 100000,
                    },
                ],
                volumeState: "COMPLETE",
                concreteVolumeM3: "0.456000",
            },
            validation: {
                requiresReset: false,
                issues: [],
            },
        },
    },
    RealPlanningSoSourceInput: {
        type: "object",
        required: ["sourceKey", "plannedQty", "sourceType", "OrderItemId"],
        properties: {
            sourceKey: {
                type: "string",
                nullable: false,
                maxLength: 36,
                minLength: 1,
                description:
                    "Unique nonblank request-local alias, at most 36 characters, referenced by submitted bundles; not a persisted source UUID.",
                example: "input-1",
            },
            plannedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Requested PCS for this source in this planning, not the total SO commitment across plans.",
                example: 8,
            },
            sourceType: {
                type: "string",
                enum: ["SO"],
                nullable: false,
                description:
                    "Demand ownership: SO consumes only its own SO-line remaining on Process; WITHOUT_SO/EXTRA do not consume SO remaining.",
                example: "SO",
            },
            OrderItemId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Sales Order line UUID; required for SO inputs. Server resolves its Order/product/length/snapshot provenance.",
                example: "019a3210-0000-7000-8000-000000000091",
            },
        },
        additionalProperties: false,
        nullable: false,
        description: "Contract for Real Planning So Source Input.",
        example: {
            sourceKey: "input-1",
            plannedQty: 8,
            sourceType: "SO",
            OrderItemId: "019a3210-0000-7000-8000-000000000091",
        },
    },
    RealPlanningWithoutSoSourceInput: {
        type: "object",
        required: [
            "sourceKey",
            "plannedQty",
            "sourceType",
            "ProductMasterId",
            "lengthMm",
        ],
        properties: {
            sourceKey: {
                type: "string",
                nullable: false,
                maxLength: 36,
                minLength: 1,
                description:
                    "Unique nonblank request-local alias, at most 36 characters, referenced by submitted bundles; not a persisted source UUID.",
                example: "input-1",
            },
            plannedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Requested PCS for this source in this planning, not the total SO commitment across plans.",
                example: 8,
            },
            sourceType: {
                type: "string",
                enum: ["WITHOUT_SO"],
                nullable: false,
                description:
                    "Demand ownership: SO consumes only its own SO-line remaining on Process; WITHOUT_SO/EXTRA do not consume SO remaining.",
                example: "WITHOUT_SO",
            },
            ProductMasterId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Referenced Product Master UUID; for custom sources select an eligible PANEL product.",
                example: "019a3210-0000-7000-8000-000000000021",
            },
            lengthMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9999,
                description:
                    "Panel length in integer millimeters. SO uses its saved line length; custom input must satisfy current length rules.",
                example: 2250,
            },
        },
        additionalProperties: false,
        nullable: false,
        description: "Contract for Real Planning Without So Source Input.",
        example: {
            sourceKey: "input-1",
            plannedQty: 8,
            sourceType: "WITHOUT_SO",
            ProductMasterId: "019a3210-0000-7000-8000-000000000021",
            lengthMm: 2250,
        },
    },
    RealPlanningExtraSourceInput: {
        type: "object",
        required: [
            "sourceKey",
            "plannedQty",
            "sourceType",
            "ProductMasterId",
            "lengthMm",
        ],
        properties: {
            sourceKey: {
                type: "string",
                nullable: false,
                maxLength: 36,
                minLength: 1,
                description:
                    "Unique nonblank request-local alias, at most 36 characters, referenced by submitted bundles; not a persisted source UUID.",
                example: "input-1",
            },
            plannedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Requested PCS for this source in this planning, not the total SO commitment across plans.",
                example: 8,
            },
            sourceType: {
                type: "string",
                enum: ["EXTRA"],
                nullable: false,
                description:
                    "Demand ownership: SO consumes only its own SO-line remaining on Process; WITHOUT_SO/EXTRA do not consume SO remaining.",
                example: "EXTRA",
            },
            ProductMasterId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Referenced Product Master UUID; for custom sources select an eligible PANEL product.",
                example: "019a3210-0000-7000-8000-000000000021",
            },
            lengthMm: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9999,
                description:
                    "Panel length in integer millimeters. SO uses its saved line length; custom input must satisfy current length rules.",
                example: 2250,
            },
        },
        additionalProperties: false,
        nullable: false,
        description: "Contract for Real Planning Extra Source Input.",
        example: {
            sourceKey: "input-1",
            plannedQty: 8,
            sourceType: "EXTRA",
            ProductMasterId: "019a3210-0000-7000-8000-000000000021",
            lengthMm: 2250,
        },
    },
    RealPlanningSourceInput: {
        oneOf: [
            {
                $ref: "#/components/schemas/RealPlanningSoSourceInput",
            },
            {
                $ref: "#/components/schemas/RealPlanningWithoutSoSourceInput",
            },
            {
                $ref: "#/components/schemas/RealPlanningExtraSourceInput",
            },
        ],
        discriminator: {
            propertyName: "sourceType",
            mapping: {
                SO: "#/components/schemas/RealPlanningSoSourceInput",
                WITHOUT_SO:
                    "#/components/schemas/RealPlanningWithoutSoSourceInput",
                EXTRA: "#/components/schemas/RealPlanningExtraSourceInput",
            },
        },
        type: "object",
        nullable: false,
        description: "Contract for Real Planning Source Input.",
        example: {
            sourceKey: "input-1",
            plannedQty: 8,
            sourceType: "SO",
            OrderItemId: "019a3210-0000-7000-8000-000000000091",
        },
    },
    RealPlanningBundleInput: {
        type: "object",
        required: ["sourceKey", "piecesCount"],
        properties: {
            sourceKey: {
                type: "string",
                nullable: false,
                maxLength: 36,
                minLength: 1,
                description:
                    "Unique nonblank request-local alias, at most 36 characters, referenced by submitted bundles; not a persisted source UUID.",
                example: "input-1",
            },
            piecesCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "PCS in one whole physical bundle, from 1 to 65535. One array entry is one bundle without a grouped multiplier.",
                example: 4,
            },
        },
        additionalProperties: false,
        nullable: false,
        description: "Contract for Real Planning Bundle Input.",
        example: {
            sourceKey: "input-1",
            piecesCount: 4,
        },
    },
    RealPlanningLaneInput: {
        type: "object",
        required: ["BcResourceId", "bundles"],
        properties: {
            BcResourceId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Retained local BC Resource UUID identifying the physical Lane; not a Yard configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
            },
            bundles: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningBundleInput",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Lane Input.",
                    example: {
                        sourceKey: "input-1",
                        piecesCount: 4,
                    },
                },
                maxItems: 1000,
                minItems: 1,
                nullable: false,
                description:
                    "Individual whole bundle placements for this Lane. At most 1000 across the entire planning, including Extra.",
                example: [
                    {
                        sourceKey: "input-1",
                        piecesCount: 4,
                    },
                ],
            },
        },
        additionalProperties: false,
        nullable: false,
        description: "Contract for Real Planning Lane Input.",
        example: {
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            bundles: [
                {
                    sourceKey: "input-1",
                    piecesCount: 4,
                },
            ],
        },
    },
    RealPlanningCreateInput: {
        type: "object",
        required: [
            "status",
            "productionDueDate",
            "YardConfigurationId",
            "sources",
            "lanes",
        ],
        properties: {
            status: {
                type: "string",
                enum: ["DRAFT", "PROCESSED"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "DRAFT",
            },
            productionDueDate: {
                type: "string",
                format: "date",
                description:
                    "Required valid calendar date for either action; past/future allowed. FE defaults business yesterday on new Create only.",
                nullable: false,
                example: "2026-11-25",
            },
            YardConfigurationId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Yard Configuration UUID. Never substitute a Yard Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            sources: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningSourceInput",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Create Input.",
                    example: {
                        sourceKey: "input-1",
                        plannedQty: 8,
                        sourceType: "SO",
                        OrderItemId: null,
                    },
                },
                maxItems: 100,
                minItems: 1,
                nullable: false,
                description:
                    "Complete saved/requested source set. Maximum 100 including SO, WITHOUT_SO and EXTRA.",
                example: [
                    {
                        sourceKey: "input-1",
                        plannedQty: 8,
                        sourceType: "SO",
                        OrderItemId: null,
                    },
                ],
            },
            lanes: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningLaneInput",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Create Input.",
                    example: {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        bundles: [
                            {
                                sourceKey: "input-1",
                                piecesCount: 4,
                            },
                        ],
                    },
                },
                maxItems: 100,
                minItems: 1,
                description:
                    "Nonempty used Lanes; <=1000 physical bundle entries across all Lanes, including Extra.",
                nullable: false,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        bundles: [
                            {
                                sourceKey: "input-1",
                                piecesCount: 4,
                            },
                        ],
                    },
                ],
            },
        },
        additionalProperties: false,
        example: {
            status: "DRAFT",
            productionDueDate: "2026-11-25",
            YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
            sources: [
                {
                    sourceKey: "input-1",
                    sourceType: "WITHOUT_SO",
                    ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                    lengthMm: 2250,
                    plannedQty: 8,
                },
            ],
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    bundles: [
                        {
                            sourceKey: "input-1",
                            piecesCount: 4,
                        },
                        {
                            sourceKey: "input-1",
                            piecesCount: 4,
                        },
                    ],
                },
            ],
        },
        nullable: false,
        description: "Contract for Real Planning Create Input.",
    },
    RealPlanningUpdateInput: {
        type: "object",
        required: [
            "status",
            "productionDueDate",
            "YardConfigurationId",
            "sources",
            "lanes",
            "version",
        ],
        properties: {
            status: {
                type: "string",
                enum: ["DRAFT", "PROCESSED"],
                nullable: false,
                description:
                    "Local Draft/Processed lifecycle. Processed is immutable; Draft reserves no SO quantity.",
                example: "DRAFT",
            },
            productionDueDate: {
                type: "string",
                format: "date",
                description:
                    "Required valid calendar date for either action; past/future allowed. FE defaults business yesterday on new Create only.",
                nullable: false,
                example: "2026-11-25",
            },
            YardConfigurationId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved Yard Configuration UUID. Never substitute a Yard Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
            },
            sources: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningSourceInput",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Update Input.",
                    example: {
                        sourceKey: "input-1",
                        plannedQty: 8,
                        sourceType: "SO",
                        OrderItemId: null,
                    },
                },
                maxItems: 100,
                minItems: 1,
                nullable: false,
                description:
                    "Complete saved/requested source set. Maximum 100 including SO, WITHOUT_SO and EXTRA.",
                example: [
                    {
                        sourceKey: "input-1",
                        plannedQty: 8,
                        sourceType: "SO",
                        OrderItemId: null,
                    },
                ],
            },
            lanes: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningLaneInput",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Update Input.",
                    example: {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        bundles: [
                            {
                                sourceKey: "input-1",
                                piecesCount: 4,
                            },
                        ],
                    },
                },
                maxItems: 100,
                minItems: 1,
                description:
                    "Nonempty used Lanes; <=1000 physical bundle entries across all Lanes, including Extra.",
                nullable: false,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        bundles: [
                            {
                                sourceKey: "input-1",
                                piecesCount: 4,
                            },
                        ],
                    },
                ],
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Positive revision. Existing-Draft mutations increment it; stale submissions and mismatched graph reads conflict.",
                example: 3,
            },
        },
        additionalProperties: false,
        example: {
            status: "DRAFT",
            productionDueDate: "2026-11-25",
            YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
            sources: [
                {
                    sourceKey: "input-1",
                    sourceType: "WITHOUT_SO",
                    ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                    lengthMm: 2250,
                    plannedQty: 8,
                },
            ],
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    bundles: [
                        {
                            sourceKey: "input-1",
                            piecesCount: 4,
                        },
                        {
                            sourceKey: "input-1",
                            piecesCount: 4,
                        },
                    ],
                },
            ],
            version: 3,
        },
        nullable: false,
        description: "Contract for Real Planning Update Input.",
    },
    PlanningMonitorProject: {
        type: "object",
        required: ["id", "code", "name", "Customer"],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Project UUID. This is not a numeric Sales Order ID.",
                example: "019a3210-0000-7000-8000-000000000081",
            },
            code: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Business code of this referenced planning, Yard or Project; distinct from its UUID.",
                example: "PRJ-2026-0001",
            },
            name: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Current business display name of this referenced entity.",
                example: "Example Project",
            },
            Customer: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningCustomer",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current Customer identity/company projection.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000082",
                    company: "Example Construction",
                },
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Project.",
        example: {
            id: "019a3210-0000-7000-8000-000000000081",
            code: "PRJ-2026-0001",
            name: "Example Project",
            Customer: {
                id: "019a3210-0000-7000-8000-000000000082",
                company: "Example Construction",
            },
        },
    },
    PlanningMonitorRecord: {
        type: "object",
        required: [
            "id",
            "orderCode",
            "customerPoNumber",
            "Project",
            "panelLineCount",
            "fullLineCount",
            "partialLineCount",
            "notPlannedLineCount",
            "planningStatus",
        ],
        properties: {
            id: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Existing numeric Sales Order header ID, not a planning UUID.",
                example: 101,
            },
            orderCode: {
                type: "string",
                nullable: false,
                maxLength: 35,
                description:
                    "Application Sales Order business code (UI Order ID), distinct from bcSalesOrderNo.",
                example: "PRJ-2026-0001/2026/11/000101",
            },
            customerPoNumber: {
                type: "string",
                nullable: true,
                maxLength: 35,
                description:
                    "Current customer purchase-order reference; null/blank is displayed as a dash.",
                example: null,
            },
            Project: {
                allOf: [
                    {
                        $ref: "#/components/schemas/PlanningMonitorProject",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current Project identity/code/name. Missing labels must not erase retained history.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000081",
                    code: "PRJ-2026-0001",
                    name: "Example Project",
                    Customer: {
                        id: "019a3210-0000-7000-8000-000000000082",
                        company: "Example Construction",
                    },
                },
            },
            panelLineCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Number of all saved PANEL lines in this Sales Order; excludes ACCESSORY and counts each line once.",
                example: 5,
            },
            fullLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "PANEL lines whose committed planned PCS equals ordered PCS.",
                example: 2,
            },
            partialLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "PANEL lines with positive committed planned PCS and positive remaining PCS.",
                example: 2,
            },
            notPlannedLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description: "PANEL lines with zero committed planned PCS.",
                example: 1,
            },
            planningStatus: {
                type: "string",
                enum: ["NOT_PLANNED", "PARTIAL", "FULL"],
                nullable: false,
                description:
                    "NOT_PLANNED, PARTIAL or FULL for the displayed SO/line. A whole SO mixing Full and Not Planned lines is PARTIAL.",
                example: "PARTIAL",
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Record.",
        example: {
            id: 101,
            orderCode: "PRJ-2026-0001/2026/11/000101",
            customerPoNumber: null,
            Project: {
                id: "019a3210-0000-7000-8000-000000000081",
                code: "PRJ-2026-0001",
                name: "Example Project",
                Customer: {
                    id: "019a3210-0000-7000-8000-000000000082",
                    company: "Example Construction",
                },
            },
            panelLineCount: 5,
            fullLineCount: 2,
            partialLineCount: 2,
            notPlannedLineCount: 1,
            planningStatus: "PARTIAL",
        },
    },
    PlanningMonitorOverview: {
        type: "object",
        required: [
            "id",
            "orderCode",
            "customerPoNumber",
            "Project",
            "panelLineCount",
            "fullLineCount",
            "partialLineCount",
            "notPlannedLineCount",
            "planningStatus",
            "status",
        ],
        properties: {
            id: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Existing numeric Sales Order header ID, not a planning UUID.",
                example: 101,
            },
            orderCode: {
                type: "string",
                nullable: false,
                maxLength: 35,
                description:
                    "Application Sales Order business code (UI Order ID), distinct from bcSalesOrderNo.",
                example: "PRJ-2026-0001/2026/11/000101",
            },
            customerPoNumber: {
                type: "string",
                nullable: true,
                maxLength: 35,
                description:
                    "Current customer purchase-order reference; null/blank is displayed as a dash.",
                example: null,
            },
            Project: {
                allOf: [
                    {
                        $ref: "#/components/schemas/PlanningMonitorProject",
                    },
                ],
                nullable: true,
                type: "object",
                description:
                    "Optional current Project identity/code/name. Missing labels must not erase retained history.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000081",
                    code: "PRJ-2026-0001",
                    name: "Example Project",
                    Customer: {
                        id: "019a3210-0000-7000-8000-000000000082",
                        company: "Example Construction",
                    },
                },
            },
            panelLineCount: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Number of all saved PANEL lines in this Sales Order; excludes ACCESSORY and counts each line once.",
                example: 5,
            },
            fullLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "PANEL lines whose committed planned PCS equals ordered PCS.",
                example: 2,
            },
            partialLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "PANEL lines with positive committed planned PCS and positive remaining PCS.",
                example: 2,
            },
            notPlannedLineCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description: "PANEL lines with zero committed planned PCS.",
                example: 1,
            },
            planningStatus: {
                type: "string",
                enum: ["NOT_PLANNED", "PARTIAL", "FULL"],
                nullable: false,
                description:
                    "NOT_PLANNED, PARTIAL or FULL for the displayed SO/line. A whole SO mixing Full and Not Planned lines is PARTIAL.",
                example: "PARTIAL",
            },
            status: {
                type: "string",
                enum: [
                    "order_created",
                    "order_rejected_by_customer",
                    "order_sent",
                    "order_rejected_by_admin",
                    "order_confirmed",
                    "order_cancelled",
                    "on_delivery",
                    "delivered",
                ],
                nullable: false,
                description:
                    "Current Sales Order status. An SO remains eligible once firstConfirmedAt is present, regardless of this status.",
                example: "order_confirmed",
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Overview.",
        example: {
            id: 101,
            orderCode: "PRJ-2026-0001/2026/11/000101",
            customerPoNumber: null,
            Project: {
                id: "019a3210-0000-7000-8000-000000000081",
                code: "PRJ-2026-0001",
                name: "Example Project",
                Customer: {
                    id: "019a3210-0000-7000-8000-000000000082",
                    company: "Example Construction",
                },
            },
            panelLineCount: 5,
            fullLineCount: 2,
            partialLineCount: 2,
            notPlannedLineCount: 1,
            planningStatus: "PARTIAL",
            status: "order_confirmed",
        },
    },
    PlanningMonitorAllocation: {
        type: "object",
        required: [
            "id",
            "planningId",
            "planningCode",
            "bcProdOrderNo",
            "yardCode",
            "laneCode",
            "allocatedQty",
            "returnedPcs",
            "currentPlannedPcs",
        ],
        properties: {
            returnedPcs: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 4294967295,
                description:
                    "Returned SO-owned PCS: zero before saved Lane validation; afterward allocatedQty minus stockInPcs. Preserve historical allocatedQty.",
                example: 0,
            },
            currentPlannedPcs: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 4294967295,
                description:
                    "Current SO commitment = allocatedQty - returnedPcs; zero is valid. Sum currentPlannedPcs across this line allocations must equal the persisted SO qtyProductionPlanned within the existing snapshot.",
                example: 25,
            },
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Allocation record.",
                example: "019a3210-0000-7000-8000-000000000061",
            },
            planningId: {
                type: "string",
                format: "uuid",
                nullable: false,
                description:
                    "Saved planning UUID used to navigate to Planning Detail under its separate read permission.",
                example: "019a3210-0000-7000-8000-000000000001",
            },
            planningCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Issued monthly planning business code; unchanged on Draft edits or Process.",
                example: "PP-2611-00001",
            },
            bcProdOrderNo: {
                type: "string",
                nullable: true,
                maxLength: 20,
                description:
                    "BC-assigned Production Order document number; null in the current local-only scope.",
                example: null,
            },
            yardCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Accepted historical Yard code from the saved planning header.",
                example: "M1",
            },
            laneCode: {
                type: "string",
                nullable: false,
                maxLength: 20,
                description:
                    "Physical Lane code captured in the saved planning Lane snapshot.",
                example: "M1-01",
            },
            allocatedQty: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Original positive Initial Plan PCS, read from PO Line allocatedQty and unchanged by Validate/SO release.",
                example: 25,
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Allocation.",
        example: {
            id: "019a3210-0000-7000-8000-000000000061",
            planningId: "019a3210-0000-7000-8000-000000000001",
            planningCode: "PP-2611-00001",
            bcProdOrderNo: null,
            yardCode: "M1",
            laneCode: "M1-01",
            allocatedQty: 25,
            returnedPcs: 0,
            currentPlannedPcs: 25,
        },
    },
    PlanningMonitorLine: {
        type: "object",
        required: [
            "id",
            "displayOrder",
            "snapProductCode",
            "snapProductName",
            "itemCode",
            "lengthMm",
            "quantity",
            "qtyProductionPlanned",
            "qtyRemainingToPlan",
            "planningStatus",
            "allocations",
        ],
        properties: {
            id: {
                type: "string",
                format: "uuid",
                nullable: false,
                description: "UUID identifying this Line record.",
                example: "019a3210-0000-7000-8000-000000000091",
            },
            displayOrder: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 65535,
                description:
                    "Existing saved Sales Order line number, not a new planning Source ordering column.",
                example: 1,
            },
            snapProductCode: {
                type: "string",
                nullable: false,
                maxLength: 40,
                description:
                    "Product code saved on the SO line, distinct from the length-specific item code.",
                example: "PANEL-A",
            },
            snapProductName: {
                type: "string",
                nullable: false,
                maxLength: 150,
                description:
                    "Product name saved on the SO line; no current master refresh is required for Monitor.",
                example: "Panel A",
            },
            itemCode: {
                type: "string",
                nullable: true,
                maxLength: 40,
                description:
                    "Length-specific item code. Nullable existing SO/current read values are preserved; this does not relax planning write eligibility.",
                example: "PC10064076002250N00",
            },
            lengthMm: {
                type: "integer",
                nullable: true,
                minimum: 1,
                maximum: 65535,
                description:
                    "Panel length in integer millimeters. SO uses its saved line length; custom input must satisfy current length rules.",
                example: 2250,
            },
            quantity: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 4294967295,
                description:
                    "Ordered SO-line PCS. Planning Process leaves this value unchanged.",
                example: 100,
            },
            qtyProductionPlanned: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 4294967295,
                description:
                    "Current committed SO-line PCS from the persisted qtyProductionPlanned counter: Process adds and committed Lane Validate releases only SO-owned gaps. Equals SUM(currentPlannedPcs), not SUM(original allocatedQty); Draft contributes zero. IN/OUT do not change it.",
                example: 50,
            },
            qtyRemainingToPlan: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 4294967295,
                description:
                    "SO ordered quantity minus committed planning PCS; never silently clamp inconsistent data.",
                example: 50,
            },
            planningStatus: {
                type: "string",
                enum: ["NOT_PLANNED", "PARTIAL", "FULL"],
                nullable: false,
                description:
                    "NOT_PLANNED, PARTIAL or FULL for the displayed SO/line. A whole SO mixing Full and Not Planned lines is PARTIAL.",
                example: "PARTIAL",
            },
            allocations: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/PlanningMonitorAllocation",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Planning Monitor Line.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        planningId: "019a3210-0000-7000-8000-000000000001",
                        planningCode: "PP-2611-00001",
                        bcProdOrderNo: null,
                        yardCode: "M1",
                        laneCode: "M1-01",
                        allocatedQty: 25,
                        returnedPcs: 0,
                        currentPlannedPcs: 25,
                    },
                },
                maxItems: 1000,
                nullable: false,
                description:
                    "All historical Processed SO allocations for this visible line, including currentPlannedPcs=0. Sum currentPlannedPcs, not original allocatedQty, equals qtyProductionPlanned in the existing read snapshot. Combined maximum is 1000 across the response; overflow fails with 400, never truncation.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000061",
                        planningId: "019a3210-0000-7000-8000-000000000001",
                        planningCode: "PP-2611-00001",
                        bcProdOrderNo: null,
                        yardCode: "M1",
                        laneCode: "M1-01",
                        allocatedQty: 25,
                        returnedPcs: 0,
                        currentPlannedPcs: 25,
                    },
                    {
                        id: "019a3210-0000-7000-8000-000000000062",
                        planningId: "019a3210-0000-7000-8000-000000000009",
                        planningCode: "PP-2611-00002",
                        bcProdOrderNo: null,
                        yardCode: "M2",
                        laneCode: "M2-01",
                        allocatedQty: 25,
                        returnedPcs: 0,
                        currentPlannedPcs: 25,
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Line.",
        example: {
            id: "019a3210-0000-7000-8000-000000000091",
            displayOrder: 1,
            snapProductCode: "PANEL-A",
            snapProductName: "Panel A",
            itemCode: "PC10064076002250N00",
            lengthMm: 2250,
            quantity: 100,
            qtyProductionPlanned: 50,
            qtyRemainingToPlan: 50,
            planningStatus: "PARTIAL",
            allocations: [
                {
                    id: "019a3210-0000-7000-8000-000000000061",
                    planningId: "019a3210-0000-7000-8000-000000000001",
                    planningCode: "PP-2611-00001",
                    bcProdOrderNo: null,
                    yardCode: "M1",
                    laneCode: "M1-01",
                    allocatedQty: 25,
                    returnedPcs: 0,
                    currentPlannedPcs: 25,
                },
                {
                    id: "019a3210-0000-7000-8000-000000000062",
                    planningId: "019a3210-0000-7000-8000-000000000009",
                    planningCode: "PP-2611-00002",
                    bcProdOrderNo: null,
                    yardCode: "M2",
                    laneCode: "M2-01",
                    allocatedQty: 25,
                    returnedPcs: 0,
                    currentPlannedPcs: 25,
                },
            ],
        },
    },
    PlanningMonitorList: {
        type: "object",
        required: ["count", "records", "page", "pageSize", "pageNum"],
        properties: {
            count: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Number of matching parent records before pagination, not the number of nested allocations or PCS.",
                example: 1,
            },
            records: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/PlanningMonitorRecord",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Planning Monitor List.",
                    example: {
                        id: 101,
                        orderCode: "PRJ-2026-0001/2026/11/000101",
                        customerPoNumber: null,
                        Project: {
                            id: 101,
                            code: "PP-2611-00001",
                            name: "Main Yard",
                            Customer: {
                                id: "019a3210-0000-7000-8000-000000000001",
                                company: "Example Construction",
                            },
                        },
                        panelLineCount: 5,
                        fullLineCount: 2,
                        partialLineCount: 2,
                        notPlannedLineCount: 1,
                        planningStatus: "NOT_PLANNED",
                    },
                },
                nullable: false,
                description:
                    "Requested bounded page of matching records. Empty matches/out-of-range pages return an empty array.",
                example: [
                    {
                        id: 101,
                        orderCode: "PRJ-2026-0001/2026/11/000101",
                        customerPoNumber: null,
                        Project: {
                            id: "019a3210-0000-7000-8000-000000000081",
                            code: "PRJ-2026-0001",
                            name: "Example Project",
                            Customer: {
                                id: "019a3210-0000-7000-8000-000000000082",
                                company: "Example Construction",
                            },
                        },
                        panelLineCount: 5,
                        fullLineCount: 2,
                        partialLineCount: 2,
                        notPlannedLineCount: 1,
                        planningStatus: "PARTIAL",
                    },
                ],
            },
            page: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Requested one-based page number; safe pagination arithmetic is required.",
                example: 1,
            },
            pageSize: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 100,
                description:
                    "Maximum parent records returned on this page; Monitor Lines defaults to 10 and is capped at 20.",
                example: 10,
            },
            pageNum: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Total pages computed as ceil(count / pageSize); zero when count is zero.",
                example: 1,
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor List.",
        example: {
            count: 1,
            records: [
                {
                    id: 101,
                    orderCode: "PRJ-2026-0001/2026/11/000101",
                    customerPoNumber: null,
                    Project: {
                        id: "019a3210-0000-7000-8000-000000000081",
                        code: "PRJ-2026-0001",
                        name: "Example Project",
                        Customer: {
                            id: "019a3210-0000-7000-8000-000000000082",
                            company: "Example Construction",
                        },
                    },
                    panelLineCount: 5,
                    fullLineCount: 2,
                    partialLineCount: 2,
                    notPlannedLineCount: 1,
                    planningStatus: "PARTIAL",
                },
            ],
            page: 1,
            pageSize: 10,
            pageNum: 1,
        },
    },
    PlanningMonitorLines: {
        type: "object",
        required: ["count", "records", "page", "pageSize", "pageNum"],
        properties: {
            count: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Number of matching parent records before pagination, not the number of nested allocations or PCS.",
                example: 1,
            },
            records: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/PlanningMonitorLine",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Planning Monitor Lines.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        displayOrder: 1,
                        snapProductCode: "PANEL-A",
                        snapProductName: "Panel A",
                        itemCode: "PC10064076002250N00",
                        lengthMm: 2250,
                        quantity: 100,
                        qtyProductionPlanned: 50,
                        qtyRemainingToPlan: 50,
                        planningStatus: "NOT_PLANNED",
                        allocations: [],
                    },
                },
                nullable: false,
                description:
                    "Requested bounded page of matching records. Empty matches/out-of-range pages return an empty array.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000091",
                        displayOrder: 1,
                        snapProductCode: "PANEL-A",
                        snapProductName: "Panel A",
                        itemCode: "PC10064076002250N00",
                        lengthMm: 2250,
                        quantity: 100,
                        qtyProductionPlanned: 50,
                        qtyRemainingToPlan: 50,
                        planningStatus: "PARTIAL",
                        allocations: [
                            {
                                id: "019a3210-0000-7000-8000-000000000061",
                                planningId:
                                    "019a3210-0000-7000-8000-000000000001",
                                planningCode: "PP-2611-00001",
                                bcProdOrderNo: null,
                                yardCode: "M1",
                                laneCode: "M1-01",
                                allocatedQty: 25,
                                returnedPcs: 0,
                                currentPlannedPcs: 25,
                            },
                            {
                                id: "019a3210-0000-7000-8000-000000000062",
                                planningId:
                                    "019a3210-0000-7000-8000-000000000009",
                                planningCode: "PP-2611-00002",
                                bcProdOrderNo: null,
                                yardCode: "M2",
                                laneCode: "M2-01",
                                allocatedQty: 25,
                                returnedPcs: 0,
                                currentPlannedPcs: 25,
                            },
                        ],
                    },
                ],
            },
            page: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 9007199254740991,
                description:
                    "Requested one-based page number; safe pagination arithmetic is required.",
                example: 1,
            },
            pageSize: {
                type: "integer",
                nullable: false,
                minimum: 1,
                maximum: 20,
                description:
                    "Maximum parent records returned on this page; Monitor Lines defaults to 10 and is capped at 20.",
                example: 10,
            },
            pageNum: {
                type: "integer",
                nullable: false,
                minimum: 0,
                maximum: 9007199254740991,
                description:
                    "Total pages computed as ceil(count / pageSize); zero when count is zero.",
                example: 1,
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Lines.",
        example: {
            count: 1,
            records: [
                {
                    id: "019a3210-0000-7000-8000-000000000091",
                    displayOrder: 1,
                    snapProductCode: "PANEL-A",
                    snapProductName: "Panel A",
                    itemCode: "PC10064076002250N00",
                    lengthMm: 2250,
                    quantity: 100,
                    qtyProductionPlanned: 50,
                    qtyRemainingToPlan: 50,
                    planningStatus: "PARTIAL",
                    allocations: [
                        {
                            id: "019a3210-0000-7000-8000-000000000061",
                            planningId: "019a3210-0000-7000-8000-000000000001",
                            planningCode: "PP-2611-00001",
                            bcProdOrderNo: null,
                            yardCode: "M1",
                            laneCode: "M1-01",
                            allocatedQty: 25,
                            returnedPcs: 0,
                            currentPlannedPcs: 25,
                        },
                        {
                            id: "019a3210-0000-7000-8000-000000000062",
                            planningId: "019a3210-0000-7000-8000-000000000009",
                            planningCode: "PP-2611-00002",
                            bcProdOrderNo: null,
                            yardCode: "M2",
                            laneCode: "M2-01",
                            allocatedQty: 25,
                            returnedPcs: 0,
                            currentPlannedPcs: 25,
                        },
                    ],
                },
            ],
            page: 1,
            pageSize: 10,
            pageNum: 1,
        },
    },
    RealPlanningYardsResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningYardOption",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Yards Response.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                        name: "Main Yard",
                    },
                },
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000002",
                        code: "M1",
                        name: "Main Yard",
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Yards Response.",
        example: {
            message: "Data retrieved successfully",
            data: [
                {
                    id: "019a3210-0000-7000-8000-000000000002",
                    code: "M1",
                    name: "Main Yard",
                },
            ],
        },
    },
    RealPlanningHistoricalYardsResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningHistoricalYardOption",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description:
                        "Contract for Real Planning Historical Yards Response.",
                    example: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                    },
                },
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000002",
                        code: "M1",
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Historical Yards Response.",
        example: {
            message: "Data retrieved successfully",
            data: [
                {
                    id: "019a3210-0000-7000-8000-000000000002",
                    code: "M1",
                },
            ],
        },
    },
    RealPlanningLaneOptionsResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningLaneOptions",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                    code: "M1",
                    name: "Main Yard",
                    lanes: [
                        {
                            BcResourceId:
                                "019a3210-0000-7000-8000-000000000003",
                            no: "M1-01",
                            name: "Main Yard",
                            laneStatus: "CONFIGURED",
                            capacityMm: 100000,
                            disabledReason: null,
                        },
                    ],
                },
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: {
                YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                code: "M1",
                name: "Main Yard",
                lanes: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M1-01",
                        name: "Lane 01",
                        laneStatus: "CONFIGURED",
                        capacityMm: 100000,
                        disabledReason: null,
                    },
                ],
            },
        },
        nullable: false,
        description: "Contract for Real Planning Lane Options Response.",
    },
    RealPlanningListResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningList",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    count: 1,
                    records: [
                        {
                            id: "019a3210-0000-7000-8000-000000000001",
                            code: "PP-2611-00001",
                            status: "DRAFT",
                            version: 3,
                            productionDueDate: "2026-11-25",
                            sourceCategory: "WITHOUT_SALES_ORDER",
                            salesOrderCount: 0,
                            yardCode: "M1",
                            laneCount: 1,
                            totalPcs: 8,
                            totalBundles: 2,
                            stockInBundles: 0,
                            concreteVolumeM3: "0.456000",
                            volumeState: "COMPLETE",
                            CreatedByAccount: {
                                id: "019a3210-0000-7000-8000-000000000083",
                                fullName: "Production Admin",
                            },
                            permissions: {
                                canEdit: false,
                                canDelete: false,
                            },
                        },
                    ],
                    page: 1,
                    pageSize: 10,
                    pageNum: 1,
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning List Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                count: 1,
                records: [
                    {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                        status: "DRAFT",
                        version: 3,
                        productionDueDate: "2026-11-25",
                        sourceCategory: "WITHOUT_SALES_ORDER",
                        salesOrderCount: 0,
                        yardCode: "M1",
                        laneCount: 1,
                        totalPcs: 8,
                        totalBundles: 2,
                        stockInBundles: 0,
                        concreteVolumeM3: "0.456000",
                        volumeState: "COMPLETE",
                        CreatedByAccount: {
                            id: "019a3210-0000-7000-8000-000000000083",
                            fullName: "Production Admin",
                        },
                        permissions: {
                            canEdit: false,
                            canDelete: false,
                        },
                    },
                ],
                page: 1,
                pageSize: 10,
                pageNum: 1,
            },
        },
    },
    RealPlanningDetailResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningDetail",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "PP-2611-00001",
                    status: "DRAFT",
                    version: 3,
                    productionDueDate: "2026-11-25",
                    sourceCategory: "WITHOUT_SALES_ORDER",
                    salesOrderCount: 0,
                    yardCode: "M1",
                    laneCount: 1,
                    totalPcs: 8,
                    totalBundles: 2,
                    stockInBundles: 0,
                    stockInPcs: 0,
                    stockOutBundles: 0,
                    concreteVolumeM3: "0.456000",
                    volumeState: "COMPLETE",
                    CreatedByAccount: {
                        id: "019a3210-0000-7000-8000-000000000083",
                        fullName: "Production Admin",
                    },
                    permissions: {
                        canEdit: false,
                        canDelete: false,
                    },
                    YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                    yardName: "Main Yard",
                    totalLengthMm: 18000,
                    createdAt: "2026-11-22T01:00:00Z",
                    updatedAt: null,
                    processedAt: null,
                    ProcessedByAccount: null,
                    sources: [
                        {
                            id: "019a3210-0000-7000-8000-000000000011",
                            sourceType: "WITHOUT_SO",
                            OrderId: null,
                            OrderItemId: null,
                            ProductMasterId:
                                "019a3210-0000-7000-8000-000000000021",
                            productCodeSnapshot: "PANEL-A",
                            itemCodeSnapshot: "PC10064076002250N00",
                            productNameSnapshot: "Panel A",
                            lengthMm: 2250,
                            plannedQty: 8,
                            thicknessMm: 100,
                            diameterMm: 64,
                            minPcsPerBundle: 4,
                            maxPcsPerBundle: 6,
                            widthMm: 760,
                            dryWeightPerM2: "79.00",
                            densityUsedKgPerM3: 2370,
                            isDensityEstimated: false,
                            concreteVolumeM3: "0.456000",
                            orderCode: null,
                            customerPoNumber: null,
                            displayOrder: null,
                            Project: null,
                            Customer: null,
                        },
                    ],
                    lanes: [
                        {
                            id: "019a3210-0000-7000-8000-000000000041",
                            BcResourceId:
                                "019a3210-0000-7000-8000-000000000003",
                            laneCode: "M1-01",
                            capacityMm: 100000,
                            usedMm: 18000,
                            balanceMm: 82000,
                        },
                    ],
                    pos: [
                        {
                            id: "019a3210-0000-7000-8000-000000000051",
                            poType: "REGULAR",
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            bcProdOrderNo: null,
                            bcProductionOrderCreateStatus: null,
                        },
                    ],
                    poLines: [
                        {
                            id: "019a3210-0000-7000-8000-000000000061",
                            ProductionPlanningPoId:
                                "019a3210-0000-7000-8000-000000000051",
                            ProductionPlanningSourceId:
                                "019a3210-0000-7000-8000-000000000011",
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            allocatedQty: 8,
                            bundleCount: 2,
                        },
                    ],
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning Detail Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                id: "019a3210-0000-7000-8000-000000000001",
                code: "PP-2611-00001",
                status: "DRAFT",
                version: 3,
                productionDueDate: "2026-11-25",
                sourceCategory: "WITHOUT_SALES_ORDER",
                salesOrderCount: 0,
                yardCode: "M1",
                laneCount: 1,
                totalPcs: 8,
                totalBundles: 2,
                stockInBundles: 0,
                stockInPcs: 0,
                stockOutBundles: 0,
                concreteVolumeM3: "0.456000",
                volumeState: "COMPLETE",
                CreatedByAccount: {
                    id: "019a3210-0000-7000-8000-000000000083",
                    fullName: "Production Admin",
                },
                permissions: {
                    canEdit: false,
                    canDelete: false,
                },
                YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                yardName: "Main Yard",
                totalLengthMm: 18000,
                createdAt: "2026-11-22T01:00:00Z",
                updatedAt: null,
                processedAt: null,
                ProcessedByAccount: null,
                sources: [
                    {
                        id: "019a3210-0000-7000-8000-000000000011",
                        sourceType: "WITHOUT_SO",
                        OrderId: null,
                        OrderItemId: null,
                        ProductMasterId: "019a3210-0000-7000-8000-000000000021",
                        productCodeSnapshot: "PANEL-A",
                        itemCodeSnapshot: "PC10064076002250N00",
                        productNameSnapshot: "Panel A",
                        lengthMm: 2250,
                        plannedQty: 8,
                        thicknessMm: 100,
                        diameterMm: 64,
                        minPcsPerBundle: 4,
                        maxPcsPerBundle: 6,
                        widthMm: 760,
                        dryWeightPerM2: "79.00",
                        densityUsedKgPerM3: 2370,
                        isDensityEstimated: false,
                        concreteVolumeM3: "0.456000",
                        orderCode: null,
                        customerPoNumber: null,
                        displayOrder: null,
                        Project: null,
                        Customer: null,
                    },
                ],
                lanes: [
                    {
                        id: "019a3210-0000-7000-8000-000000000041",
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        laneCode: "M1-01",
                        capacityMm: 100000,
                        usedMm: 18000,
                        balanceMm: 82000,
                    },
                ],
                pos: [
                    {
                        id: "019a3210-0000-7000-8000-000000000051",
                        poType: "REGULAR",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        bcProdOrderNo: null,
                        bcProductionOrderCreateStatus: null,
                    },
                ],
                poLines: [
                    {
                        id: "019a3210-0000-7000-8000-000000000061",
                        ProductionPlanningPoId:
                            "019a3210-0000-7000-8000-000000000051",
                        ProductionPlanningSourceId:
                            "019a3210-0000-7000-8000-000000000011",
                        ProductionPlanningLaneId:
                            "019a3210-0000-7000-8000-000000000041",
                        allocatedQty: 8,
                        bundleCount: 2,
                    },
                ],
            },
        },
    },
    RealPlanningBundlePageResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningBundlePage",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    count: 1,
                    records: [
                        {
                            id: "019a3210-0000-7000-8000-000000000071",
                            ProductionPlanningPoLineId:
                                "019a3210-0000-7000-8000-000000000061",
                            bundleCode: null,
                            status: null,
                            stockInGapAt: null,
                            piecesCount: 4,
                        },
                    ],
                    page: 1,
                    pageSize: 10,
                    pageNum: 1,
                    version: 3,
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning Bundle Page Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                count: 1,
                records: [
                    {
                        id: "019a3210-0000-7000-8000-000000000071",
                        ProductionPlanningPoLineId:
                            "019a3210-0000-7000-8000-000000000061",
                        bundleCode: null,
                        status: null,
                        stockInGapAt: null,
                        piecesCount: 4,
                    },
                ],
                page: 1,
                pageSize: 10,
                pageNum: 1,
                version: 3,
            },
        },
    },
    RealPlanningEditResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningEditData",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    draft: {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "PP-2611-00001",
                        version: 3,
                        productionDueDate: "2026-11-25",
                        YardConfigurationId:
                            "019a3210-0000-7000-8000-000000000002",
                        sources: [
                            {
                                id: "019a3210-0000-7000-8000-000000000011",
                                sourceType: "WITHOUT_SO",
                                OrderId: null,
                                OrderItemId: null,
                                ProductMasterId:
                                    "019a3210-0000-7000-8000-000000000021",
                                productCodeSnapshot: "PANEL-A",
                                itemCodeSnapshot: "PC10064076002250N00",
                                productNameSnapshot: "Panel A",
                                lengthMm: 2250,
                                plannedQty: 8,
                                thicknessMm: 100,
                                diameterMm: 64,
                                minPcsPerBundle: 4,
                                maxPcsPerBundle: 6,
                                widthMm: 760,
                                dryWeightPerM2: "79.00",
                                densityUsedKgPerM3: 2370,
                                isDensityEstimated: false,
                                concreteVolumeM3: "0.456000",
                                orderCode: null,
                                customerPoNumber: null,
                                displayOrder: null,
                                Project: null,
                                Customer: null,
                            },
                        ],
                        lanes: [
                            {
                                id: "019a3210-0000-7000-8000-000000000041",
                                BcResourceId:
                                    "019a3210-0000-7000-8000-000000000003",
                                laneCode: "M1-01",
                                capacityMm: 100000,
                            },
                        ],
                        bundleGroups: [
                            {
                                ProductionPlanningSourceId:
                                    "019a3210-0000-7000-8000-000000000011",
                                ProductionPlanningLaneId:
                                    "019a3210-0000-7000-8000-000000000041",
                                piecesCount: 4,
                                bundleCount: 2,
                            },
                        ],
                    },
                    current: {
                        salesOrders: [],
                        sources: [
                            {
                                ProductionPlanningSourceId:
                                    "019a3210-0000-7000-8000-000000000011",
                                ProductMasterId:
                                    "019a3210-0000-7000-8000-000000000021",
                                itemCode: "PC10064076002250N00",
                                lengthMm: 2250,
                                quantity: null,
                                qtyProductionPlanned: null,
                                qtyRemainingToPlan: null,
                                thicknessMm: 100,
                                diameterMm: 64,
                                panelType: "XS",
                                minPcsPerBundle: 4,
                                maxPcsPerBundle: 6,
                                minLengthMm: 1,
                                maxLengthMm: 9999,
                                lengthStepMm: 1,
                                widthMm: 760,
                                dryWeightPerM2: "79.00",
                                concreteDensityKgPerM3: 2370,
                                densityUsedKgPerM3: 2370,
                                isDensityEstimated: false,
                                concreteVolumeM3: "0.456000",
                            },
                        ],
                        yard: {
                            id: "019a3210-0000-7000-8000-000000000002",
                            name: "Main Yard",
                            status: "ACTIVE",
                        },
                        lanes: [
                            {
                                ProductionPlanningLaneId:
                                    "019a3210-0000-7000-8000-000000000041",
                                laneStatus: "CONFIGURED",
                                capacityMm: 100000,
                            },
                        ],
                        volumeState: "COMPLETE",
                        concreteVolumeM3: "0.456000",
                    },
                    validation: {
                        requiresReset: false,
                        issues: [],
                    },
                },
            },
        },
        nullable: false,
        description: "Contract for Real Planning Edit Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                draft: {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "PP-2611-00001",
                    version: 3,
                    productionDueDate: "2026-11-25",
                    YardConfigurationId: "019a3210-0000-7000-8000-000000000002",
                    sources: [
                        {
                            id: "019a3210-0000-7000-8000-000000000011",
                            sourceType: "WITHOUT_SO",
                            OrderId: null,
                            OrderItemId: null,
                            ProductMasterId:
                                "019a3210-0000-7000-8000-000000000021",
                            productCodeSnapshot: "PANEL-A",
                            itemCodeSnapshot: "PC10064076002250N00",
                            productNameSnapshot: "Panel A",
                            lengthMm: 2250,
                            plannedQty: 8,
                            thicknessMm: 100,
                            diameterMm: 64,
                            minPcsPerBundle: 4,
                            maxPcsPerBundle: 6,
                            widthMm: 760,
                            dryWeightPerM2: "79.00",
                            densityUsedKgPerM3: 2370,
                            isDensityEstimated: false,
                            concreteVolumeM3: "0.456000",
                            orderCode: null,
                            customerPoNumber: null,
                            displayOrder: null,
                            Project: null,
                            Customer: null,
                        },
                    ],
                    lanes: [
                        {
                            id: "019a3210-0000-7000-8000-000000000041",
                            BcResourceId:
                                "019a3210-0000-7000-8000-000000000003",
                            laneCode: "M1-01",
                            capacityMm: 100000,
                        },
                    ],
                    bundleGroups: [
                        {
                            ProductionPlanningSourceId:
                                "019a3210-0000-7000-8000-000000000011",
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            piecesCount: 4,
                            bundleCount: 2,
                        },
                    ],
                },
                current: {
                    salesOrders: [],
                    sources: [
                        {
                            ProductionPlanningSourceId:
                                "019a3210-0000-7000-8000-000000000011",
                            ProductMasterId:
                                "019a3210-0000-7000-8000-000000000021",
                            itemCode: "PC10064076002250N00",
                            lengthMm: 2250,
                            quantity: null,
                            qtyProductionPlanned: null,
                            qtyRemainingToPlan: null,
                            thicknessMm: 100,
                            diameterMm: 64,
                            panelType: "XS",
                            minPcsPerBundle: 4,
                            maxPcsPerBundle: 6,
                            minLengthMm: 1,
                            maxLengthMm: 9999,
                            lengthStepMm: 1,
                            widthMm: 760,
                            dryWeightPerM2: "79.00",
                            concreteDensityKgPerM3: 2370,
                            densityUsedKgPerM3: 2370,
                            isDensityEstimated: false,
                            concreteVolumeM3: "0.456000",
                        },
                    ],
                    yard: {
                        id: "019a3210-0000-7000-8000-000000000002",
                        name: "Main Yard",
                        status: "ACTIVE",
                    },
                    lanes: [
                        {
                            ProductionPlanningLaneId:
                                "019a3210-0000-7000-8000-000000000041",
                            laneStatus: "CONFIGURED",
                            capacityMm: 100000,
                        },
                    ],
                    volumeState: "COMPLETE",
                    concreteVolumeM3: "0.456000",
                },
                validation: {
                    requiresReset: false,
                    issues: [],
                },
            },
        },
    },
    RealPlanningMutationResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data created successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/RealPlanningMutation",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "PP-2611-00001",
                    status: "DRAFT",
                    version: 3,
                },
            },
        },
        example: {
            message: "Data updated successfully",
            data: {
                id: "019a3210-0000-7000-8000-000000000001",
                code: "PP-2611-00001",
                status: "DRAFT",
                version: 4,
            },
        },
        nullable: false,
        description: "Contract for Real Planning Mutation Response.",
    },
    PlanningMonitorListResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/PlanningMonitorList",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    count: 1,
                    records: [
                        {
                            id: 101,
                            orderCode: "PRJ-2026-0001/2026/11/000101",
                            customerPoNumber: null,
                            Project: {
                                id: "019a3210-0000-7000-8000-000000000081",
                                code: "PRJ-2026-0001",
                                name: "Example Project",
                                Customer: {
                                    id: "019a3210-0000-7000-8000-000000000082",
                                    company: "Example Construction",
                                },
                            },
                            panelLineCount: 5,
                            fullLineCount: 2,
                            partialLineCount: 2,
                            notPlannedLineCount: 1,
                            planningStatus: "PARTIAL",
                        },
                    ],
                    page: 1,
                    pageSize: 10,
                    pageNum: 1,
                },
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor List Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                count: 1,
                records: [
                    {
                        id: 101,
                        orderCode: "PRJ-2026-0001/2026/11/000101",
                        customerPoNumber: null,
                        Project: {
                            id: "019a3210-0000-7000-8000-000000000081",
                            code: "PRJ-2026-0001",
                            name: "Example Project",
                            Customer: {
                                id: "019a3210-0000-7000-8000-000000000082",
                                company: "Example Construction",
                            },
                        },
                        panelLineCount: 5,
                        fullLineCount: 2,
                        partialLineCount: 2,
                        notPlannedLineCount: 1,
                        planningStatus: "PARTIAL",
                    },
                ],
                page: 1,
                pageSize: 10,
                pageNum: 1,
            },
        },
    },
    PlanningMonitorOverviewResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/PlanningMonitorOverview",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    id: 101,
                    orderCode: "PRJ-2026-0001/2026/11/000101",
                    customerPoNumber: null,
                    Project: {
                        id: "019a3210-0000-7000-8000-000000000081",
                        code: "PRJ-2026-0001",
                        name: "Example Project",
                        Customer: {
                            id: "019a3210-0000-7000-8000-000000000082",
                            company: "Example Construction",
                        },
                    },
                    panelLineCount: 5,
                    fullLineCount: 2,
                    partialLineCount: 2,
                    notPlannedLineCount: 1,
                    planningStatus: "PARTIAL",
                    status: "order_confirmed",
                },
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Overview Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                id: 101,
                orderCode: "PRJ-2026-0001/2026/11/000101",
                customerPoNumber: null,
                Project: {
                    id: "019a3210-0000-7000-8000-000000000081",
                    code: "PRJ-2026-0001",
                    name: "Example Project",
                    Customer: {
                        id: "019a3210-0000-7000-8000-000000000082",
                        company: "Example Construction",
                    },
                },
                panelLineCount: 5,
                fullLineCount: 2,
                partialLineCount: 2,
                notPlannedLineCount: 1,
                planningStatus: "PARTIAL",
                status: "order_confirmed",
            },
        },
    },
    PlanningMonitorLinesResponse: {
        type: "object",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                example: "Data retrieved successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
            data: {
                allOf: [
                    {
                        $ref: "#/components/schemas/PlanningMonitorLines",
                    },
                ],
                type: "object",
                nullable: false,
                description:
                    "Typed operation result. This endpoint is unavailable until its business implementation replaces the temporary 503 boundary.",
                example: {
                    count: 1,
                    records: [
                        {
                            id: "019a3210-0000-7000-8000-000000000091",
                            displayOrder: 1,
                            snapProductCode: "PANEL-A",
                            snapProductName: "Panel A",
                            itemCode: "PC10064076002250N00",
                            lengthMm: 2250,
                            quantity: 100,
                            qtyProductionPlanned: 50,
                            qtyRemainingToPlan: 50,
                            planningStatus: "PARTIAL",
                            allocations: [
                                {
                                    id: "019a3210-0000-7000-8000-000000000061",
                                    planningId:
                                        "019a3210-0000-7000-8000-000000000001",
                                    planningCode: "PP-2611-00001",
                                    bcProdOrderNo: null,
                                    yardCode: "M1",
                                    laneCode: "M1-01",
                                    allocatedQty: 25,
                                    returnedPcs: 0,
                                    currentPlannedPcs: 25,
                                },
                                {
                                    id: "019a3210-0000-7000-8000-000000000062",
                                    planningId:
                                        "019a3210-0000-7000-8000-000000000009",
                                    planningCode: "PP-2611-00002",
                                    bcProdOrderNo: null,
                                    yardCode: "M2",
                                    laneCode: "M2-01",
                                    allocatedQty: 25,
                                    returnedPcs: 0,
                                    currentPlannedPcs: 25,
                                },
                            ],
                        },
                    ],
                    page: 1,
                    pageSize: 10,
                    pageNum: 1,
                },
            },
        },
        nullable: false,
        description: "Contract for Planning Monitor Lines Response.",
        example: {
            message: "Data retrieved successfully",
            data: {
                count: 1,
                records: [
                    {
                        id: "019a3210-0000-7000-8000-000000000091",
                        displayOrder: 1,
                        snapProductCode: "PANEL-A",
                        snapProductName: "Panel A",
                        itemCode: "PC10064076002250N00",
                        lengthMm: 2250,
                        quantity: 100,
                        qtyProductionPlanned: 50,
                        qtyRemainingToPlan: 50,
                        planningStatus: "PARTIAL",
                        allocations: [
                            {
                                id: "019a3210-0000-7000-8000-000000000061",
                                planningId:
                                    "019a3210-0000-7000-8000-000000000001",
                                planningCode: "PP-2611-00001",
                                bcProdOrderNo: null,
                                yardCode: "M1",
                                laneCode: "M1-01",
                                allocatedQty: 25,
                                returnedPcs: 0,
                                currentPlannedPcs: 25,
                            },
                            {
                                id: "019a3210-0000-7000-8000-000000000062",
                                planningId:
                                    "019a3210-0000-7000-8000-000000000009",
                                planningCode: "PP-2611-00002",
                                bcProdOrderNo: null,
                                yardCode: "M2",
                                laneCode: "M2-01",
                                allocatedQty: 25,
                                returnedPcs: 0,
                                currentPlannedPcs: 25,
                            },
                        ],
                    },
                ],
                page: 1,
                pageSize: 10,
                pageNum: 1,
            },
        },
    },
    RealPlanningDeleteResponse: {
        type: "object",
        required: ["message"],
        properties: {
            message: {
                type: "string",
                example: "Data deleted successfully",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
            },
        },
        nullable: false,
        description: "Contract for Real Planning Delete Response.",
        example: {
            message: "Data deleted successfully",
        },
    },
    RealPlanningErrorResponse: {
        type: "object",
        required: ["message"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description:
                    "Localized success/error/validation text through existing EN/ID locale helpers. Do not parse it for control flow.",
                example:
                    "This planning changed. Reload it and review the latest data before continuing.",
            },
            code: {
                type: "string",
                enum: [
                    "PRODUCTION_PLANNING_CHANGED",
                    "PRODUCTION_PLANNING_NOT_DRAFT",
                    "PRODUCTION_PLANNING_REMAINING_INSUFFICIENT",
                    "PRODUCTION_PLANNING_PROCESS_KEY_CONFLICT",
                    "PRODUCTION_PLANNING_MONITOR_ALLOCATION_LIMIT",
                    "PRODUCTION_PLANNING_DATA_INCONSISTENT",
                    "PRODUCTION_PLANNING_NOT_READY",
                    "PLAN_REPORT_NOT_FOUND",
                    "PLAN_REPORT_LANE_ALREADY_VALIDATED",
                    "PLAN_REPORT_LANE_COMPLETED",
                    "PLAN_REPORT_LANE_NO_STOCK_IN",
                    "PLAN_REPORT_PROGRESS_CHANGED",
                ],
                nullable: false,
                description:
                    "Optional stable machine-readable category on generic Planning errors; required for agreed report 404/409 responses (see ProductionPlanReportErrorResponse). Report conflicts prefer Already Validated, Completed, No Stock In, then Expected Changed. Match codes rather than translated text.",
                example: "PRODUCTION_PLANNING_CHANGED",
            },
            details: {
                type: "object",
                additionalProperties: true,
                nullable: false,
                description:
                    "Optional bounded, sanitized structured diagnostic context; never raw DB errors, credentials or Process hash/key.",
                example: {},
            },
            errors: {
                type: "array",
                items: {
                    allOf: [
                        {
                            $ref: "#/components/schemas/RealPlanningIssue",
                        },
                    ],
                    type: "object",
                    nullable: false,
                    description: "Contract for Real Planning Error Response.",
                    example: {
                        path: "sources.0.plannedQty",
                        message: "Data retrieved successfully",
                    },
                },
                nullable: false,
                description:
                    "Optional localized field-validation feedback preserving original field paths.",
                example: [],
            },
        },
        example: {
            message:
                "This planning changed. Reload it and review the latest data before continuing.",
            code: "PRODUCTION_PLANNING_CHANGED",
        },
        nullable: false,
        description: "Contract for Real Planning Error Response.",
    },
};

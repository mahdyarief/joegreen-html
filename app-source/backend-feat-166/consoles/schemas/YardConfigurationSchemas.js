// Pure OpenAPI source definitions. Importing does not run generation or access services.
module.exports = {
    YardCandidateOption: {
        type: "object",
        nullable: false,
        description:
            "Available unconfigured Yard option; Inactive saved configurations also exclude their candidate.",
        required: ["id", "code", "suggestedName"],
        properties: {
            id: {
                type: "string",
                nullable: false,
                description: "Candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
                format: "uuid",
            },
            code: {
                type: "string",
                nullable: false,
                description: "Dynamic M/A prefix Yard code.",
                example: "M2",
                maxLength: 20,
            },
            suggestedName: {
                type: "string",
                nullable: false,
                description:
                    "Representative Resource name -> name2 -> Yard code fallback.",
                example: "M2 Lane 01",
                maxLength: 100,
            },
        },
        example: {
            id: "019a3210-0000-7000-8000-000000000002",
            code: "M2",
            suggestedName: "M2 Lane 01",
        },
    },
    YardCandidateLanes: {
        type: "object",
        nullable: false,
        description:
            "Complete available group for Create only; maximum 1,000 Lanes, never truncated.",
        required: [
            "YardCandidateId",
            "code",
            "suggestedName",
            "membershipVersion",
            "lanes",
        ],
        properties: {
            YardCandidateId: {
                type: "string",
                nullable: false,
                description: "Selected candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
                format: "uuid",
            },
            code: {
                type: "string",
                nullable: false,
                description: "Dynamic M/A prefix Yard code.",
                example: "M2",
                maxLength: 20,
            },
            suggestedName: {
                type: "string",
                nullable: false,
                description:
                    "Representative Resource name -> name2 -> Yard code fallback.",
                example: "M2 Lane 01",
                maxLength: 100,
            },
            membershipVersion: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            lanes: {
                type: "array",
                nullable: false,
                description: "Complete available Lane membership.",
                items: {
                    $ref: "#/components/schemas/YardAvailableLane",
                },
                minItems: 1,
                maxItems: 1000,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M2-01",
                        name: "M2 Lane 01",
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        no: "M2-02",
                        name: "M2 Lane 02",
                    },
                ],
            },
        },
        example: {
            YardCandidateId: "019a3210-0000-7000-8000-000000000002",
            code: "M2",
            suggestedName: "M2 Lane 01",
            membershipVersion: 1,
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    no: "M2-01",
                    name: "M2 Lane 01",
                },
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000004",
                    no: "M2-02",
                    name: "M2 Lane 02",
                },
            ],
        },
    },
    YardAvailableLane: {
        type: "object",
        nullable: false,
        description: "Available Resource display identity.",
        required: ["BcResourceId", "no", "name"],
        properties: {
            BcResourceId: {
                type: "string",
                nullable: false,
                description: "BC Resource local UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
                format: "uuid",
            },
            no: {
                type: "string",
                nullable: false,
                description: "Full BC Resource code.",
                example: "M2-01",
                maxLength: 20,
            },
            name: {
                type: "string",
                nullable: false,
                description:
                    "Nonblank Resource label, falling back to Resource code.",
                example: "M2 Lane 01",
                maxLength: 100,
            },
        },
        example: {
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            no: "M2-01",
            name: "M2 Lane 01",
        },
    },
    YardConfigurationRecord: {
        type: "object",
        nullable: false,
        description:
            "Saved Yard header with current effective capacity summary.",
        required: [
            "id",
            "code",
            "name",
            "status",
            "availableLaneCount",
            "yardCapacityMeters",
        ],
        properties: {
            id: {
                type: "string",
                nullable: false,
                description: "Configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000001",
                format: "uuid",
            },
            code: {
                type: "string",
                nullable: false,
                description: "Candidate Yard code.",
                example: "M2",
                maxLength: 20,
            },
            name: {
                type: "string",
                nullable: false,
                description: "Saved admin Yard name.",
                example: "Main Yard",
                minLength: 1,
                maxLength: 150,
            },
            status: {
                type: "string",
                nullable: false,
                description:
                    "Admin-owned status; independent of BC availability.",
                example: "ACTIVE",
                enum: ["ACTIVE", "INACTIVE"],
            },
            availableLaneCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                description: "Available eligible Lanes; Missing excluded.",
                example: 2,
            },
            yardCapacityMeters: {
                type: "number",
                nullable: true,
                description:
                    "Sum of all available valid capacities, null if any need configuration; zero if no Lanes available.",
                example: 200,
                minimum: 0,
            },
        },
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "M2",
            name: "Main Yard",
            status: "ACTIVE",
            availableLaneCount: 2,
            yardCapacityMeters: 200,
        },
    },
    YardConfigurationList: {
        type: "object",
        nullable: false,
        description:
            "Existing pagination shape, with aggregation limited to this page.",
        required: ["count", "records", "page", "pageSize", "pageNum"],
        properties: {
            count: {
                type: "integer",
                nullable: false,
                minimum: 0,
                description: "Total matching configurations before pagination.",
                example: 1,
            },
            records: {
                type: "array",
                nullable: false,
                description: "Requested page; empty when no matching rows.",
                items: {
                    $ref: "#/components/schemas/YardConfigurationRecord",
                },
                maxItems: 100,
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "M2",
                        name: "Main Yard",
                        status: "ACTIVE",
                        availableLaneCount: 2,
                        yardCapacityMeters: 200,
                    },
                ],
            },
            page: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description: "Requested one-based page.",
                example: 1,
            },
            pageSize: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description: "Page size.",
                example: 10,
                maximum: 100,
            },
            pageNum: {
                type: "integer",
                nullable: false,
                minimum: 0,
                description:
                    "Math.ceil(count/pageSize); zero for an empty result.",
                example: 1,
            },
        },
        example: {
            count: 1,
            records: [
                {
                    id: "019a3210-0000-7000-8000-000000000001",
                    code: "M2",
                    name: "Main Yard",
                    status: "ACTIVE",
                    availableLaneCount: 2,
                    yardCapacityMeters: 200,
                },
            ],
            page: 1,
            pageSize: 10,
            pageNum: 1,
        },
    },
    YardLaneDetail: {
        type: "object",
        nullable: false,
        description:
            "Reconciled Lane; invalid/Missing/returning capacities are null. Missing name is its saved label.",
        required: [
            "BcResourceId",
            "no",
            "name",
            "laneStatus",
            "capacityMeters",
        ],
        properties: {
            BcResourceId: {
                type: "string",
                nullable: false,
                description: "BC Resource local UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
                format: "uuid",
            },
            no: {
                type: "string",
                nullable: false,
                description: "Full BC Resource code.",
                example: "M2-01",
                maxLength: 20,
            },
            name: {
                type: "string",
                nullable: false,
                description:
                    "Nonblank Resource label, falling back to Resource code.",
                example: "M2 Lane 01",
                maxLength: 100,
            },
            laneStatus: {
                type: "string",
                nullable: false,
                description:
                    "Server-derived state; FE must not infer it from capacity alone.",
                example: "CONFIGURED",
                enum: [
                    "CONFIGURED",
                    "NEW",
                    "NEEDS_CONFIGURATION",
                    "MISSING_FROM_BC",
                ],
            },
            capacityMeters: {
                type: "number",
                nullable: true,
                description:
                    "Individual Lane capacity in meters; excess precision is rejected.",
                example: 100,
                minimum: 0.001,
                maximum: 9999.999,
                multipleOf: 0.001,
            },
        },
        example: {
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            no: "M2-01",
            name: "M2 Lane 01",
            laneStatus: "CONFIGURED",
            capacityMeters: 100,
        },
    },
    YardConfigurationDetail: {
        type: "object",
        nullable: false,
        description:
            "Shared Detail/Edit reader. Complete available-plus-Missing union, maximum 1,000 identities.",
        required: [
            "id",
            "code",
            "name",
            "status",
            "availableLaneCount",
            "yardCapacityMeters",
            "YardCandidateId",
            "version",
            "membershipVersion",
            "lanes",
        ],
        properties: {
            id: {
                type: "string",
                nullable: false,
                description: "Configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000001",
                format: "uuid",
            },
            code: {
                type: "string",
                nullable: false,
                description: "Candidate Yard code.",
                example: "M2",
                maxLength: 20,
            },
            name: {
                type: "string",
                nullable: false,
                description: "Saved admin Yard name.",
                example: "Main Yard",
                minLength: 1,
                maxLength: 150,
            },
            status: {
                type: "string",
                nullable: false,
                description:
                    "Admin-owned status; independent of BC availability.",
                example: "ACTIVE",
                enum: ["ACTIVE", "INACTIVE"],
            },
            availableLaneCount: {
                type: "integer",
                nullable: false,
                minimum: 0,
                description: "Available eligible Lanes; Missing excluded.",
                example: 2,
            },
            yardCapacityMeters: {
                type: "number",
                nullable: true,
                description:
                    "Sum of all available valid capacities, null if any need configuration; zero if no Lanes available.",
                example: 200,
                minimum: 0,
            },
            YardCandidateId: {
                type: "string",
                nullable: false,
                description: "Immutable candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
                format: "uuid",
            },
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            membershipVersion: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            lanes: {
                type: "array",
                nullable: false,
                description:
                    "Complete Lane union; display filtering does not change Save membership.",
                items: {
                    $ref: "#/components/schemas/YardLaneDetail",
                },
                maxItems: 1000,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M2-01",
                        name: "M2 Lane 01",
                        laneStatus: "CONFIGURED",
                        capacityMeters: 100,
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        no: "M2-02",
                        name: "M2 Lane 02",
                        laneStatus: "CONFIGURED",
                        capacityMeters: 100,
                    },
                ],
            },
        },
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
            code: "M2",
            name: "Main Yard",
            status: "ACTIVE",
            availableLaneCount: 2,
            yardCapacityMeters: 200,
            YardCandidateId: "019a3210-0000-7000-8000-000000000002",
            version: 1,
            membershipVersion: 1,
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    no: "M2-01",
                    name: "M2 Lane 01",
                    laneStatus: "CONFIGURED",
                    capacityMeters: 100,
                },
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000004",
                    no: "M2-02",
                    name: "M2 Lane 02",
                    laneStatus: "CONFIGURED",
                    capacityMeters: 100,
                },
            ],
        },
    },
    YardLaneCapacityInput: {
        type: "object",
        nullable: false,
        description:
            "One available Lane capacity; BcResourceId must be unique across the request.",
        required: ["BcResourceId", "capacityMeters"],
        properties: {
            BcResourceId: {
                type: "string",
                nullable: false,
                description: "BC Resource local UUID.",
                example: "019a3210-0000-7000-8000-000000000003",
                format: "uuid",
            },
            capacityMeters: {
                type: "number",
                nullable: false,
                description:
                    "Individual Lane capacity in meters; excess precision is rejected.",
                example: 100,
                minimum: 0.001,
                maximum: 9999.999,
                multipleOf: 0.001,
            },
        },
        additionalProperties: false,
        example: {
            BcResourceId: "019a3210-0000-7000-8000-000000000003",
            capacityMeters: 100,
        },
    },
    YardCreateRequest: {
        type: "object",
        nullable: false,
        description:
            "Configure every currently available eligible Lane, even for Inactive. IDs/actors/snapshots are server-owned.",
        required: ["YardCandidateId", "membershipVersion", "name", "lanes"],
        properties: {
            YardCandidateId: {
                type: "string",
                nullable: false,
                description: "Available unconfigured candidate UUID.",
                example: "019a3210-0000-7000-8000-000000000002",
                format: "uuid",
            },
            membershipVersion: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            name: {
                type: "string",
                nullable: false,
                description: "Saved admin Yard name.",
                example: "Main Yard",
                minLength: 1,
                maxLength: 150,
            },
            status: {
                type: "string",
                nullable: false,
                description:
                    "Admin-owned status; independent of BC availability.",
                example: "ACTIVE",
                enum: ["ACTIVE", "INACTIVE"],
                default: "ACTIVE",
            },
            lanes: {
                type: "array",
                nullable: false,
                description:
                    "All available Lanes, without duplicate Resource IDs.",
                items: {
                    $ref: "#/components/schemas/YardLaneCapacityInput",
                },
                minItems: 1,
                maxItems: 1000,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        capacityMeters: 100,
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        capacityMeters: 100,
                    },
                ],
            },
        },
        additionalProperties: false,
        example: {
            YardCandidateId: "019a3210-0000-7000-8000-000000000002",
            membershipVersion: 1,
            name: "Main Yard",
            status: "ACTIVE",
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    capacityMeters: 100,
                },
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000004",
                    capacityMeters: 100,
                },
            ],
        },
    },
    YardUpdateRequest: {
        type: "object",
        nullable: false,
        description:
            "Full available membership Save. Missing rows omitted and retained/reset server-side. Zero available permits only INACTIVE with [].",
        required: ["version", "membershipVersion", "name", "status", "lanes"],
        properties: {
            version: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            membershipVersion: {
                type: "integer",
                nullable: false,
                minimum: 1,
                description:
                    "Positive conflict version; timestamps alone do not invalidate the form.",
                example: 1,
                maximum: 4294967295,
            },
            name: {
                type: "string",
                nullable: false,
                description: "Saved admin Yard name.",
                example: "Main Yard",
                minLength: 1,
                maxLength: 150,
            },
            status: {
                type: "string",
                nullable: false,
                description:
                    "Admin-owned status; independent of BC availability.",
                example: "ACTIVE",
                enum: ["ACTIVE", "INACTIVE"],
            },
            lanes: {
                type: "array",
                nullable: false,
                description:
                    "All available Lanes; historical Missing rows are not writable input.",
                items: {
                    $ref: "#/components/schemas/YardLaneCapacityInput",
                },
                maxItems: 1000,
                example: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        capacityMeters: 100,
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        capacityMeters: 100,
                    },
                ],
            },
        },
        additionalProperties: false,
        example: {
            version: 1,
            membershipVersion: 1,
            name: "Main Yard",
            status: "ACTIVE",
            lanes: [
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000003",
                    capacityMeters: 100,
                },
                {
                    BcResourceId: "019a3210-0000-7000-8000-000000000004",
                    capacityMeters: 100,
                },
            ],
        },
    },
    YardCreatedResult: {
        type: "object",
        nullable: false,
        description: "New configuration identity.",
        required: ["id"],
        properties: {
            id: {
                type: "string",
                nullable: false,
                description: "Configuration UUID.",
                example: "019a3210-0000-7000-8000-000000000001",
                format: "uuid",
            },
        },
        example: {
            id: "019a3210-0000-7000-8000-000000000001",
        },
    },
    BcResourceSyncEnqueueResult: {
        type: "object",
        nullable: false,
        description:
            "Accepted canonical operation; a reused run/job is returned for existing manual work.",
        required: ["runId", "queueName", "jobId", "triggerType", "deduplicationId", "reusedActiveRun"],
        properties: {
            runId: {
                type: "string",
                nullable: false,
                description:
                    "Integration run BIGINT represented as a decimal string.",
                example: "123",
            },
            queueName: {
                type: "string",
                nullable: false,
                description: "Dedicated Resource queue.",
                example: "BC_RESOURCE_PULL_SYNC",
                enum: ["BC_RESOURCE_PULL_SYNC"],
            },
            jobId: {
                type: "string",
                nullable: true,
                description: "Canonical BullMQ job ID when available.",
                example: "456",
            },
            triggerType: {
                type: "string",
                nullable: false,
                enum: ["MANUAL", "RETRY"],
                description: "Operation trigger type.",
                example: "MANUAL",
            },
            deduplicationId: {
                type: "string",
                nullable: false,
                description: "Canonical Resource queue deduplication key.",
                example: "bc-pull-sync:RESOURCE",
            },
            reusedActiveRun: {
                type: "boolean",
                nullable: false,
                description:
                    "True when this request reused existing live work.",
                example: false,
            },
        },
        example: {
            runId: "123",
            queueName: "BC_RESOURCE_PULL_SYNC",
            jobId: "456",
            triggerType: "MANUAL",
            deduplicationId: "bc-pull-sync:RESOURCE",
            reusedActiveRun: false,
        },
    },
    BcResourceSyncLastSuccess: {
        type: "object",
        nullable: true,
        description: "LastPublishedRunId from the target control row; null before first successful publication and retained after failures.",
        required: ["runId"],
        properties: {
            runId: {
                type: "string",
                nullable: false,
                description: "Last successfully published integration run ID as string.",
                example: "159",
            },
        },
        example: { runId: "159" },
    },
    BcResourceSyncStatus: {
        type: "object",
        nullable: false,
        description:
            "Queue activity and the last successful publication ID; one control-row SELECT, no run JOIN or BC call on GET.",
        required: [
            "queueName",
            "isQueuedOrRunning",
            "counts",
            "lastSuccess",
        ],
        properties: {
            queueName: {
                type: "string",
                nullable: false,
                description: "Dedicated Resource queue.",
                example: "BC_RESOURCE_PULL_SYNC",
                enum: ["BC_RESOURCE_PULL_SYNC"],
            },
            isQueuedOrRunning: {
                type: "boolean",
                nullable: false,
                description:
                    "True for actual queued/running work or retry backoff, not merely the future scheduled occurrence.",
                example: false,
            },
            counts: {
                type: "object",
                nullable: false,
                description:
                    "Queue counts; delayed may include a future daily occurrence.",
                required: ["waiting", "active", "delayed"],
                properties: {
                    waiting: {
                        type: "integer",
                        nullable: false,
                        minimum: 0,
                        description: "Waiting jobs.",
                        example: 0,
                    },
                    active: {
                        type: "integer",
                        nullable: false,
                        minimum: 0,
                        description: "Active jobs.",
                        example: 0,
                    },
                    delayed: {
                        type: "integer",
                        nullable: false,
                        minimum: 0,
                        description: "Delayed jobs, including schedule/retry.",
                        example: 1,
                    },
                },
                example: {
                    waiting: 0,
                    active: 0,
                    delayed: 1,
                },
            },
            lastSuccess: {
                $ref: "#/components/schemas/BcResourceSyncLastSuccess",
            },
        },
        example: {
            queueName: "BC_RESOURCE_PULL_SYNC",
            isQueuedOrRunning: false,
            counts: {
                waiting: 0,
                active: 0,
                delayed: 1,
            },
            lastSuccess: {
                runId: "159",
            },
        },
    },
    YardCandidatesResponse: {
        type: "object",
        nullable: false,
        description: "YardCandidatesResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data retrieved successfully",
            },
            data: {
                type: "array",
                nullable: false,
                description: "Response records.",
                items: {
                    $ref: "#/components/schemas/YardCandidateOption",
                },
                example: [
                    {
                        id: "019a3210-0000-7000-8000-000000000002",
                        code: "M2",
                        suggestedName: "M2 Lane 01",
                    },
                ],
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: [
                {
                    id: "019a3210-0000-7000-8000-000000000002",
                    code: "M2",
                    suggestedName: "M2 Lane 01",
                },
            ],
        },
    },
    YardCandidateLanesResponse: {
        type: "object",
        nullable: false,
        description: "YardCandidateLanesResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data retrieved successfully",
            },
            data: {
                $ref: "#/components/schemas/YardCandidateLanes",
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: {
                YardCandidateId: "019a3210-0000-7000-8000-000000000002",
                code: "M2",
                suggestedName: "M2 Lane 01",
                membershipVersion: 1,
                lanes: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M2-01",
                        name: "M2 Lane 01",
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        no: "M2-02",
                        name: "M2 Lane 02",
                    },
                ],
            },
        },
    },
    YardConfigurationListResponse: {
        type: "object",
        nullable: false,
        description: "YardConfigurationListResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data retrieved successfully",
            },
            data: {
                $ref: "#/components/schemas/YardConfigurationList",
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: {
                count: 1,
                records: [
                    {
                        id: "019a3210-0000-7000-8000-000000000001",
                        code: "M2",
                        name: "Main Yard",
                        status: "ACTIVE",
                        availableLaneCount: 2,
                        yardCapacityMeters: 200,
                    },
                ],
                page: 1,
                pageSize: 10,
                pageNum: 1,
            },
        },
    },
    YardConfigurationDetailResponse: {
        type: "object",
        nullable: false,
        description: "YardConfigurationDetailResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data retrieved successfully",
            },
            data: {
                $ref: "#/components/schemas/YardConfigurationDetail",
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: {
                id: "019a3210-0000-7000-8000-000000000001",
                code: "M2",
                name: "Main Yard",
                status: "ACTIVE",
                availableLaneCount: 2,
                yardCapacityMeters: 200,
                YardCandidateId: "019a3210-0000-7000-8000-000000000002",
                version: 1,
                membershipVersion: 1,
                lanes: [
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000003",
                        no: "M2-01",
                        name: "M2 Lane 01",
                        laneStatus: "CONFIGURED",
                        capacityMeters: 100,
                    },
                    {
                        BcResourceId: "019a3210-0000-7000-8000-000000000004",
                        no: "M2-02",
                        name: "M2 Lane 02",
                        laneStatus: "CONFIGURED",
                        capacityMeters: 100,
                    },
                ],
            },
        },
    },
    YardCreatedResponse: {
        type: "object",
        nullable: false,
        description: "YardCreatedResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data created successfully",
            },
            data: {
                $ref: "#/components/schemas/YardCreatedResult",
            },
        },
        example: {
            message: "Data created successfully",
            data: {
                id: "019a3210-0000-7000-8000-000000000001",
            },
        },
    },
    YardUpdatedResponse: {
        type: "object",
        nullable: false,
        description: "YardUpdatedResponse",
        required: ["message"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data updated successfully",
            },
        },
        example: {
            message: "Data updated successfully",
        },
    },
    BcResourceSyncEnqueueResponse: {
        type: "object",
        nullable: false,
        description: "BcResourceSyncEnqueueResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data saved successfully",
            },
            data: {
                $ref: "#/components/schemas/BcResourceSyncEnqueueResult",
            },
        },
        example: {
            message: "Data saved successfully",
            data: {
                runId: "123",
                queueName: "BC_RESOURCE_PULL_SYNC",
                jobId: "456",
                triggerType: "MANUAL",
                deduplicationId: "bc-pull-sync:RESOURCE",
                reusedActiveRun: false,
            },
        },
    },
    BcResourceSyncStatusResponse: {
        type: "object",
        nullable: false,
        description: "BcResourceSyncStatusResponse",
        required: ["message", "data"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description: "Localized response message.",
                example: "Data retrieved successfully",
            },
            data: {
                $ref: "#/components/schemas/BcResourceSyncStatus",
            },
        },
        example: {
            message: "Data retrieved successfully",
            data: {
                queueName: "BC_RESOURCE_PULL_SYNC",
                isQueuedOrRunning: false,
                counts: {
                    waiting: 0,
                    active: 0,
                    delayed: 1,
                },
                lastSuccess: {
                    runId: "159",
                },
            },
        },
    },
    YardErrorResponse: {
        type: "object",
        nullable: false,
        description:
            "Localized business conflict, invalid membership, Lane-limit or service-unavailable error.",
        required: ["message"],
        properties: {
            message: {
                type: "string",
                nullable: false,
                description:
                    "Localized explanation of the error; no internal DB or queue diagnostics.",
                example:
                    "This Yard was updated by another user. Review fresh data before saving.",
            },
        },
        example: {
            message:
                "This Yard was updated by another user. Review fresh data before saving.",
        },
    },
};

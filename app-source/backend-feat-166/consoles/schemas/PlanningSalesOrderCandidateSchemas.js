"use strict";

// Small supporting-read schemas, separate from saved technical snapshots.
const field = (type, description, example, extra = {}) => ({
    type,
    description,
    example,
    nullable: false,
    ...extra,
});
const object = (description, properties, example, extra = {}) => ({
    type: "object",
    description,
    properties,
    required: Object.keys(properties),
    example,
    nullable: false,
    ...extra,
});
const date = (description, example, nullable = false) =>
    field("string", description, example, { format: "date", nullable });
const count = (description, example = 1) =>
    field("integer", description, example, { minimum: 0 });
const customerExample = {
    id: "019a3210-0000-7000-8000-000000000082",
    company: "Example Construction",
    registrationNumber: "CUST-0001",
};
const customer = object(
    "Current Customer label, null if unavailable.",
    {
        id: field("string", "Customer identity.", customerExample.id, {
            format: "uuid",
        }),
        company: field(
            "string",
            "Current company name.",
            customerExample.company,
        ),
        registrationNumber: field(
            "string",
            "Customer Code shown in Selected Sales Orders.",
            customerExample.registrationNumber,
        ),
    },
    customerExample,
    { nullable: true },
);
const projectExample = {
    id: "019a3210-0000-7000-8000-000000000081",
    code: "PRJ-2026-0001",
    name: "Example Project",
    Customer: customerExample,
};
const project = object(
    "Current Project label, null if unavailable.",
    {
        id: field("string", "Project identity.", projectExample.id, {
            format: "uuid",
        }),
        code: field("string", "Project code.", projectExample.code),
        name: field("string", "Project name.", projectExample.name),
        Customer: customer,
    },
    projectExample,
    { nullable: true },
);
const example = {
    id: 101,
    orderCode: "PRJ-2026-0001/2026/11/000101",
    customerPoNumber: "PO-001",
    deliveryStartDate: "2026-11-24",
    deliveryEndDate: "2026-11-30",
    Project: projectExample,
    panelLineCount: 3,
    fullLineCount: 1,
    partialLineCount: 1,
    notPlannedLineCount: 1,
};
const record = object(
    "Eligible SO header and all-PANEL line counts; not PCS or a reservation.",
    {
        id: field("integer", "Numeric SO identity.", 101, {
            minimum: 1,
            maximum: Number.MAX_SAFE_INTEGER,
        }),
        orderCode: field("string", "SO number.", example.orderCode),
        customerPoNumber: field("string", "Customer PO reference.", "PO-001", {
            nullable: true,
        }),
        deliveryStartDate: date(
            "Current delivery start, date-only.",
            example.deliveryStartDate,
        ),
        deliveryEndDate: date(
            "Current delivery end, date-only.",
            example.deliveryEndDate,
        ),
        Project: project,
        panelLineCount: count("All PANEL lines in this SO.", 3),
        fullLineCount: count(
            "PANEL lines with planned quantity equal to ordered quantity.",
        ),
        partialLineCount: count(
            "PANEL lines with positive planned quantity below ordered quantity.",
        ),
        notPlannedLineCount: count("PANEL lines with zero planned quantity."),
    },
    example,
);
const pageExample = {
    count: 1,
    records: [example],
    page: 1,
    pageSize: 10,
    pageNum: 1,
};
module.exports = {
    PlanningSalesOrderCandidate: record,
    PlanningSalesOrderCandidatesResponse: object(
        "Successful paginated candidate read.",
        {
            message: field(
                "string",
                "Localized success message.",
                "Data retrieved successfully",
            ),
            data: object(
                "Pagination over eligible SO headers, live and non-reserving.",
                {
                    count: count("Total matching SOs."),
                    records: field(
                        "array",
                        "Current page; may shorten under concurrent changes.",
                        [example],
                        {
                            items: {
                                $ref: "#/components/schemas/PlanningSalesOrderCandidate",
                            },
                        },
                    ),
                    page: field("integer", "Requested page.", 1, {
                        minimum: 1,
                    }),
                    pageSize: field("integer", "Resolved page size.", 10, {
                        minimum: 1,
                        maximum: 100,
                    }),
                    pageNum: count("Total pages; zero for an empty match set."),
                },
                pageExample,
            ),
        },
        { message: "Data retrieved successfully", data: pageExample },
    ),
    RealPlanningCurrentSalesOrder: object(
        "Current facts for a saved SO, independent of candidate eligibility.",
        {
            id: field("integer", "Saved numeric SO identity.", 101, {
                minimum: 1,
            }),
            deliveryStartDate: date(
                "Current start date; null if SO unavailable.",
                "2026-11-24",
                true,
            ),
            deliveryEndDate: date(
                "Current end date; null if SO unavailable.",
                "2026-11-30",
                true,
            ),
            customerRegistrationNumber: field(
                "string",
                "Current Customer Code; null if relation unavailable.",
                "CUST-0001",
                { nullable: true },
            ),
        },
        {
            id: 101,
            deliveryStartDate: "2026-11-24",
            deliveryEndDate: "2026-11-30",
            customerRegistrationNumber: "CUST-0001",
        },
    ),
};

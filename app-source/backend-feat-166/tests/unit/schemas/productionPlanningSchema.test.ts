import { describe, expect, it } from "vitest";
import {
    CreateProductionPlanningSchema,
    UpdateProductionPlanningSchema,
    PlanningWriteSubmissionSchema,
    ListProductionPlanningsQuerySchema,
    PlanningMonitorLinesQuerySchema,
    MonitorParamsSchema,
    PlanningBundlesQuerySchema,
    PlanningDateSchema,
} from "../../../src/schemas/ProductionPlanningSchema";

const yard = "019a3210-0000-7000-8000-000000000002";
const resource = "019a3210-0000-7000-8000-000000000003";
const product = "019a3210-0000-7000-8000-000000000021";
const body = () => ({
    status: "DRAFT",
    productionDueDate: "2026-11-25",
    YardConfigurationId: yard,
    sources: [
        {
            sourceKey: "s1",
            sourceType: "WITHOUT_SO",
            ProductMasterId: product,
            lengthMm: 2250,
            plannedQty: 8,
        },
    ],
    lanes: [
        {
            BcResourceId: resource,
            bundles: [
                { sourceKey: "s1", piecesCount: 4 },
                { sourceKey: "s1", piecesCount: 4 },
            ],
        },
    ],
});

describe("real planning HTTP input contract", () => {
    it.each(["DRAFT", "PROCESSED"])(
        "accepts complete %s graphs and repeated physical bundles independently of HTTP headers",
        (status) => {
            expect(
                CreateProductionPlanningSchema.safeParse({ ...body(), status })
                    .success,
            ).toBe(true);
        },
    );
    it.each(["DRAFT", "PROCESSED"])(
        "rejects incomplete %s source conservation when bundle PCS change",
        (status) => {
            const input = { ...body(), status };
            input.lanes[0].bundles[0].piecesCount = 3;
            const result = CreateProductionPlanningSchema.safeParse(input);
            expect(result.success).toBe(false);
            if (!result.success) {
                expect(
                    result.error.issues.some(
                        (issue) =>
                            issue.path.join(".") === "sources.0.plannedQty",
                    ),
                ).toBe(true);
            }
        },
    );
    it("rejects an extra physical bundle that exceeds the source quantity", () => {
        const input = body();
        input.lanes[0].bundles.push({ sourceKey: "s1", piecesCount: 1 });
        expect(CreateProductionPlanningSchema.safeParse(input).success).toBe(
            false,
        );
    });
    it("rejects client-owned snapshots, server codes and sparse PUT bodies", () => {
        expect(
            CreateProductionPlanningSchema.safeParse({
                ...body(),
                code: "PP-2611-00001",
            }).success,
        ).toBe(false);
        expect(
            UpdateProductionPlanningSchema.safeParse({
                version: 1,
                productionDueDate: "2026-11-25",
            }).success,
        ).toBe(false);
        expect(
            UpdateProductionPlanningSchema.safeParse({ ...body(), version: 1 })
                .success,
        ).toBe(true);
        expect(
            UpdateProductionPlanningSchema.safeParse({ ...body(), version: 0 })
                .success,
        ).toBe(false);
    });
    it("requires a Process header key while allowing keyless Draft", () => {
        expect(
            PlanningWriteSubmissionSchema.safeParse({
                body: body(),
                headers: {},
            }).success,
        ).toBe(true);
        expect(
            PlanningWriteSubmissionSchema.safeParse({
                body: { ...body(), status: "PROCESSED" },
                headers: {},
            }).success,
        ).toBe(false);
        expect(
            PlanningWriteSubmissionSchema.safeParse({
                body: { ...body(), status: "PROCESSED" },
                headers: { "idempotency-key": yard },
            }).success,
        ).toBe(true);
    });
    it("rejects unknown source references and mismatched PCS with original field paths", () => {
        const input = body();
        input.lanes[0].bundles[0].sourceKey = "unknown";
        const result = CreateProductionPlanningSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(
                result.error.issues.some(
                    (issue) =>
                        issue.path.join(".") === "lanes.0.bundles.0.sourceKey",
                ),
            ).toBe(true);
            expect(
                result.error.issues.some(
                    (issue) => issue.path.join(".") === "sources.0.plannedQty",
                ),
            ).toBe(true);
        }
    });
    it("rejects duplicate source identities under different aliases", () => {
        const input = body();
        input.sources.push({ ...input.sources[0], sourceKey: "s2" });
        input.lanes[0].bundles.push({ sourceKey: "s2", piecesCount: 8 });
        expect(CreateProductionPlanningSchema.safeParse(input).success).toBe(
            false,
        );
    });
    it("bounds total bundles across Lanes, including Extra", () => {
        const input = body();
        input.sources[0].plannedQty = 1000;
        input.lanes[0].bundles = Array.from({ length: 1000 }, () => ({
            sourceKey: "s1",
            piecesCount: 1,
        }));
        expect(CreateProductionPlanningSchema.safeParse(input).success).toBe(
            true,
        );
        input.sources[0].plannedQty = 1001;
        input.lanes[0].bundles.push({ sourceKey: "s1", piecesCount: 1 });
        expect(CreateProductionPlanningSchema.safeParse(input).success).toBe(
            false,
        );
    });
    it("validates real calendar dates without changing the date-only string", () => {
        expect(PlanningDateSchema.parse("2028-02-29")).toBe("2028-02-29");
        expect(PlanningDateSchema.parse("2000-02-29")).toBe("2000-02-29");
        expect(PlanningDateSchema.parse("0001-01-01")).toBe("0001-01-01");
        const yearZero = PlanningDateSchema.safeParse("0000-01-01");
        expect(yearZero.success).toBe(false);
        if (!yearZero.success) {
            expect(yearZero.error.issues[0].message).toBe(
                "PlanningDateInvalid",
            );
        }
        expect(PlanningDateSchema.safeParse("1900-02-29").success).toBe(false);
        expect(PlanningDateSchema.safeParse("2026-02-29").success).toBe(false);
        expect(PlanningDateSchema.safeParse("2026-02-31").success).toBe(false);
        expect(
            PlanningDateSchema.safeParse("2026-11-25T00:00:00Z").success,
        ).toBe(false);
    });
    it("distinguishes numeric SO identifiers from planning UUIDs", () => {
        expect(MonitorParamsSchema.parse({ id: "101" })).toEqual({ id: 101 });
        expect(MonitorParamsSchema.safeParse({ id: yard }).success).toBe(false);
    });
    it("requires bundle revision and enforces 20-line pages and safe offsets", () => {
        expect(PlanningBundlesQuerySchema.safeParse({}).success).toBe(false);
        expect(PlanningMonitorLinesQuerySchema.parse({})).toMatchObject({
            page: 1,
            pageSize: 10,
        });
        expect(
            PlanningMonitorLinesQuerySchema.safeParse({ pageSize: "21" })
                .success,
        ).toBe(false);
        expect(
            ListProductionPlanningsQuerySchema.safeParse({
                page: String(Number.MAX_SAFE_INTEGER),
                pageSize: "100",
            }).success,
        ).toBe(false);
    });
    it("rejects arrays, booleans and nested objects for scalar numeric parameters", () => {
        for (const invalid of [["1"], true, { value: "1" }]) {
            expect(
                ListProductionPlanningsQuerySchema.safeParse({ page: invalid })
                    .success,
            ).toBe(false);
            expect(
                PlanningMonitorLinesQuerySchema.safeParse({ pageSize: invalid })
                    .success,
            ).toBe(false);
            expect(
                PlanningBundlesQuerySchema.safeParse({ version: invalid })
                    .success,
            ).toBe(false);
        }
    });
});

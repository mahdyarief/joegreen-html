import { describe, expect, it } from "vitest";
import {
    PlanningInventoryLookupQuerySchema,
    InventoryMovementSubmitSchema,
    ListInventoryMovementsQuerySchema,
    ProductionPlanReportSummaryQuerySchema,
    ListProductionPlanReportsQuerySchema,
    ValidateProductionPlanReportLaneSchema,
} from "../../../../src/schemas/PlanningInventorySchema";

const id = (value: number) =>
    `019a3210-0000-7000-8000-${String(value).padStart(12, "0")}`;

describe("Planning inventory request contract", () => {
    it("rejects repeated/nested/boolean pagination using the existing Planning query convention", () => {
        for (const value of [["1"], { value: "1" }, true]) {
            for (const key of ["page", "pageSize"]) {
                expect(
                    ListInventoryMovementsQuerySchema.safeParse({
                        ItemId: id(1),
                        [key]: value,
                    }).success,
                ).toBe(false);
                expect(
                    ListProductionPlanReportsQuerySchema.safeParse({
                        dueDateFrom: "2026-11-01",
                        dueDateTo: "2026-11-30",
                        [key]: value,
                    }).success,
                ).toBe(false);
            }
        }
    });
    it("accepts a full-length issued code after trim, rejects absent/blank/overlong input", () => {
        const code = "A".repeat(40) + "-1000-261125";
        expect(
            PlanningInventoryLookupQuerySchema.parse({ code: ` ${code} ` })
                .code,
        ).toBe(code);
        for (const code of [undefined, " ", "A".repeat(53), ["A", "B"]]) {
            expect(
                PlanningInventoryLookupQuerySchema.safeParse({ code }).success,
            ).toBe(false);
        }
    });

    it("bounds submit by unique UUID identity rather than case or input count alone", () => {
        expect(
            InventoryMovementSubmitSchema.parse({
                bundleIds: Array.from({ length: 100 }, (_, i) => id(i)),
            }).bundleIds,
        ).toHaveLength(100);
        const alpha = "019a3210-abcd-7000-8000-000000000001";
        for (const bundleIds of [
            [],
            [id(1), id(1)],
            [alpha, alpha.toUpperCase()],
            ["invalid"],
            Array.from({ length: 101 }, (_, i) => id(i)),
        ]) {
            expect(
                InventoryMovementSubmitSchema.safeParse({ bundleIds }).success,
            ).toBe(false);
        }
    });

    it("requires Item history scope, validates calendar/timezone and safe pagination", () => {
        expect(
            ListInventoryMovementsQuerySchema.parse({ ItemId: id(1) }),
        ).toMatchObject({ page: 1, pageSize: 10 });
        for (const input of [
            {},
            { ItemId: id(1), timezone: "+07:00" },
            { ItemId: id(1), timezone: "Unknown/Zone" },
            { ItemId: id(1), createdAt: "2026-02-30" },
            { ItemId: id(1), pageSize: "101" },
            {
                ItemId: id(1),
                page: String(Number.MAX_SAFE_INTEGER),
                pageSize: "100",
            },
        ])
            expect(
                ListInventoryMovementsQuerySchema.safeParse(input).success,
            ).toBe(false);
    });

    it("uses inclusive calendar-month clamping, not ninety days", () => {
        expect(
            ProductionPlanReportSummaryQuerySchema.safeParse({
                dueDateFrom: "2026-01-31",
                dueDateTo: "2026-04-30",
            }).success,
        ).toBe(true);
        expect(
            ProductionPlanReportSummaryQuerySchema.safeParse({
                dueDateFrom: "2026-05-01",
                dueDateTo: "2026-08-01",
            }).success,
        ).toBe(true);
        for (const period of [
            { dueDateFrom: "2026-01-31", dueDateTo: "2026-05-01" },
            { dueDateFrom: "2026-11-30", dueDateTo: "2026-11-01" },
            { dueDateFrom: "2026-02-30", dueDateTo: "2026-03-01" },
        ])
            expect(
                ProductionPlanReportSummaryQuerySchema.safeParse(period)
                    .success,
            ).toBe(false);
        expect(
            ListProductionPlanReportsQuerySchema.safeParse({
                dueDateFrom: "2026-11-01",
                dueDateTo: "2026-11-30",
                page: "9007199254740991",
                pageSize: "100",
            }).success,
        ).toBe(false);
    });

    it("requires an actual positive expected milestone and a nonblank bounded note", () => {
        expect(
            ValidateProductionPlanReportLaneSchema.parse({
                note: " reason ",
                expectedStockInBundles: 1,
            }),
        ).toEqual({ note: "reason", expectedStockInBundles: 1 });
        for (const body of [
            { note: " ", expectedStockInBundles: 1 },
            { note: "x".repeat(1001), expectedStockInBundles: 1 },
            { note: "reason", expectedStockInBundles: 0 },
            { note: "reason", expectedStockInBundles: 1001 },
            { note: "reason", expectedStockInBundles: "1" },
            { note: "reason", expectedStockInBundles: 1.5 },
        ])
            expect(
                ValidateProductionPlanReportLaneSchema.safeParse(body).success,
            ).toBe(false);
    });
});

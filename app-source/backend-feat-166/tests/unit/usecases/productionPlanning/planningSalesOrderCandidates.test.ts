import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanningCandidatesQuerySchema } from "../../../../src/schemas/ProductionPlanningSchema";
import {
    candidatePredicate,
    listPlanningSalesOrderCandidatesUseCase as list,
} from "../../../../src/usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase";
import { editSalesOrders } from "../../../../src/usecases/productionPlanning/GetProductionPlanningEditDataUseCase";

const actor = { id: "internal", RoleId: "role" };
const request = { productionDueDate: "2026-11-24", selectionMode: "NORMAL" };
const header = {
    id: "7",
    orderCode: "SO-7",
    customerPoNumber: null,
    projectId: "project",
    projectCode: "PRJ",
    projectName: "Project",
    customerId: "customer",
    company: "Company",
    registrationNumber: "CUST-1",
    deliveryStartDate: "2026-11-24",
    deliveryEndDate: "2026-11-30",
};
const summary = {
    OrderId: "7",
    panelLineCount: "3",
    fullLineCount: "1",
    partialLineCount: "1",
    notPlannedLineCount: "1",
    invalidLineCount: "0",
};

describe("planning SO candidate reads", () => {
    const query = vi.fn();
    beforeEach(() => {
        query.mockReset();
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
    });
    afterEach(() => vi.unstubAllGlobals());
    it("deduplicates saved Edit SOs, retaining unavailable facts and more than 20 saved identities", () => {
        const saved = Array.from({ length: 23 }, (_, index) => ({
            sourceType: "SO",
            OrderId: index + 1,
            deliveryStartDate: null,
            deliveryEndDate: null,
            customerRegistrationNumber: null,
        }));
        const result = editSalesOrders([
            ...saved,
            saved[0],
            { ...saved[0], sourceType: "WITHOUT_SO", OrderId: null },
        ]);
        expect(result).toHaveLength(23);
        expect(result[0]).toEqual({
            id: 1,
            deliveryStartDate: null,
            deliveryEndDate: null,
            customerRegistrationNumber: null,
        });
        expect(
            editSalesOrders([
                { ...saved[0], sourceType: "EXTRA", OrderId: null },
            ]),
        ).toEqual([]);
    });

    it("uses three primary reads and aggregates only page IDs, exposing Customer Code without status/PCS", async () => {
        query
            .mockResolvedValueOnce([{ count: "11" }])
            .mockResolvedValueOnce([header])
            .mockResolvedValueOnce([summary]);
        const result = await list.execute(request, actor);
        expect(result).toMatchObject({
            count: 11,
            page: 1,
            pageSize: 10,
            pageNum: 2,
            records: [
                {
                    id: 7,
                    panelLineCount: 3,
                    fullLineCount: 1,
                    partialLineCount: 1,
                    notPlannedLineCount: 1,
                    Project: { Customer: { registrationNumber: "CUST-1" } },
                    deliveryStartDate: "2026-11-24",
                },
            ],
        });
        expect(result.records[0]).not.toHaveProperty("planningStatus");
        expect(result.records[0]).not.toHaveProperty("quantity");
        expect(query).toHaveBeenCalledTimes(3);
        expect(query.mock.calls[0][0]).not.toContain("JOIN tb_project");
        expect(query.mock.calls[2][1]).toMatchObject({
            useMaster: true,
            replacements: { ids: [7] },
        });
    });
    it.each([0, 12])(
        "skips aggregate for empty page, retaining count %s",
        async (count) => {
            query.mockResolvedValueOnce([{ count }]).mockResolvedValueOnce([]);
            expect(
                await list.execute({ ...request, page: 3 }, actor),
            ).toMatchObject({
                count,
                records: [],
                page: 3,
                pageNum: Math.ceil(count / 10),
            });
            expect(query).toHaveBeenCalledTimes(2);
        },
    );
    it.each(["NORMAL", "URGENT"] as const)(
        "binds identical count/page eligibility for %s",
        (mode) => {
            const dto = PlanningCandidatesQuerySchema.parse({
                ...request,
                selectionMode: mode,
                search: "  x' OR 1=1  ",
                page: 2,
            });
            const filter = candidatePredicate(dto);
            expect(filter.sql).toContain(
                mode === "NORMAL"
                    ? "deliveryStartDate <= :productionDueDate"
                    : "deliveryStartDate > :productionDueDate",
            );
            expect(filter.sql).toContain("o.status = 'order_confirmed'");
            expect(filter.sql).toContain(
                "oi.quantity > oi.qtyProductionPlanned",
            );
            expect(filter.sql).toContain("oi.category = 'PANEL'");
            expect(filter.sql).not.toContain("firstConfirmedAt");
            expect(filter.sql).not.toContain("x' OR");
            expect(filter.replacements).toMatchObject({
                search: "%x' OR 1=1%",
                offset: 10,
            });
        },
    );
    it.each([
        [{ selectionMode: "OTHER" }, "PlanningSelectionModeInvalid"],
        [{ selectionMode: undefined }, "PlanningSelectionModeInvalid"],
        [{ page: "abc" }, "PlanningPaginationInvalid"],
        [{ pageSize: 101 }, "PlanningPaginationInvalid"],
        [{ page: [1] }, "PlanningPaginationInvalid"],
        [{ search: "x".repeat(151) }, "PlanningCandidateSearchInvalid"],
        [{ search: ["x"] }, "PlanningCandidateSearchInvalid"],
    ])("uses translation keys for invalid candidate input %j", (patch, key) => {
        const parsed = PlanningCandidatesQuerySchema.safeParse({
            ...request,
            ...patch,
        });
        expect(parsed.success).toBe(false);
        if (!parsed.success) expect(parsed.error.issues[0].message).toBe(key);
    });
    it("omits blank search rather than LIKE %%", () => {
        const filter = candidatePredicate(
            PlanningCandidatesQuerySchema.parse({ ...request, search: "  " }),
        );
        expect(filter.sql).not.toContain("LIKE");
        expect(filter.replacements).not.toHaveProperty("search");
    });
    it.each([
        {},
        { productionDueDate: "2026-02-30" },
        { selectionMode: "OTHER" },
        { page: 0 },
        { page: 1.2 },
        { pageSize: 101 },
        { pageSize: [1] },
        { page: Number.MAX_SAFE_INTEGER, pageSize: 100 },
        { search: "x".repeat(151) },
    ])("rejects invalid candidate input %j before reads", async (patch) => {
        const input = Object.keys(patch).length ? { ...request, ...patch } : {};
        await expect(list.execute(input, actor)).rejects.toMatchObject({
            num: 422,
        });
        expect(query).not.toHaveBeenCalled();
    });
    it("rejects external accounts and missing trusted actors before reads", async () => {
        await expect(
            list.execute(request, { ...actor, CustomerId: "customer" }),
        ).rejects.toMatchObject({ num: 403 });
        await expect(list.execute(request)).rejects.toMatchObject({ num: 401 });
        expect(query).not.toHaveBeenCalled();
    });
    it("omits a concurrently exhausted SO without refilling the page", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([header])
            .mockResolvedValueOnce([
                {
                    ...summary,
                    fullLineCount: "3",
                    partialLineCount: "0",
                    notPlannedLineCount: "0",
                },
            ]);
        expect(await list.execute(request, actor)).toMatchObject({
            count: 1,
            records: [],
        });
        expect(query).toHaveBeenCalledTimes(3);
    });
    it("retains an SO when current labels are unavailable", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([
                {
                    ...header,
                    projectId: null,
                    projectCode: null,
                    projectName: null,
                },
            ])
            .mockResolvedValueOnce([summary]);
        expect(
            (await list.execute(request, actor)).records[0].Project,
        ).toBeNull();
    });
    it("retains Project labels when only Customer is unavailable", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([
                {
                    ...header,
                    customerId: null,
                    company: null,
                    registrationNumber: null,
                },
            ])
            .mockResolvedValueOnce([summary]);
        expect((await list.execute(request, actor)).records[0].Project).toEqual(
            { id: "project", code: "PRJ", name: "Project", Customer: null },
        );
    });
    it("rejects inconsistent counters instead of silently clamping them", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([header])
            .mockResolvedValueOnce([{ ...summary, invalidLineCount: 1 }]);
        await expect(list.execute(request, actor)).rejects.toMatchObject({
            num: 500,
        });
    });
});

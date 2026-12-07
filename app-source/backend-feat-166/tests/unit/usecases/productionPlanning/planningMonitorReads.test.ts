vi.mock("../../../../src/helpers/PermissionCheckHelper", () => ({
    permissionCheckHelper: {
        getRolePermissionCodes: vi.fn(() => {
            throw new Error(
                "Usecase must not perform endpoint permission lookup",
            );
        }),
    },
}));
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { listSalesOrderPlanningMonitorsUseCase as list } from "../../../../src/usecases/productionPlanning/ListSalesOrderPlanningMonitorsUseCase";
import { getSalesOrderPlanningMonitorUseCase as overview } from "../../../../src/usecases/productionPlanning/GetSalesOrderPlanningMonitorUseCase";
import { listSalesOrderPlanningMonitorLinesUseCase as lines } from "../../../../src/usecases/productionPlanning/ListSalesOrderPlanningMonitorLinesUseCase";
import {
    monitorListPredicate,
    monitorSummary,
} from "../../../../src/usecases/productionPlanning/PlanningMonitorRead";
import { Transaction } from "sequelize";
const id = "019a3210-0000-7000-8000-000000000002",
    actor = { id, RoleId: id };
const header = {
    id: "7",
    orderCode: "ORDER-7",
    customerPoNumber: null,
    projectId: null,
    projectCode: null,
    projectName: null,
    customerId: null,
    company: null,
    status: "order_cancelled",
};
const summary = {
    OrderId: "7",
    panelLineCount: "2",
    fullLineCount: "1",
    partialLineCount: "0",
    notPlannedLineCount: "1",
    invalidLineCount: "0",
};
const line = {
    id,
    displayOrder: "1",
    snapProductCode: "PANEL",
    snapProductName: "Panel",
    itemCode: null,
    lengthMm: null,
    quantity: "8",
    qtyProductionPlanned: "4",
};
const allocation = {
    id: "allocation",
    OrderItemId: id,
    planningId: "planning",
    planningCode: "PP-2611-00001",
    bcProdOrderNo: null,
    yardCode: "M1",
    laneCode: "M1-1",
    allocatedQty: "4",
    stockInPcs: "0",
    stockInValidatedAt: null,
};
describe("Monitor read contracts and snapshot boundaries", () => {
    let query: ReturnType<typeof vi.fn>,
        transaction: ReturnType<typeof vi.fn>,
        inTransaction: boolean;
    const tx = {};
    beforeEach(() => {
        query = vi.fn();
        inTransaction = false;
        transaction = vi.fn(async (_options, callback) => {
            inTransaction = true;
            try {
                return await callback(tx);
            } finally {
                inTransaction = false;
            }
        });
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query, transaction } });
    });
    afterEach(() => vi.unstubAllGlobals());
    it("uses three live reads and derives mixed Full/Not Planned lines as overall Partial", async () => {
        query
            .mockResolvedValueOnce([{ count: "1" }])
            .mockResolvedValueOnce([header])
            .mockResolvedValueOnce([summary]);
        const result = await list.execute({}, actor);
        expect(result).toMatchObject({
            count: 1,
            pageNum: 1,
            records: [
                {
                    id: 7,
                    Project: null,
                    panelLineCount: 2,
                    planningStatus: "PARTIAL",
                },
            ],
        });
        expect(transaction).not.toHaveBeenCalled();
        expect(query).toHaveBeenCalledTimes(3);
        expect(query.mock.calls[2][1].replacements.ids).toEqual([7]);
        expect(result.records[0]).not.toHaveProperty("status");
        expect(result.records[0]).not.toHaveProperty("firstConfirmedAt");
    });
    it("skips aggregation for an empty or out-of-range List page", async () => {
        query.mockResolvedValueOnce([{ count: "2" }]).mockResolvedValueOnce([]);
        expect(await list.execute({ page: 3 }, actor)).toMatchObject({
            count: 2,
            records: [],
            page: 3,
        });
        expect(query).toHaveBeenCalledTimes(2);
    });
    it.each(["FULL", "NOT_PLANNED", "PARTIAL"] as const)(
        "builds %s filters before pagination without child joins",
        (status) => {
            const f = monitorListPredicate({
                page: 1,
                pageSize: 10,
                planningStatus: status,
                search: "x' OR 1=1",
            });
            expect(f.sql).toContain("o.firstConfirmedAt IS NOT NULL");
            expect(f.sql).toContain("EXISTS");
            expect(f.sql).not.toContain("x' OR 1=1");
            expect(f.replacements.search).toBe("%x' OR 1=1%");
            expect(f.countJoins).toBe("");
            if (status === "PARTIAL")
                expect((f.sql.match(/EXISTS/g) ?? []).length).toBe(2);
        },
    );
    it("joins optional labels only as required for count filters", () => {
        expect(
            monitorListPredicate({ page: 1, pageSize: 10, projectName: "P" })
                .countJoins,
        ).not.toContain("tb_customer");
        expect(
            monitorListPredicate({ page: 1, pageSize: 10, companyName: "C" })
                .countJoins,
        ).toContain("tb_customer");
    });
    it("reconciles net commitment while keeping original allocations larger than ordered quantity", async () => {
        query
            .mockResolvedValueOnce([{ count: "1" }])
            .mockResolvedValueOnce([
                { ...line, quantity: "8", qtyProductionPlanned: "4" },
            ])
            .mockResolvedValueOnce([
                {
                    ...allocation,
                    allocatedQty: "12",
                    stockInPcs: "4",
                    stockInValidatedAt: "2026-11-26 01:00:00",
                },
            ]);
        const result = await lines.execute({ id: 7 }, {}, actor);
        expect(result.records[0]).toMatchObject({
            qtyProductionPlanned: 4,
            allocations: [
                { allocatedQty: 12, returnedPcs: 8, currentPlannedPcs: 4 },
            ],
        });
    });
    it("keeps a zero-current historical allocation and all existing net integrity checks", async () => {
        query
            .mockResolvedValueOnce([{ count: "1" }])
            .mockResolvedValueOnce([{ ...line, qtyProductionPlanned: "0" }])
            .mockResolvedValueOnce([
                {
                    ...allocation,
                    stockInPcs: "0",
                    stockInValidatedAt: "2026-11-26 01:00:00",
                },
            ]);
        const result = await lines.execute({ id: 7 }, {}, actor);
        expect(result.records[0]).toMatchObject({
            qtyProductionPlanned: 0,
            planningStatus: "NOT_PLANNED",
            allocations: [
                { allocatedQty: 4, returnedPcs: 4, currentPlannedPcs: 0 },
            ],
        });
    });
    it.each([
        {
            fullLineCount: 2,
            partialLineCount: 0,
            notPlannedLineCount: 0,
            expected: "FULL",
        },
        {
            fullLineCount: 0,
            partialLineCount: 0,
            notPlannedLineCount: 2,
            expected: "NOT_PLANNED",
        },
    ])(
        "derives homogeneous overall status $expected from PANEL counts",
        (row) => {
            expect(monitorSummary({ ...summary, ...row }).planningStatus).toBe(
                row.expected,
            );
        },
    );
    it.each([
        { ...summary, invalidLineCount: 1 },
        { ...summary, fullLineCount: 2 },
        { ...summary, panelLineCount: 0 },
    ])("rejects inconsistent summaries without clamping", (s) => {
        expect(() => monitorSummary(s)).toThrow();
    });
    it("reads Overview independently of current SO status and preserves absent labels", async () => {
        query.mockResolvedValueOnce([header]).mockResolvedValueOnce([summary]);
        expect(await overview.execute({ id: 7 }, {}, actor)).toMatchObject({
            id: 7,
            status: "order_cancelled",
            Project: null,
        });
        expect(query).toHaveBeenCalledTimes(2);
        expect(transaction).not.toHaveBeenCalled();
    });
    it("rejects an ineligible Overview with 404", async () => {
        query.mockResolvedValueOnce([]);
        await expect(
            overview.execute({ id: 7 }, {}, actor),
        ).rejects.toMatchObject({ num: 404 });
        expect(query).toHaveBeenCalledTimes(1);
    });
    it("keeps available Project labels when only Customer labels are missing", async () => {
        query
            .mockResolvedValueOnce([
                {
                    ...header,
                    projectId: id,
                    projectCode: "PROJECT",
                    projectName: "Project",
                },
            ])
            .mockResolvedValueOnce([summary]);
        expect((await overview.execute({ id: 7 }, {}, actor)).Project).toEqual({
            id,
            code: "PROJECT",
            name: "Project",
            Customer: null,
        });
    });
    it("loads all Lines reads on one repeatable snapshot and returns minimal reconciled allocations", async () => {
        query
            .mockResolvedValueOnce([{ count: "1" }])
            .mockResolvedValueOnce([line])
            .mockResolvedValueOnce([allocation]);
        const result = await lines.execute({ id: 7 }, {}, actor);
        expect(transaction.mock.calls[0][0]).toEqual({
            isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        });
        expect(query).toHaveBeenCalledTimes(3);
        expect(
            query.mock.calls.every(
                ([, options]) =>
                    options.transaction === tx && options.useMaster,
            ),
        ).toBe(true);
        expect(
            query.mock.calls.every(
                ([sql]) => !/FOR UPDATE|LOCK IN SHARE MODE/.test(sql),
            ),
        ).toBe(true);
        expect(query.mock.calls[2][1].replacements).toMatchObject({
            id: 7,
            lineIds: [id],
            allocationLimit: 1001,
        });
        expect(result.records[0]).toMatchObject({
            quantity: 8,
            qtyProductionPlanned: 4,
            qtyRemainingToPlan: 4,
            planningStatus: "PARTIAL",
            itemCode: null,
            lengthMm: null,
            allocations: [{ allocatedQty: 4, bcProdOrderNo: null }],
        });
        expect(result.records[0].allocations[0]).not.toHaveProperty(
            "OrderItemId",
        );
        expect(inTransaction).toBe(false);
    });
    it.each([
        { count: 0, page: 1 },
        { count: 2, page: 3 },
    ])(
        "returns a valid empty Lines page without reading allocations",
        async ({ count, page }) => {
            query.mockResolvedValueOnce([{ count }]);
            expect(
                await lines.execute({ id: 7 }, { page }, actor),
            ).toMatchObject({ count, records: [], page });
            expect(query).toHaveBeenCalledTimes(1);
        },
    );
    it("distinguishes missing/ineligible SO from a valid empty filter", async () => {
        query.mockResolvedValueOnce([]);
        await expect(
            lines.execute({ id: 7 }, { itemCode: "missing" }, actor),
        ).rejects.toMatchObject({ num: 404 });
    });
    it("rejects allocation overflow before reconciliation, after releasing the snapshot", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([line])
            .mockResolvedValueOnce(
                Array.from({ length: 1001 }, () => allocation),
            );
        await expect(lines.execute({ id: 7 }, {}, actor)).rejects.toMatchObject(
            { num: 400, code: "PRODUCTION_PLANNING_MONITOR_ALLOCATION_LIMIT" },
        );
        expect(inTransaction).toBe(false);
    });
    it("rejects an inconsistent counter/allocation sum", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([line])
            .mockResolvedValueOnce([]);
        await expect(lines.execute({ id: 7 }, {}, actor)).rejects.toMatchObject(
            { num: 500 },
        );
    });
    it("returns an empty allocation array for an unplanned line", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockResolvedValueOnce([{ ...line, qtyProductionPlanned: 0 }])
            .mockResolvedValueOnce([]);
        expect(
            (await lines.execute({ id: 7 }, {}, actor)).records[0],
        ).toMatchObject({
            allocations: [],
            planningStatus: "NOT_PLANNED",
            qtyRemainingToPlan: 8,
        });
    });
    it("propagates a read failure without returning partial data", async () => {
        query
            .mockResolvedValueOnce([{ count: 1 }])
            .mockRejectedValueOnce(new Error("Injected query failure"));
        await expect(lines.execute({ id: 7 }, {}, actor)).rejects.toThrow(
            "Injected query failure",
        );
        expect(inTransaction).toBe(false);
    });
    it("rejects page sizes above 20 before opening the snapshot", async () => {
        await expect(
            lines.execute({ id: 7 }, { pageSize: 21 }, actor),
        ).rejects.toMatchObject({ num: 422 });
        expect(transaction).not.toHaveBeenCalled();
    });
    it("rejects external accounts even when their role has Monitor permission", async () => {
        await expect(
            list.execute({}, { ...actor, CustomerId: id }),
        ).rejects.toMatchObject({ num: 403 });
        expect(query).not.toHaveBeenCalled();
    });
});

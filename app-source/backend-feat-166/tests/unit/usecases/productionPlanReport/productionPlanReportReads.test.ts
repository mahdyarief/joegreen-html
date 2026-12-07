import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    listProductionPlanReportsUseCase as list,
    getProductionPlanReportSummaryUseCase as summary,
} from "../../../../src/usecases/productionPlanReport/ListProductionPlanReportsUseCase";
import { getProductionPlanReportUseCase as detail } from "../../../../src/usecases/productionPlanReport/GetProductionPlanReportUseCase";
import { permissionCheckHelper } from "../../../../src/helpers/PermissionCheckHelper";

vi.mock("../../../../src/helpers/PermissionCheckHelper", () => ({
    permissionCheckHelper: { hasAll: vi.fn() },
}));
const id = "019a3210-0000-7000-8000-000000000001";
const actor = { id, RoleId: id };
const period = { dueDateFrom: "2026-11-01", dueDateTo: "2026-11-30" };
const header = () => ({
    id,
    code: "PP-2611-00001",
    productionDueDate: "2026-11-25",
    yardCode: "SAVED-YARD",
    salesOrderCount: 0,
    laneCount: 1,
    completedLaneCount: 0,
    notCompletedLaneCount: 0,
    plannedBundles: 2,
    plannedPcs: 8,
    stockInBundles: 1,
    stockInPcs: 4,
    reportStatus: "ON_CHECKING",
});
const lane = () => ({
    id,
    laneCode: "SAVED-LANE",
    plannedBundles: 2,
    plannedPcs: 8,
    stockInBundles: 1,
    stockInPcs: 4,
    reportStatus: "ON_CHECKING",
    stockInValidatedAt: null,
    StockInValidatedByAccountId: null,
    stockInValidationNote: null,
    validatedGapBundles: null,
    validatedGapPcs: null,
    actorId: null,
    actorName: null,
});
const source = () => ({
    id: "line",
    ProductionPlanningSourceId: "source",
    laneId: id,
    sourcePlanningId: id,
    sourceType: "WITHOUT_SO",
    orderCode: null,
    itemCode: "SAVED-ITEM",
    productName: "Saved Panel",
    lengthMm: 2250,
    plannedBundles: 2,
    plannedPcs: 8,
    stockInBundles: 1,
    stockInPcs: 4,
    poType: "REGULAR",
    poLaneId: id,
});
const query = vi.fn(),
    transaction = { marker: "snapshot" };
const tx = vi.fn(async (_options, work) => work(transaction));
beforeEach(() => {
    query.mockReset();
    tx.mockClear();
    vi.mocked(permissionCheckHelper.hasAll)
        .mockReset()
        .mockResolvedValue(false);
    vi.stubGlobal("DB_PRIMARY", { sequelize: { query, transaction: tx } });
});
afterEach(() => vi.unstubAllGlobals());
const loadDetail = (
    h = header(),
    l: object[] = [lane()],
    s: object[] = [source()],
) => {
    query
        .mockResolvedValueOnce([h])
        .mockResolvedValueOnce(l)
        .mockResolvedValueOnce(s);
};

describe("Production Plan Report bounded readers", () => {
    it("aggregates combined totals once and uses null percentage for an empty period", async () => {
        query.mockResolvedValueOnce([
            { plannedBundles: "3", stockInBundles: "2" },
        ]);
        expect(await summary.execute(period, actor)).toEqual({
            plannedBundles: 3,
            stockInBundles: 2,
            gapBundles: 1,
            percentageStockIn: 66.67,
        });
        expect(query).toHaveBeenCalledTimes(1);
        expect(query.mock.calls[0][0]).not.toContain("JOIN");
        expect(tx).not.toHaveBeenCalled();
        query.mockResolvedValueOnce([
            { plannedBundles: "0", stockInBundles: "0" },
        ]);
        expect(await summary.execute(period, actor)).toEqual({
            plannedBundles: 0,
            stockInBundles: 0,
            gapBundles: 0,
            percentageStockIn: null,
        });
    });

    it("lists headers using matching count/page membership and original planned denominator", async () => {
        query
            .mockResolvedValueOnce([header()])
            .mockResolvedValueOnce([{ count: "1" }]);
        const result = await list.execute(period, actor);
        expect(result).toMatchObject({
            count: 1,
            pageNum: 1,
            records: [
                {
                    plannedBundles: 2,
                    stockInBundles: 1,
                    gapBundles: 1,
                    percentageStockIn: 50,
                },
            ],
        });
        expect(query).toHaveBeenCalledTimes(2);
        expect(query.mock.calls[0][0]).toContain(
            "ORDER BY p.productionDueDate DESC, p.id DESC",
        );
        for (const [, options] of query.mock.calls)
            expect(options).toMatchObject({
                useMaster: true,
                replacements: period,
            });
        expect(tx).not.toHaveBeenCalled();
    });

    it("retains count for an out-of-range page", async () => {
        query
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ count: "11" }]);
        expect(
            await list.execute({ ...period, page: 20 }, actor),
        ).toMatchObject({ count: 11, pageNum: 2, records: [] });
    });

    it("uses three SELECTs in one primary snapshot and resolves capability once", async () => {
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(true);
        loadDetail();
        const result = await detail.execute({ id }, actor);
        expect(result).toMatchObject({
            plannedBundles: 2,
            plannedPcs: 8,
            stockInBundles: 1,
            stockInPcs: 4,
            lanes: [
                {
                    canValidate: true,
                    returnedPcs: null,
                    validation: null,
                    sources: [
                        {
                            id: "line",
                            ProductionPlanningSourceId: "source",
                            returnedPcs: null,
                        },
                    ],
                },
            ],
        });
        expect(permissionCheckHelper.hasAll).toHaveBeenCalledTimes(1);
        expect(query).toHaveBeenCalledTimes(3);
        expect(tx.mock.calls[0][0]).toEqual({
            isolationLevel: "REPEATABLE READ",
        });
        for (const [sql, options] of query.mock.calls) {
            expect(options).toMatchObject({ transaction, useMaster: true });
            expect(sql).not.toContain("FOR UPDATE");
            expect(sql).not.toContain("tb_production_planning_bundle");
            expect(sql).not.toContain("tb_inventory_movement");
        }
    });

    it("does not expose Validate for read-only permission or completed/zero-IN Lanes", async () => {
        loadDetail();
        expect((await detail.execute({ id }, actor)).lanes[0].canValidate).toBe(
            false,
        );
        vi.mocked(permissionCheckHelper.hasAll).mockResolvedValue(true);
        loadDetail(
            { ...header(), stockInBundles: 0, stockInPcs: 0 },
            [{ ...lane(), stockInBundles: 0, stockInPcs: 0 }],
            [{ ...source(), stockInBundles: 0, stockInPcs: 0 }],
        );
        expect((await detail.execute({ id }, actor)).lanes[0].canValidate).toBe(
            false,
        );
        loadDetail(
            {
                ...header(),
                stockInBundles: 2,
                stockInPcs: 8,
                completedLaneCount: 1,
                reportStatus: "FULL_STOCK_IN",
            },
            [
                {
                    ...lane(),
                    stockInBundles: 2,
                    stockInPcs: 8,
                    reportStatus: "COMPLETED",
                },
            ],
            [{ ...source(), stockInBundles: 2, stockInPcs: 8 }],
        );
        expect((await detail.execute({ id }, actor)).lanes[0].canValidate).toBe(
            false,
        );
    });

    it("maps frozen SO return after validation while non-SO retains null", async () => {
        const validated = {
            ...lane(),
            reportStatus: "NOT_COMPLETED",
            stockInValidatedAt: "2026-11-26 01:00:00",
            StockInValidatedByAccountId: id,
            stockInValidationNote: "gap reason",
            validatedGapBundles: 1,
            validatedGapPcs: 4,
        };
        loadDetail(
            {
                ...header(),
                notCompletedLaneCount: 1,
                reportStatus: "PARTIAL_STOCK_IN",
            },
            [validated],
            [{ ...source(), sourceType: "SO", orderCode: "SO-SAVED" }],
        );
        const result = await detail.execute({ id }, actor);
        expect(result.lanes[0]).toMatchObject({
            returnedPcs: 4,
            gapBundles: 1,
            gapPcs: 4,
            validation: { note: "gap reason", validatedBy: null },
            sources: [{ returnedPcs: 4 }],
        });
        loadDetail(
            {
                ...header(),
                notCompletedLaneCount: 1,
                reportStatus: "PARTIAL_STOCK_IN",
            },
            [validated],
            [source()],
        );
        expect((await detail.execute({ id }, actor)).lanes[0]).toMatchObject({
            returnedPcs: 0,
            sources: [{ returnedPcs: null }],
        });
    });

    it("rejects missing target with stable report code and overflow rather than truncation", async () => {
        query.mockResolvedValueOnce([]);
        await expect(detail.execute({ id }, actor)).rejects.toMatchObject({
            num: 404,
            code: "PLAN_REPORT_NOT_FOUND",
        });
        loadDetail(
            header(),
            Array.from({ length: 101 }, () => lane()),
        );
        await expect(detail.execute({ id }, actor)).rejects.toMatchObject({
            num: 500,
        });
        loadDetail(
            header(),
            [lane()],
            Array.from({ length: 1001 }, () => source()),
        );
        await expect(detail.execute({ id }, actor)).rejects.toMatchObject({
            num: 500,
        });
    });

    it("retains zero returned SO PCS versus null non-SO PCS when only the non-SO allocation is gap", async () => {
        loadDetail(
            {
                ...header(),
                notCompletedLaneCount: 1,
                reportStatus: "PARTIAL_STOCK_IN",
            },
            [
                {
                    ...lane(),
                    reportStatus: "NOT_COMPLETED",
                    stockInValidatedAt: "2026-11-26 01:00:00",
                    StockInValidatedByAccountId: id,
                    stockInValidationNote: "non SO gap",
                    validatedGapBundles: 1,
                    validatedGapPcs: 4,
                },
            ],
            [
                {
                    ...source(),
                    id: "so",
                    sourceType: "SO",
                    orderCode: "SO-1",
                    plannedBundles: 1,
                    plannedPcs: 4,
                },
                {
                    ...source(),
                    id: "extra",
                    ProductionPlanningSourceId: "extra",
                    sourceType: "EXTRA",
                    poType: "EXTRA",
                    poLaneId: null,
                    plannedBundles: 1,
                    plannedPcs: 4,
                    stockInBundles: 0,
                    stockInPcs: 0,
                },
            ],
        );
        const result = await detail.execute({ id }, actor);
        expect(result.lanes[0].returnedPcs).toBe(0);
        expect(result.lanes[0].sources.map((row) => row.returnedPcs)).toEqual([
            0,
            null,
        ]);
    });

    it("rejects counter mismatch instead of displaying an invented or clamped gap", async () => {
        loadDetail(header(), [lane()], [{ ...source(), stockInPcs: 3 }]);
        await expect(detail.execute({ id }, actor)).rejects.toMatchObject({
            num: 500,
        });
    });

    it("supports the bounded 100-Lane/100-Source/1000-allocation payload without per-Lane reads", async () => {
        const lanes = Array.from({ length: 100 }, (_, i) => ({
            ...lane(),
            id: "lane" + i,
            plannedBundles: 10,
            plannedPcs: 10,
            stockInBundles: 0,
            stockInPcs: 0,
        }));
        const sources = Array.from({ length: 1000 }, (_, i) => ({
            ...source(),
            id: "line" + i,
            ProductionPlanningSourceId: "source" + (i % 100),
            laneId: "lane" + Math.floor(i / 10),
            poLaneId: "lane" + Math.floor(i / 10),
            plannedBundles: 1,
            plannedPcs: 1,
            stockInBundles: 0,
            stockInPcs: 0,
        }));
        loadDetail(
            {
                ...header(),
                laneCount: 100,
                plannedBundles: 1000,
                plannedPcs: 1000,
                stockInBundles: 0,
                stockInPcs: 0,
            },
            lanes,
            sources,
        );
        expect((await detail.execute({ id }, actor)).lanes).toHaveLength(100);
        expect(query).toHaveBeenCalledTimes(3);
    });

    it("enforces internal audience even without endpoint RBAC and validates period before DB", async () => {
        await expect(
            summary.execute(period, { ...actor, CustomerId: id }),
        ).rejects.toMatchObject({ num: 403 });
        await expect(
            list.execute({ ...period, dueDateTo: "2027-03-01" }, actor),
        ).rejects.toMatchObject({ num: 422 });
        await expect(detail.execute({ id })).rejects.toMatchObject({
            num: 401,
        });
        expect(query).not.toHaveBeenCalled();
    });
});

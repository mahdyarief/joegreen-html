import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getProductionPlanningUseCase as detail } from "../../../../src/usecases/productionPlanning/GetProductionPlanningUseCase";
import { listProductionPlanningBundlesUseCase as bundles } from "../../../../src/usecases/productionPlanning/ListProductionPlanningBundlesUseCase";
import {
    expectedBundleDivision,
    validateCurrentPlacement,
} from "../../../../src/usecases/productionPlanning/PlanningDraftValidation";
import type {
    PlanningCurrentSource,
    PlanningSavedSource,
} from "../../../../src/types/ProductionPlanningContracts";
import {
    currentSource,
    CurrentSourceRow,
} from "../../../../src/usecases/productionPlanning/PlanningCurrentSource";

vi.mock("../../../../src/helpers/PermissionCheckHelper", () => ({
    permissionCheckHelper: {
        getRolePermissionCodes: async () => [
            "inventory.production_planning.read",
            "inventory.production_planning.update",
        ],
    },
}));
const id = "019a3210-0000-7000-8000-000000000001";
const actor = { id: "actor", RoleId: "role" };
describe("saved planning reads and current placement", () => {
    const query = vi.fn();
    beforeEach(() => {
        query.mockReset();
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
    });
    afterEach(() => vi.unstubAllGlobals());
    it("reports a version conflict before diagnosing a mixed empty graph", async () => {
        query
            .mockResolvedValueOnce([{ version: 1, status: "DRAFT" }])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ version: 2, status: "DRAFT" }]);
        await expect(detail.execute({ id }, {}, actor)).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_CHANGED",
        });
        expect(query).toHaveBeenCalledTimes(4); // Empty PO IDs skip the dependent collection read.
    });
    it("uses the unfiltered header count and returns additive operational bundle fields", async () => {
        query
            .mockResolvedValueOnce([
                { version: 1, status: "DRAFT", totalBundles: 2 },
            ])
            .mockResolvedValueOnce([
                {
                    id: "bundle",
                    ProductionPlanningPoLineId: "line",
                    bundleCode: null,
                    piecesCount: 4,
                    status: null,
                    stockInGapAt: null,
                },
            ])
            .mockResolvedValueOnce([{ version: 1, status: "DRAFT" }]);
        expect(
            await bundles.execute({ id }, { version: 1, pageSize: 1 }, actor),
        ).toMatchObject({
            count: 2,
            version: 1,
            records: [
                {
                    id: "bundle",
                    ProductionPlanningPoLineId: "line",
                    bundleCode: null,
                    piecesCount: 4,
                    status: null,
                    stockInGapAt: null,
                },
            ],
        });
        expect(query).toHaveBeenCalledTimes(3);
        expect(query.mock.calls[1][0]).not.toContain("tb_product_master");
    });
    it.each([
        ["DRAFT", "QR_GENERATED", null],
        ["PROCESSED", null, null],
        ["PROCESSED", "IN_STOCK", "2026-11-26 00:00:00"],
    ])(
        "rejects inconsistent saved bundle lifecycle %s/%s/%s",
        async (status, bundleStatus, stockInGapAt) => {
            query
                .mockResolvedValueOnce([
                    { version: 1, status, totalBundles: 1 },
                ])
                .mockResolvedValueOnce([
                    {
                        id: "bundle",
                        ProductionPlanningPoLineId: "line",
                        bundleCode: "SAVED-1000-261126",
                        piecesCount: 4,
                        status: bundleStatus,
                        stockInGapAt,
                    },
                ])
                .mockResolvedValueOnce([{ version: 1, status }]);
            await expect(
                bundles.execute({ id }, { version: 1 }, actor),
            ).rejects.toMatchObject({ num: 500 });
            expect(query).toHaveBeenCalledTimes(3);
        },
    );
    it("keeps validated INVALID bundles in original count and maps their gap time to UTC", async () => {
        query
            .mockResolvedValueOnce([
                { version: 1, status: "PROCESSED", totalBundles: 1 },
            ])
            .mockResolvedValueOnce([
                {
                    id: "bundle",
                    ProductionPlanningPoLineId: "line",
                    bundleCode: "SAVED-1000-261126",
                    piecesCount: 4,
                    status: "INVALID",
                    stockInGapAt: "2026-11-26 00:00:00",
                },
            ])
            .mockResolvedValueOnce([{ version: 1, status: "PROCESSED" }]);
        const page = await bundles.execute({ id }, { version: 1 }, actor);
        expect(page).toMatchObject({
            count: 1,
            version: 1,
            records: [
                { status: "INVALID", stockInGapAt: "2026-11-26T00:00:00.000Z" },
            ],
        });
        expect(query).toHaveBeenCalledTimes(3);
    });
    it("rejects a stable saved graph exceeding the source bound instead of truncating it", async () => {
        query
            .mockResolvedValueOnce([{ version: 1, status: "DRAFT" }])
            .mockResolvedValueOnce(
                Array.from({ length: 101 }, () => ({ id: "source" })),
            )
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ version: 1, status: "DRAFT" }]);
        await expect(detail.execute({ id }, {}, actor)).rejects.toMatchObject({
            num: 500,
        });
        expect(query).toHaveBeenCalledTimes(4);
    });
    it("shares filtered count predicates and adds no Lane/master joins", async () => {
        query
            .mockResolvedValueOnce([
                { version: 3, status: "PROCESSED", totalBundles: 2 },
            ])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ count: 0 }])
            .mockResolvedValueOnce([{ version: 3, status: "PROCESSED" }]);
        expect(
            await bundles.execute(
                { id },
                { version: 3, search: "SO", sourceType: "SO" },
                actor,
            ),
        ).toMatchObject({ count: 0, records: [], pageNum: 0 });
        expect(query).toHaveBeenCalledTimes(4);
        const pageSql = query.mock.calls[1][0],
            countSql = query.mock.calls[2][0];
        expect(
            pageSql
                .slice(pageSql.indexOf("FROM"), pageSql.indexOf("ORDER BY"))
                .trim(),
        ).toBe(countSql.slice(countSql.indexOf("FROM")).trim());
        expect(countSql).not.toContain("tb_production_planning_lane");
        expect(
            query.mock.calls.every(
                ([, options]) =>
                    options.useMaster === true && !options.transaction,
            ),
        ).toBe(true);
    });
    it("rejects stale bundle revisions before reading any bundles and detects deletion after a page read", async () => {
        query.mockResolvedValueOnce([
            { version: 2, status: "DRAFT", totalBundles: 2 },
        ]);
        await expect(
            bundles.execute({ id }, { version: 1 }, actor),
        ).rejects.toMatchObject({ num: 409 });
        expect(query).toHaveBeenCalledTimes(1);
        query.mockReset();
        query
            .mockResolvedValueOnce([
                { version: 1, status: "DRAFT", totalBundles: 2 },
            ])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([]);
        await expect(
            bundles.execute({ id }, { version: 1 }, actor),
        ).rejects.toMatchObject({ num: 404 });
    });
    it.each([
        [
            7,
            [
                [6, 1],
                [1, 1],
            ],
        ],
        [8, [[4, 2]]],
        [
            13,
            [
                [5, 1],
                [4, 2],
            ],
        ],
        [
            20,
            [
                [6, 2],
                [4, 2],
            ],
        ],
    ])("preserves the agreed division for %s PCS", (quantity, expected) => {
        expect([...expectedBundleDivision(quantity as number, 4, 6)!]).toEqual(
            expected,
        );
    });
    it("invalidates Extra on increased capacity even when its combined usage still fits", () => {
        const saved = [
            { id: "regular", sourceType: "SO", plannedQty: 30 },
            { id: "extra", sourceType: "EXTRA", plannedQty: 8 },
        ] as PlanningSavedSource[];
        const current = [
            {
                ProductionPlanningSourceId: "regular",
                thicknessMm: 100,
                diameterMm: 64,
                lengthMm: 3000,
                minPcsPerBundle: 4,
                maxPcsPerBundle: 6,
            },
            {
                ProductionPlanningSourceId: "extra",
                thicknessMm: 100,
                diameterMm: 64,
                lengthMm: 1000,
                minPcsPerBundle: null,
                maxPcsPerBundle: null,
            },
        ] as PlanningCurrentSource[];
        const groups = [
            {
                ProductionPlanningSourceId: "regular",
                ProductionPlanningLaneId: "lane",
                piecesCount: 6,
                bundleCount: 5,
            },
            {
                ProductionPlanningSourceId: "extra",
                ProductionPlanningLaneId: "lane",
                piecesCount: 8,
                bundleCount: 1,
            },
        ];
        expect(
            validateCurrentPlacement(
                saved,
                groups,
                current,
                new Map([["lane", 100000]]),
                new Map([["lane", 0]]),
            ),
        ).toEqual([]);
        const issues = validateCurrentPlacement(
            saved,
            groups,
            current,
            new Map([["lane", 120000]]),
            new Map([["lane", 0]]),
        );
        expect(issues).toHaveLength(1);
        expect(issues[0].path).toBe("draft.lanes.0");
    });
    it("keeps missing density Partial without invalidating an otherwise valid SO allocation", () => {
        const row = {
            id: "source",
            sourceType: "SO",
            ProductMasterId: "product",
            plannedQty: 8,
            currentOrderId: 1,
            currentOrderStatus: "order_confirmed",
            currentOrderItemId: "line",
            lineProductId: "product",
            lineCategory: "PANEL",
            lineLengthMm: 2250,
            lineItemCode: "SAVED",
            lineWidthMm: 760,
            lineDryWeightPerM2: "79.00",
            quantity: 10,
            qtyProductionPlanned: 0,
            currentProductId: "product",
            currentCategory: "PANEL",
            currentProductStatus: "INACTIVE",
            currentThicknessMm: 100,
            currentDiameterMm: 64,
            currentPanelType: "XS_WATERPROOF",
        } as CurrentSourceRow;
        const result = currentSource(row, 0);
        expect(result.issues).toEqual([]);
        expect(result.source).toMatchObject({
            itemCode: "SAVED",
            concreteDensityKgPerM3: null,
            densityUsedKgPerM3: 1000,
            isDensityEstimated: true,
            concreteVolumeM3: "1.080720",
        });
        expect(result.source.minLengthMm).toBeNull();
        expect(
            currentSource({ ...row, qtyProductionPlanned: 5 }, 0).issues[0]
                .path,
        ).toBe("draft.sources.0.plannedQty");
    });
});

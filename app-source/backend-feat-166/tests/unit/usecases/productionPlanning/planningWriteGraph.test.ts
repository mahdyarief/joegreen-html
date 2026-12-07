import { afterEach, describe, expect, it, vi } from "vitest";
import {
    samePlanningGraph,
    deletePlanningChildren,
    assignSavedBundleCodes,
    SavedPlanningGraph,
} from "../../../../src/usecases/productionPlanning/PlanningWriteGraph";
import type { preparePlanningWrite } from "../../../../src/usecases/productionPlanning/PlanningWritePreparation";
import { PRODUCTION_PLANNING as P } from "../../../../src/constants/ProductionPlanningConstants";
import type { Transaction } from "sequelize";
import { initializeRetainedPlanning } from "../../../../src/usecases/productionPlanning/PlanningOperationalInitialization";

const sample = () => {
    const source = {
        id: "source",
        ProductionPlanningId: "header",
        sourceType: "WITHOUT_SO",
        OrderId: null,
        OrderItemId: null,
        ProductMasterId: "PRODUCT",
        plannedQty: 8,
        productCodeSnapshot: "PANEL",
        itemCodeSnapshot: "ITEM",
        productNameSnapshot: "Panel",
        lengthMm: 2250,
        thicknessMm: 100,
        diameterMm: 64,
        minPcsPerBundle: 4,
        maxPcsPerBundle: 6,
        widthMm: 760,
        dryWeightPerM2: "79.00",
        densityUsedKgPerM3: 2370,
        isDensityEstimated: false,
        concreteVolumeM3: "0.456000",
        updatedAt: null,
    };
    const lane = {
        id: "lane",
        BcResourceId: "RESOURCE",
        laneCodeSnapshot: "M1-1",
        capacityMm: 100000,
    };
    const saved = {
        sources: [source],
        lanes: [lane],
        pos: [
            { id: "po", poType: "REGULAR", ProductionPlanningLaneId: lane.id },
        ],
        lines: [
            {
                id: "line",
                ProductionPlanningPoId: "po",
                ProductionPlanningSourceId: source.id,
                ProductionPlanningLaneId: lane.id,
                allocatedQty: 8,
            },
        ],
        bundles: [1, 2].map((i) => ({
            id: "b" + i,
            ProductionPlanningPoLineId: "line",
            piecesCount: 4,
            bundleCode: null,
        })),
    } as unknown as SavedPlanningGraph;
    const body = {
        status: "DRAFT" as const,
        productionDueDate: "2026-11-25",
        YardConfigurationId: "yard",
        sources: [
            {
                sourceKey: "new-alias",
                sourceType: "WITHOUT_SO" as const,
                ProductMasterId: "product",
                lengthMm: 2250,
                plannedQty: 8,
            },
        ],
        lanes: [
            {
                BcResourceId: "resource",
                bundles: [1, 2].map(() => ({
                    sourceKey: "new-alias",
                    piecesCount: 4,
                })),
            },
        ],
    };
    const currentSource = {
        ...source,
        id: "new-source",
        dryWeightPerM2: "79",
        ProductMasterId: "product",
    };
    const graph = {
        sources: [currentSource],
        lanes: [{ ...lane, id: "new-lane", BcResourceId: "resource" }],
        sourceByKey: new Map([["new-alias", currentSource]]),
    } as unknown as Awaited<ReturnType<typeof preparePlanningWrite>>;
    return { body, graph, saved };
};
describe("Effective graph retention and bounded writes", () => {
    it.each([true, false])("binds retained operational row timestamps as exact UTC text (processing=%s)", async (processing) => {
        const { saved } = sample();
        const query = vi.fn(async (_sql: string, _options: unknown) => [undefined, 1]);
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
        const transaction = {} as Transaction;
        const instant = new Date("2026-11-26T14:53:05.923+07:00");
        await initializeRetainedPlanning(saved, new Map([["ITEM", "canonical-item"]]), processing, transaction, instant);
        expect(query).toHaveBeenCalledTimes(processing ? 3 : 4);
        for (const call of query.mock.calls) {
            expect(call[1]).toMatchObject({ transaction, replacements: { now: "2026-11-26 07:53:05.923" } });
        }
        expect(instant.toISOString()).toBe("2026-11-26T07:53:05.923Z");
    });
    afterEach(() => vi.unstubAllGlobals());
    it("retains children across alias/UUID/order and decimal driver representation differences", () => {
        const { body, graph, saved } = sample();
        saved.bundles.reverse();
        expect(samePlanningGraph(body, graph, saved)).toBe(true);
    });
    it("replaces details when accepted snapshots or Lane capacity change", () => {
        const { body, graph, saved } = sample();
        graph.lanes[0].capacityMm = 90000;
        expect(samePlanningGraph(body, graph, saved)).toBe(false);
        graph.lanes[0].capacityMm = 100000;
        graph.sourceByKey.get("new-alias")!.dryWeightPerM2 = "80";
        expect(samePlanningGraph(body, graph, saved)).toBe(false);
    });
    it("rejects inconsistent persisted bundle totals instead of retaining them", () => {
        const { body, graph, saved } = sample();
        saved.bundles[0].piecesCount = 3;
        expect(() => samePlanningGraph(body, graph, saved)).toThrow();
    });
    it("rejects an unowned/dangling line before attempting retained bundle code assignment", () => {
        const { body, graph, saved } = sample();
        saved.lines[0].ProductionPlanningSourceId = "other";
        expect(() => samePlanningGraph(body, graph, saved)).toThrow();
    });
    it("bulk deletes children in FK order using only the scoped planning and its owned IDs", async () => {
        const calls: string[] = [],
            transaction = {} as Transaction;
        const db: Record<string, object> = {};
        for (const name of ["Bundle", "PoLine", "Po", "Lane", "Source"])
            db["ProductionPlanning" + name] = {
                destroy: vi.fn(async () => {
                    calls.push(name);
                }),
            };
        vi.stubGlobal("DB_PRIMARY", db);
        await deletePlanningChildren(
            "header",
            { pos: [{ id: "po" }], lines: [{ id: "line" }] },
            transaction,
        );
        expect(calls).toEqual(["Bundle", "PoLine", "Po", "Lane", "Source"]);
        expect(
            (db.ProductionPlanningBundle as any).destroy,
        ).toHaveBeenCalledWith({
            where: { ProductionPlanningPoLineId: ["line"] },
            transaction,
        });
    });
    it("assigns a retained bundle range once through CASE UPDATE and checks affected rows", async () => {
        const { saved } = sample(),
            transaction = {} as Transaction;
        const query = vi.fn(async (_sql: string, _options: unknown) => [
            undefined,
            2,
        ]);
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
        await assignSavedBundleCodes(
            saved,
            transaction,
            new Map([[P.BUNDLE_SEQUENCE_PREFIX + "ITEM", 1007]]),
            {
                instant: new Date("2026-11-25T00:00:00Z"),
                day: "2026-11-25",
                month: "2026-11",
                suffix: "261125",
            },
        );
        expect(query).toHaveBeenCalledTimes(1);
        expect(query.mock.calls[0][1]).toMatchObject({
            transaction,
            replacements: {
                id0: "b1",
                code0: "ITEM-1007-261125",
                id1: "b2",
                code1: "ITEM-1008-261125",
                now: "2026-11-25 00:00:00.000",
            },
        });
        query.mockResolvedValueOnce([undefined, 1]);
        await expect(
            assignSavedBundleCodes(
                saved,
                transaction,
                new Map([[P.BUNDLE_SEQUENCE_PREFIX + "ITEM", 1007]]),
                {
                    instant: new Date("2026-11-25T00:00:00Z"),
                    day: "2026-11-25",
                    month: "2026-11",
                    suffix: "261125",
                },
            ),
        ).rejects.toMatchObject({ num: 500 });
    });
});

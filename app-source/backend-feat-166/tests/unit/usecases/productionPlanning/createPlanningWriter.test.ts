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
import { createProductionPlanningUseCase as create } from "../../../../src/usecases/productionPlanning/CreateProductionPlanningUseCase";
import {
    discoverPlanningParents,
    preparePlanningWrite,
} from "../../../../src/usecases/productionPlanning/PlanningWritePreparation";
import { reservePlanningRanges } from "../../../../src/usecases/productionPlanning/PlanningSequence";
import { planningRequestHash } from "../../../../src/usecases/productionPlanning/PlanningCanonical";
import { resolvePlanningItems } from "../../../../src/usecases/productionPlanning/PlanningItemResolver";
import { captureInventoryNumbering } from "../../../../src/usecases/productionPlanning/PlanningInventoryNumbering";
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningItemResolver",
    () => ({ resolvePlanningItems: vi.fn() }),
);
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningWritePreparation",
    () => ({
        discoverPlanningParents: vi.fn(),
        preparePlanningWrite: vi.fn(),
    }),
);
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningSequence",
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        reservePlanningRanges: vi.fn(),
    }),
);
const id = "019a3210-0000-7000-8000-000000000002";
const actor = { id, RoleId: id };
const body = (status: "DRAFT" | "PROCESSED" = "PROCESSED") => ({
    status,
    productionDueDate: "2026-11-25",
    YardConfigurationId: id,
    sources: [
        {
            sourceKey: "s",
            sourceType: "SO" as const,
            OrderItemId: id,
            plannedQty: 8,
        },
    ],
    lanes: [
        {
            BcResourceId: id,
            bundles: [
                { sourceKey: "s", piecesCount: 4 },
                { sourceKey: "s", piecesCount: 4 },
            ],
        },
    ],
});
describe("Create writer transaction and replay boundaries", () => {
    let db: any;
    const tx = { LOCK: { UPDATE: "UPDATE" } };
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-11-25T03:00:00Z"));
        vi.clearAllMocks();
        db = {
            sequelize: {
                transaction: vi.fn(async (fn) => fn(tx)),
                query: vi.fn(async () => [undefined, 1]),
            },
            ProductionPlanning: {
                findOne: vi.fn(async () => null),
                create: vi.fn(async (row) => row),
            },
        };
        for (const model of [
            "ProductionPlanningSource",
            "ProductionPlanningLane",
            "ProductionPlanningPo",
            "ProductionPlanningPoLine",
            "ProductionPlanningBundle",
        ])
            db[model] = { bulkCreate: vi.fn(async (rows) => rows) };
        vi.stubGlobal("DB_PRIMARY", db);
        vi.mocked(discoverPlanningParents).mockResolvedValue({
            lines: [],
            candidateId: id,
        });
        const source = {
            id,
            sourceType: "SO",
            OrderId: 1,
            OrderItemId: id,
            itemCodeSnapshot: "ITEM",
            plannedQty: 8,
            lengthMm: 2250,
        };
        vi.mocked(preparePlanningWrite).mockResolvedValue({
            sources: [source],
            lanes: [{ id, BcResourceId: id }],
            sourceByKey: new Map([["s", source]]),
            counters: [{ id, quantity: 10, previous: 0, increment: 8 }],
            yardCode: "M1",
            volume: { concreteVolumeM3: "0.456000", volumeState: "COMPLETE" },
        } as unknown as Awaited<ReturnType<typeof preparePlanningWrite>>);
        vi.mocked(reservePlanningRanges).mockImplementation(async (requests) =>
            requests.map((r) => ({
                name: r.name,
                period: r.period,
                start: r.minimum ?? 1,
                end: (r.minimum ?? 1) - 1 + r.count,
            })),
        );
        vi.mocked(resolvePlanningItems).mockImplementation(async (sources) =>
            sources.map((source) => ({ ...source, ItemId: id })),
        );
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });
    const run = (b = body(), headers: object = { "idempotency-key": id }) =>
        create.execute({ body: b, headers, actorId: id, actor });
    it("commits Process graph and counter using one caller transaction", async () => {
        expect(await run()).toMatchObject({ status: "PROCESSED", version: 1 });
        expect(db.sequelize.transaction).toHaveBeenCalledTimes(1);
        for (const name of [
            "ProductionPlanningSource",
            "ProductionPlanningLane",
            "ProductionPlanningPo",
            "ProductionPlanningPoLine",
            "ProductionPlanningBundle",
        ])
            expect(db[name].bulkCreate.mock.calls[0][1].transaction).toBe(tx);
        expect(db.sequelize.query).toHaveBeenCalledTimes(1);
        expect(
            db.ProductionPlanningSource.bulkCreate.mock.calls[0][0][0]
                .OrderItemId,
        ).toBe(id);
        expect(
            db.ProductionPlanning.create.mock.calls[0][0].yardCodeSnapshot,
        ).toBe("M1");
        expect(
            db.ProductionPlanningBundle.bulkCreate.mock.calls[0][0].map(
                (b) => b.bundleCode,
            ),
        ).toEqual([
            `ITEM-1000-${captureInventoryNumbering().suffix}`,
            `ITEM-1001-${captureInventoryNumbering().suffix}`,
        ]);
        expect(
            db.ProductionPlanningSource.bulkCreate.mock.calls[0][0][0].ItemId,
        ).toBe(id);
        expect(
            db.ProductionPlanningLane.bulkCreate.mock.calls[0][0][0],
        ).toMatchObject({
            plannedBundles: 2,
            plannedPcs: 8,
            stockInBundles: 0,
            exportStatus: "PENDING",
            reportStatus: "ON_CHECKING",
        });
        expect(
            db.ProductionPlanningPoLine.bulkCreate.mock.calls[0][0][0],
        ).toMatchObject({ plannedBundles: 2, stockInPcs: 0 });
        expect(
            db.ProductionPlanningBundle.bulkCreate.mock.calls[0][0][0],
        ).toMatchObject({
            status: "QR_GENERATED",
            FileId: null,
            stockInGapAt: null,
        });
    });
    it("saves Draft with null Process metadata and no SO counter or bundle number reservation", async () => {
        await run(body("DRAFT"), {});
        expect(resolvePlanningItems).not.toHaveBeenCalled();
        expect(
            db.ProductionPlanningSource.bulkCreate.mock.calls[0][0][0].ItemId,
        ).toBeNull();
        expect(
            db.ProductionPlanningLane.bulkCreate.mock.calls[0][0][0],
        ).toMatchObject({
            plannedBundles: 2,
            plannedPcs: 8,
            stockInBundles: 0,
            reportStatus: null,
            exportStatus: null,
        });
        expect(db.sequelize.query).not.toHaveBeenCalled();
        expect(db.ProductionPlanning.create.mock.calls[0][0]).toMatchObject({
            processedAt: null,
            processIdempotencyKey: null,
            processRequestHash: null,
        });
        expect(vi.mocked(reservePlanningRanges).mock.calls[0][0]).toHaveLength(
            1,
        );
        expect(
            db.ProductionPlanningBundle.bulkCreate.mock.calls[0][0].every(
                (b) => b.bundleCode === null,
            ),
        ).toBe(true);
    });
    it("returns committed replay before mutable eligibility and rejects changed content", async () => {
        db.ProductionPlanning.findOne.mockResolvedValue({
            id,
            code: "PP-2611-00001",
            status: "PROCESSED",
            version: 1,
            processRequestHash: planningRequestHash(body()),
        });
        expect(await run()).toMatchObject({ id, status: "PROCESSED" });
        expect(discoverPlanningParents).not.toHaveBeenCalled();
        expect(db.sequelize.transaction).not.toHaveBeenCalled();
        expect(resolvePlanningItems).not.toHaveBeenCalled();
        await expect(
            run({ ...body(), productionDueDate: "2026-12-01" }),
        ).rejects.toMatchObject({
            num: 409,
            code: "PRODUCTION_PLANNING_PROCESS_KEY_CONFLICT",
        });
    });
    it("rejects missing Process key before entering a transaction", async () => {
        await expect(run(body(), {})).rejects.toMatchObject({ num: 422 });
        expect(db.sequelize.transaction).not.toHaveBeenCalled();
    });
    it("propagates child failure to managed rollback without incrementing SO counters", async () => {
        db.ProductionPlanningBundle.bulkCreate.mockRejectedValueOnce(
            new Error("Injected failure"),
        );
        await expect(run()).rejects.toThrow("Injected failure");
        expect(db.sequelize.query).not.toHaveBeenCalled();
    });
    it("rejects affected-row mismatch instead of committing partial SO increments", async () => {
        db.sequelize.query.mockResolvedValueOnce([undefined, 0]);
        await expect(run()).rejects.toMatchObject({ num: 500 });
    });
    it("reconciles a concurrent winner after this transaction fails mutable validation", async () => {
        db.ProductionPlanning.findOne
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                id,
                code: "PP-2611-00001",
                status: "PROCESSED",
                version: 1,
                processRequestHash: planningRequestHash(body()),
            });
        vi.mocked(preparePlanningWrite).mockRejectedValueOnce({
            isApiError: true,
            num: 409,
        });
        expect(await run()).toMatchObject({ id, code: "PP-2611-00001" });
        expect(db.ProductionPlanning.create).not.toHaveBeenCalled();
    });
});

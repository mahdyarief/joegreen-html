import { afterEach, describe, expect, it, vi } from "vitest";
import { submitPlanningInventoryMovementUseCase as writer } from "../../../../src/usecases/inventoryMovement/SubmitPlanningInventoryMovementUseCase";
import { captureInventoryNumbering } from "../../../../src/usecases/productionPlanning/PlanningInventoryNumbering";

const id = "019a3210-0000-7000-8000-000000000001";
vi.mock("../../../../src/telemetry/logger", () => ({
    default: { error: vi.fn() },
}));
afterEach(() => vi.unstubAllGlobals());
function setup(commitFails = false) {
    const row = {
        id,
        status: "IN_STOCK",
        piecesCount: 4,
        planningId: id,
        planningCode: "PP-TEST",
        planningStatus: "PROCESSED",
        ItemId: id,
        lineId: id,
        laneId: id,
        laneCode: "L1",
        validated: null,
        productId: id,
        itemCode: "ITEM",
        lengthMm: 2250,
    };
    const commit = vi.fn(async () => {
        if (commitFails) throw new Error("lost commit response");
    });
    const rollback = vi.fn(async () => {});
    const transaction = { LOCK: { UPDATE: "UPDATE" }, commit, rollback };
    const query = vi.fn(async () => [row]);
    vi.stubGlobal("DB_PRIMARY", {
        sequelize: { query, transaction: vi.fn(async () => transaction) },
        ProductionPlanning: {
            findAll: vi.fn(async () => [
                {
                    id,
                    status: "PROCESSED",
                    reportStatus: "ON_CHECKING",
                    stockInBundles: 1,
                    stockOutBundles: 0,
                    totalBundles: 2,
                    stockInPcs: 4,
                    totalPcs: 8,
                },
            ]),
        },
        Item: {
            findByPk: vi.fn(async () => ({
                id,
                stockPcs: 10,
                itemCode: "ITEM",
                ProductMasterId: id,
                lengthMm: 2250,
            })),
        },
        ProductionPlanningLane: { findAll: vi.fn(async () => [{ id }]) },
        ProductionPlanningPoLine: { findAll: vi.fn(async () => [{ id }]) },
        ProductionPlanningBundle: { findAll: vi.fn(async () => [{ id }]) },
    });
    return { commit, rollback, query };
}
function successfulWriteSetup(commit: () => Promise<void>) {
    const row = {
        id,
        status: "QR_GENERATED",
        piecesCount: 4,
        planningId: id,
        planningCode: "PP-TEST",
        planningStatus: "PROCESSED",
        ItemId: id,
        lineId: id,
        laneId: id,
        laneCode: "L1",
        validated: null,
        productId: id,
        itemCode: "ITEM",
        lengthMm: 2250,
    };
    const rollback = vi.fn(async () => {}),
        itemUpdate = vi.fn(async () => {});
    const query = vi.fn(async (sql: string, options?: { replacements?: Record<string, unknown> }) => {
        if (/^UPDATE tb_production_planning/.test(sql)) {
            expect(options?.replacements?.now).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/);
        }
        if (sql.includes("FROM tb_production_planning_bundle b")) return [row];
        if (sql.startsWith("SELECT name, period"))
            return [
                {
                    name: "inventory_movement_code",
                    period: captureInventoryNumbering().month,
                    currentValue: "1",
                },
            ];
        return [undefined, 1];
    });
    vi.stubGlobal("DB_PRIMARY", {
        sequelize: {
            query,
            transaction: vi.fn(async () => ({
                LOCK: { UPDATE: "UPDATE" },
                commit,
                rollback,
            })),
        },
        ProductionPlanning: {
            findAll: vi.fn(async () => [
                {
                    id,
                    status: "PROCESSED",
                    reportStatus: "ON_CHECKING",
                    stockInBundles: 0,
                    stockOutBundles: 0,
                    totalBundles: 2,
                    stockInPcs: 0,
                    totalPcs: 8,
                    completedLaneCount: 0,
                    notCompletedLaneCount: 0,
                    laneCount: 1,
                },
            ]),
        },
        Item: {
            findByPk: vi.fn(async () => ({
                id,
                stockPcs: 10,
                itemCode: "ITEM",
                ProductMasterId: id,
                lengthMm: 2250,
                update: itemUpdate,
            })),
        },
        ProductionPlanningLane: {
            findAll: vi.fn(async () => [
                {
                    id,
                    ProductionPlanningId: id,
                    plannedBundles: 2,
                    plannedPcs: 8,
                    stockInBundles: 0,
                    stockInPcs: 0,
                    reportStatus: "ON_CHECKING",
                },
            ]),
        },
        ProductionPlanningPoLine: {
            findAll: vi.fn(async () => [
                {
                    id,
                    plannedBundles: 2,
                    allocatedQty: 8,
                    stockInBundles: 0,
                    stockInPcs: 0,
                },
            ]),
        },
        ProductionPlanningBundle: { findAll: vi.fn(async () => [{ id }]) },
        InventoryMovement: { create: vi.fn(async () => ({ id: 1 })) },
        InventoryMovementBundle: { bulkCreate: vi.fn(async () => {}) },
    });
    return { rollback, itemUpdate };
}
describe("new inventory commit result boundary", () => {
    it("does not resolve SUCCESS while commit is still pending", async () => {
        let releaseCommit!: () => void, reachedCommit!: () => void;
        const commitReady = new Promise<void>((resolve) => {
            reachedCommit = resolve;
        });
        const commitDone = new Promise<void>((resolve) => {
            releaseCommit = resolve;
        });
        const state = successfulWriteSetup(async () => {
            reachedCommit();
            await commitDone;
        });
        let settled = false;
        const outcome = writer.execute(
            { body: { bundleIds: [id] }, actorId: id },
            "IN",
        );
        void outcome.then(
            () => {
                settled = true;
            },
            () => {
                settled = true;
            },
        );
        await Promise.race([
            commitReady,
            outcome.then(() => {
                throw new Error("Writer settled before reaching commit");
            }),
        ]);
        try {
            expect(settled).toBe(false);
            expect(state.itemUpdate).toHaveBeenCalledWith(
                { stockPcs: 14 },
                expect.any(Object),
            );
        } finally {
            releaseCommit();
        }
        expect(await outcome).toMatchObject({
            successCount: 1,
            results: [{ bundleId: id, status: "SUCCESS" }],
        });
        expect(state.rollback).not.toHaveBeenCalled();
    });

    it("rejects uncertain commit after actual prepared writes without publishing tentative SUCCESS", async () => {
        const state = successfulWriteSetup(async () => {
            throw new Error("commit acknowledgement lost");
        });
        await expect(
            writer.execute({ body: { bundleIds: [id] }, actorId: id }, "IN"),
        ).rejects.toMatchObject({ num: 500 });
        expect(state.itemUpdate).toHaveBeenCalledTimes(1);
        expect(state.rollback).not.toHaveBeenCalled();
    });
    it("returns known per-bundle rejection after the transaction commits, with no ledger writes", async () => {
        const state = setup();
        expect(
            await writer.execute(
                { body: { bundleIds: [id] }, actorId: id },
                "IN",
            ),
        ).toMatchObject({
            successCount: 0,
            failedCount: 1,
            results: [
                {
                    reason: "ALREADY_IN_STOCK",
                    reasonMessage: expect.any(String),
                },
            ],
        });
        expect(state.commit).toHaveBeenCalledTimes(1);
        expect(state.rollback).not.toHaveBeenCalled();
        expect(state.query).toHaveBeenCalledTimes(2);
    });
    it("does not fabricate a definite FAILED envelope after an uncertain commit response", async () => {
        const state = setup(true);
        await expect(
            writer.execute({ body: { bundleIds: [id] }, actorId: id }, "IN"),
        ).rejects.toMatchObject({ num: 500 });
        expect(state.commit).toHaveBeenCalledTimes(1);
        expect(state.rollback).not.toHaveBeenCalled();
    });
});

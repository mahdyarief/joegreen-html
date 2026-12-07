vi.mock("../../../../src/helpers/PermissionCheckHelper", () => ({
    permissionCheckHelper: {
        getRolePermissionCodes: vi.fn(() => {
            throw new Error(
                "Usecase must not perform endpoint permission lookup",
            );
        }),
    },
}));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateProductionPlanningUseCase as update } from "../../../../src/usecases/productionPlanning/UpdateProductionPlanningUseCase";
import { deleteProductionPlanningUseCase as remove } from "../../../../src/usecases/productionPlanning/DeleteProductionPlanningUseCase";
import {
    discoverPlanningParents,
    preparePlanningWrite,
} from "../../../../src/usecases/productionPlanning/PlanningWritePreparation";
import {
    persistPlanningWrite,
    replay,
} from "../../../../src/usecases/productionPlanning/PlanningWritePersistence";
import {
    readSavedPlanningGraph,
    readPlanningChildIds,
    deletePlanningChildren,
} from "../../../../src/usecases/productionPlanning/PlanningWriteGraph";
import { planningRequestHash } from "../../../../src/usecases/productionPlanning/PlanningCanonical";
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningWritePreparation",
    () => ({ discoverPlanningParents: vi.fn(), preparePlanningWrite: vi.fn() }),
);
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningWritePersistence",
    () => ({ persistPlanningWrite: vi.fn(), replay: vi.fn() }),
);
vi.mock(
    "../../../../src/usecases/productionPlanning/PlanningWriteGraph",
    () => ({
        readSavedPlanningGraph: vi.fn(),
        readPlanningChildIds: vi.fn(),
        deletePlanningChildren: vi.fn(),
    }),
);
const id = "019a3210-0000-7000-8000-000000000002",
    actor = { id, RoleId: id };
const body = (status: "DRAFT" | "PROCESSED" = "DRAFT") => ({
    version: 3,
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
describe("Draft mutation guards and transaction ownership", () => {
    let db: any, header: any;
    const transaction = { LOCK: { UPDATE: "UPDATE" } };
    beforeEach(() => {
        vi.resetAllMocks();
        header = {
            id,
            code: "PP-2611-00001",
            status: "DRAFT",
            version: 3,
            YardConfigurationId: id,
            destroy: vi.fn(),
        };
        db = {
            ProductionPlanning: { findByPk: vi.fn(async () => header) },
            YardConfiguration: {
                findByPk: vi.fn(async () => ({ YardCandidateId: id })),
            },
            sequelize: {
                transaction: vi.fn(async (callback) => callback(transaction)),
            },
        };
        vi.stubGlobal("DB_PRIMARY", db);
        vi.mocked(discoverPlanningParents).mockResolvedValue({
            lines: [],
            candidateId: id,
        });
        vi.mocked(readSavedPlanningGraph).mockResolvedValue({
            sources: [],
            lanes: [],
            pos: [],
            lines: [],
            bundles: [],
        });
        vi.mocked(readPlanningChildIds).mockResolvedValue({
            pos: [],
            lines: [],
        });
        vi.mocked(replay).mockResolvedValue(null);
        vi.mocked(persistPlanningWrite).mockResolvedValue({
            id,
            code: header.code,
            version: 4,
            status: "DRAFT",
        });
    });
    afterEach(() => vi.unstubAllGlobals());
    const save = (data = body(), headers: object = {}) =>
        update.execute({ params: { id }, body: data, headers, actor });
    it("passes the locked header and old graph into the shared writer in one transaction", async () => {
        expect(await save()).toMatchObject({ id, version: 4 });
        expect(db.ProductionPlanning.findByPk).toHaveBeenCalledWith(id, {
            transaction,
            lock: "UPDATE",
        });
        expect(preparePlanningWrite).toHaveBeenCalledWith(
            body(),
            { lines: [], candidateId: id },
            id,
            transaction,
            {
                saved: {
                    sources: [],
                    lanes: [],
                    pos: [],
                    lines: [],
                    bundles: [],
                },
                yardId: id,
                candidateId: id,
            },
        );
        expect(
            vi.mocked(persistPlanningWrite).mock.calls[0].slice(3, 9),
        ).toEqual([transaction, actor, null, null, undefined, header]);
    });
    it.each([
        ["DRAFT", 4, "PRODUCTION_PLANNING_CHANGED"],
        ["PROCESSED", 3, "PRODUCTION_PLANNING_NOT_DRAFT"],
    ])(
        "rejects %s at version %i before graph validation",
        async (status, version, code) => {
            Object.assign(header, { status, version });
            await expect(save()).rejects.toMatchObject({ num: 409, code });
            expect(readSavedPlanningGraph).not.toHaveBeenCalled();
            expect(persistPlanningWrite).not.toHaveBeenCalled();
        },
    );
    it("returns 404 after deletion and never resurrects the header", async () => {
        db.ProductionPlanning.findByPk.mockResolvedValue(null);
        await expect(save()).rejects.toMatchObject({ num: 404 });
        expect(persistPlanningWrite).not.toHaveBeenCalled();
    });
    it.each([
        ["DRAFT", 4, 409, "PRODUCTION_PLANNING_CHANGED"],
        ["PROCESSED", 3, 409, "PRODUCTION_PLANNING_NOT_DRAFT"],
        [null, 3, 404, undefined],
    ])(
        "reports target state %s before an unavailable source",
        async (status, version, num, code) => {
            vi.mocked(discoverPlanningParents).mockRejectedValueOnce({
                isApiError: true,
                num: 400,
                message: "Unavailable source",
            });
            if (status === null)
                db.ProductionPlanning.findByPk.mockResolvedValueOnce(null);
            else Object.assign(header, { status, version });
            await expect(save()).rejects.toMatchObject(
                code ? { num, code } : { num },
            );
            expect(readSavedPlanningGraph).not.toHaveBeenCalled();
            expect(persistPlanningWrite).not.toHaveBeenCalled();
        },
    );
    it("preserves reference business errors when the target Draft version is current", async () => {
        const error = {
            isApiError: true,
            num: 404,
            message: "Unavailable Yard",
        };
        vi.mocked(discoverPlanningParents).mockRejectedValueOnce(error);
        await expect(save()).rejects.toBe(error);
        expect(db.ProductionPlanning.findByPk).toHaveBeenCalledTimes(1);
        expect(readSavedPlanningGraph).not.toHaveBeenCalled();
    });
    it("does not open a writer transaction after an unexpected discovery/DB failure", async () => {
        const error = new Error("Injected connection failure");
        vi.mocked(discoverPlanningParents).mockRejectedValueOnce(error);
        await expect(save()).rejects.toBe(error);
        expect(db.sequelize.transaction).not.toHaveBeenCalled();
    });
    it("rejects missing Process key before database preparation", async () => {
        await expect(save(body("PROCESSED"))).rejects.toMatchObject({
            num: 422,
        });
        expect(discoverPlanningParents).not.toHaveBeenCalled();
    });
    it("looks up committed Process replay using target and original version before stale checks", async () => {
        const data = body("PROCESSED"),
            result = {
                id,
                code: header.code,
                version: 4,
                status: "PROCESSED" as const,
            };
        vi.mocked(replay).mockResolvedValue(result);
        expect(await save(data, { "idempotency-key": id })).toEqual(result);
        expect(replay).toHaveBeenCalledWith(id, planningRequestHash(data, id));
        expect(db.sequelize.transaction).not.toHaveBeenCalled();
    });
    it("reconciles the concurrent winner after stale/non-Draft rejection rolls back", async () => {
        header.status = "PROCESSED";
        vi.mocked(replay).mockResolvedValueOnce(null).mockResolvedValueOnce({
            id,
            code: header.code,
            version: 4,
            status: "PROCESSED",
        });
        expect(
            await save(body("PROCESSED"), { "idempotency-key": id }),
        ).toMatchObject({ version: 4, status: "PROCESSED" });
        expect(persistPlanningWrite).not.toHaveBeenCalled();
    });
    it("propagates late writer errors out of the managed transaction", async () => {
        vi.mocked(persistPlanningWrite).mockRejectedValueOnce(
            new Error("Injected failure"),
        );
        await expect(save()).rejects.toThrow("Injected failure");
    });
    it("deletes an invalid Draft without touching current master eligibility or counters", async () => {
        await remove.execute({ id }, { version: 3 }, actor);
        expect(deletePlanningChildren).toHaveBeenCalledWith(
            id,
            { pos: [], lines: [] },
            transaction,
        );
        expect(header.destroy).toHaveBeenCalledWith({ transaction });
        expect(discoverPlanningParents).not.toHaveBeenCalled();
        expect(preparePlanningWrite).not.toHaveBeenCalled();
    });
    it.each([
        ["DRAFT", 4],
        ["PROCESSED", 3],
    ])(
        "rejects delete of %s at version %i without removing children",
        async (status, version) => {
            Object.assign(header, { status, version });
            await expect(
                remove.execute({ id }, { version: 3 }, actor),
            ).rejects.toMatchObject({ num: 409 });
            expect(deletePlanningChildren).not.toHaveBeenCalled();
            expect(header.destroy).not.toHaveBeenCalled();
        },
    );
});

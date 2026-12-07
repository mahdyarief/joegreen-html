import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { v7 as uuidv7 } from "uuid";
import { QueryTypes, Transaction } from "sequelize";
import { createTestPanelProduct } from "../../../fixtures";
import { resolvePlanningItems } from "../../../../src/usecases/productionPlanning/PlanningItemResolver";

describe("Planning Item canonical binding transaction integration", () => {
    let productId: string;
    let uploadId: string | null;
    const codes: string[] = [];
    const source = () => {
        const code = "R" + uuidv7().replace(/-/g, "").toUpperCase();
        codes.push(code);
        return {
            itemCodeSnapshot: code,
            ProductMasterId: productId,
            lengthMm: 3000,
        };
    };
    beforeAll(async () => {
        // Product codes derive from technical dimensions, not the random display name.
        productId = (await createTestPanelProduct({ widthMm: 743 })).id;
        uploadId = (await DB_PRIMARY.ProductMaster.findByPk(productId))!
            .ImageUploadId;
    });
    afterEach(async () => {
        if (codes.length)
            await DB_PRIMARY.Item.destroy({ where: { itemCode: [...codes] } });
        codes.length = 0;
    });
    afterAll(async () => {
        if (productId) await DB_PRIMARY.ProductMaster.destroy({
            where: { id: productId },
            force: true,
        });
        if (uploadId)
            await DB_PRIMARY.Upload.destroy({
                where: { id: uploadId },
                force: true,
            });
    });

    it("reuses the persisted identity and never resets stock or BC attachment", async () => {
        const identity = source();
        const item = await DB_PRIMARY.Item.create({
            id: uuidv7(),
            ProductMasterId: productId,
            itemCode: identity.itemCodeSnapshot,
            lengthMm: 3000,
            stockPcs: 37,
            externalKey: "TEST-" + uuidv7(),
        });
        const result = await DB_PRIMARY.sequelize.transaction((transaction) =>
            resolvePlanningItems([identity], transaction),
        );
        expect(result[0].ItemId).toBe(item.id);
        await item.reload();
        expect(item.stockPcs).toBe(37);
        expect(item.externalKey).not.toBeNull();
    });

    it("binds repeated Sources to one newly created zero-balance Item", async () => {
        const identity = source();
        const result = await DB_PRIMARY.sequelize.transaction((transaction) =>
            resolvePlanningItems(
                [
                    { ...identity, sourceType: "SO" },
                    { ...identity, sourceType: "EXTRA" },
                    { ...identity, sourceType: "WITHOUT_SO" },
                ],
                transaction,
            ),
        );
        expect(new Set(result.map((row) => row.ItemId)).size).toBe(1);
        const item = await DB_PRIMARY.Item.findByPk(result[0].ItemId);
        expect(item).not.toBeNull();
        expect(item!.stockPcs).toBe(0);
        expect(item!.externalKey).toBeNull();
        expect(item!.ProductMasterId).toBe(productId);
    });

    it("rolls local Item creation back with the caller transaction", async () => {
        const identity = source();
        await expect(
            DB_PRIMARY.sequelize.transaction(async (transaction) => {
                await resolvePlanningItems([identity], transaction);
                throw new Error("abort-planning");
            }),
        ).rejects.toThrow("abort-planning");
        expect(
            await DB_PRIMARY.Item.count({
                where: { itemCode: identity.itemCodeSnapshot },
            }),
        ).toBe(0);
    });

    it("rejects contradictory saved identity without changing the existing Item", async () => {
        const identity = source();
        const item = await DB_PRIMARY.Item.create({
            id: uuidv7(),
            ProductMasterId: productId,
            itemCode: identity.itemCodeSnapshot,
            lengthMm: 2500,
            stockPcs: 37,
            externalKey: null,
        });
        await expect(
            DB_PRIMARY.sequelize.transaction((transaction) =>
                resolvePlanningItems([identity], transaction),
            ),
        ).rejects.toMatchObject({ num: 500 });
        await item.reload();
        expect(item.stockPcs).toBe(37);
        expect(item.lengthMm).toBe(2500);
    });

    it("resolves concurrent create attempts to the same committed canonical Item", async () => {
        const identity = source();
        let arrived = 0;
        let release!: () => void;
        const snapshotsReady = new Promise<void>((resolve) => {
            release = resolve;
        });
        const attempts = await Promise.allSettled(
            [1, 2].map(() =>
                DB_PRIMARY.sequelize.transaction(
                    {
                        isolationLevel:
                            Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
                    },
                    async (transaction) => {
                        let initial: unknown[];
                        try {
                            // Establish both missing-row snapshots before either transaction can insert.
                            initial = await DB_PRIMARY.sequelize.query(
                                "SELECT id FROM tb_item WHERE itemCode = :code",
                                {
                                    replacements: {
                                        code: identity.itemCodeSnapshot,
                                    },
                                    type: QueryTypes.SELECT,
                                    transaction,
                                },
                            );
                        } finally {
                            arrived += 1;
                            if (arrived === 2) release();
                        }
                        await snapshotsReady;
                        expect(initial).toHaveLength(0);
                        return resolvePlanningItems([identity], transaction);
                    },
                ),
            ),
        );
        // Wait for both transactions before assertions/cleanup, including a losing failure.
        expect(attempts.every((result) => result.status === "fulfilled")).toBe(
            true,
        );
        const ids = attempts.flatMap((result) =>
            result.status === "fulfilled"
                ? result.value.map((row) => row.ItemId)
                : [],
        );
        expect(new Set(ids).size).toBe(1);
        expect(
            await DB_PRIMARY.Item.count({
                where: { itemCode: identity.itemCodeSnapshot },
            }),
        ).toBe(1);
    });
});

import { describe, expect, it } from "vitest";
import { QueryTypes } from "sequelize";
import { v7 as uuidv7 } from "uuid";
import {
    captureInventoryNumbering,
    dailyBundleSequenceRequest,
} from "../../../../src/usecases/productionPlanning/PlanningInventoryNumbering";
import { reservePlanningRanges } from "../../../../src/usecases/productionPlanning/PlanningSequence";

describe("daily bundle range SQL transaction integration", () => {
    const context = captureInventoryNumbering(new Date("2026-11-25T00:00:00Z"));
    it("issues 1000 once for a new key and adds only requested counts on subsequent reservations", async () => {
        const item = "N" + uuidv7().replace(/-/g, "").toUpperCase();
        const transaction = await DB_PRIMARY.sequelize.transaction();
        try {
            const [first] = await reservePlanningRanges(
                [dailyBundleSequenceRequest(item, 2, context)],
                transaction,
            );
            const [second] = await reservePlanningRanges(
                [dailyBundleSequenceRequest(item, 3, context)],
                transaction,
            );
            expect([first.start, first.end, second.start, second.end]).toEqual([
                1000, 1001, 1002, 1004,
            ]);
        } finally {
            await transaction.rollback();
        }
        const rows = await DB_PRIMARY.sequelize.query(
            "SELECT currentValue FROM tb_sequence WHERE name = :name AND period = :period",
            {
                replacements: {
                    name: "pp_bundle:" + item,
                    period: context.day,
                },
                type: QueryTypes.SELECT,
            },
        );
        expect(rows).toHaveLength(0);
    });

    it("rolls all reserved keys back when one Item/day exhausts", async () => {
        const item = "N" + uuidv7().replace(/-/g, "").toUpperCase();
        const name = "pp_bundle:" + item;
        await expect(
            DB_PRIMARY.sequelize.transaction(async (transaction) => {
                await DB_PRIMARY.sequelize.query(
                    "INSERT INTO tb_sequence (name, period, currentValue) VALUES (:name, :period, 9998)",
                    {
                        replacements: { name, period: context.day },
                        transaction,
                    },
                );
                await reservePlanningRanges(
                    [
                        dailyBundleSequenceRequest(item, 2, context),
                        dailyBundleSequenceRequest("B" + item, 1, context),
                    ],
                    transaction,
                );
            }),
        ).rejects.toMatchObject({ num: 400 });
        const rows = await DB_PRIMARY.sequelize.query(
            "SELECT currentValue FROM tb_sequence WHERE name IN (:names) AND period = :period",
            {
                replacements: {
                    names: [name, "pp_bundle:B" + item],
                    period: context.day,
                },
                type: QueryTypes.SELECT,
            },
        );
        expect(rows).toHaveLength(0);
    });
});

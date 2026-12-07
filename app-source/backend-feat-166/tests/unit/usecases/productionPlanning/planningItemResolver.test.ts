import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryTypes, Transaction } from "sequelize";
import {
    resolvePlanningItems,
    PlanningItemIdentity,
} from "../../../../src/usecases/productionPlanning/PlanningItemResolver";

vi.mock("uuid", () => ({ v7: () => "candidate-uuid" }));

describe("snapshot-aware planning Item resolver (no DB)", () => {
    const query = vi.fn();
    const transaction = {} as Transaction;
    const source = (
        code = "saved-code",
        length: number | null = 3000,
    ): PlanningItemIdentity => ({
        itemCodeSnapshot: code,
        ProductMasterId: "product-id",
        lengthMm: length,
    });
    const row = (code = "SAVED-CODE", overrides = {}) => ({
        id: "canonical-id",
        itemCode: code,
        ProductMasterId: "product-id",
        lengthMm: 3000,
        stockPcs: 37,
        externalKey: "BC-key",
        ...overrides,
    });
    beforeEach(() => {
        query.mockReset();
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
    });
    afterEach(() => vi.unstubAllGlobals());

    it("reuses one winner across all source types, preserving snapshots and existing fields without writes", async () => {
        const existing = row();
        query.mockResolvedValueOnce([existing]);
        const inputs = ["SO", "WITHOUT_SO", "EXTRA"].map((sourceType, i) => ({
            ...source(i === 1 ? "SAVED-CODE" : "saved-code"),
            sourceType,
            sourceKey: String(i),
        }));
        expect(await resolvePlanningItems(inputs, transaction)).toEqual(
            inputs.map((s) => ({ ...s, ItemId: "canonical-id" })),
        );
        expect(query).toHaveBeenCalledTimes(1);
        expect(query.mock.calls[0][1]).toMatchObject({
            transaction,
            useMaster: true,
            type: QueryTypes.SELECT,
            replacements: { itemCodes: ["SAVED-CODE"] },
        });
        expect(existing).toEqual(row());
        expect(inputs.every((s) => !("ItemId" in s))).toBe(true);
    });

    it("inserts missing only with zero stock/null BC key, then adopts a competing canonical ID", async () => {
        query
            .mockResolvedValueOnce([row("A")])
            .mockResolvedValueOnce([{ id: "candidate-uuid" }])
            .mockResolvedValueOnce([
                row("B", {
                    id: "race-winner",
                    stockPcs: 82,
                    externalKey: "existing-bc",
                }),
            ]);
        expect(
            await resolvePlanningItems([source("b"), source("a")], transaction),
        ).toEqual([
            { ...source("b"), ItemId: "race-winner" },
            { ...source("a"), ItemId: "canonical-id" },
        ]);
        expect(query).toHaveBeenCalledTimes(3);
        const [insert, options] = query.mock.calls[1];
        expect(insert).toContain("ON DUPLICATE KEY UPDATE id = tb_item.id");
        expect(insert).toContain(", 0, NULL, :now, :now)");
        expect(insert).not.toContain("INSERT IGNORE");
        expect(options.replacements).toMatchObject({
            id0: "candidate-uuid",
            code0: "B",
            product0: "product-id",
            length0: 3000,
        });
        expect(options.replacements).not.toHaveProperty("code1");
        expect(options.replacements.now).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/);
        expect(query.mock.calls[2][0]).toContain(
            "ORDER BY itemCode FOR UPDATE",
        );
        expect(query.mock.calls[2][1].replacements).toEqual({
            itemCodes: ["B"],
        });
        expect(
            query.mock.calls.every(([, o]) => o.transaction === transaction),
        ).toBe(true);
    });

    it("supports nullable accessory length and compares product UUID casing consistently", async () => {
        query.mockResolvedValueOnce([
            row("SAVED-CODE", {
                ProductMasterId: "PRODUCT-ID",
                lengthMm: null,
            }),
        ]);
        expect(
            (
                await resolvePlanningItems(
                    [source("saved-code", null)],
                    transaction,
                )
            )[0].ItemId,
        ).toBe("canonical-id");
    });

    it.each([
        { ProductMasterId: "different" },
        { lengthMm: 2000 },
        { lengthMm: null },
    ])(
        "rejects contradictory same-code input before SQL: %j",
        async (change) => {
            await expect(
                resolvePlanningItems(
                    [source(), { ...source("SAVED-CODE"), ...change }],
                    transaction,
                ),
            ).rejects.toMatchObject({ num: 500 });
            expect(query).not.toHaveBeenCalled();
        },
    );

    it.each([
        { ProductMasterId: "different" },
        { lengthMm: 2000 },
        { lengthMm: null },
        { id: "" },
    ])(
        "rejects an inconsistent existing winner without insert: %j",
        async (change) => {
            query.mockResolvedValueOnce([row("SAVED-CODE", change)]);
            await expect(
                resolvePlanningItems([source()], transaction),
            ).rejects.toMatchObject({ num: 500 });
            expect(query).toHaveBeenCalledTimes(1);
        },
    );

    it.each([
        { rows: [] },
        { rows: [row("OTHER")] },
        { rows: [row(), row()] },
        { rows: [row("SAVED-CODE", { ProductMasterId: "wrong" })] },
        { rows: [row("SAVED-CODE", { lengthMm: 1000 })] },
        { rows: [row("SAVED-CODE", { id: "" })] },
    ])(
        "rejects missing/contradictory current read instead of using a candidate: %j",
        async ({ rows }) => {
            query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce(undefined)
                .mockResolvedValueOnce(rows);
            await expect(
                resolvePlanningItems([source()], transaction),
            ).rejects.toMatchObject({ num: 500 });
        },
    );

    it.each([0, 1, 2])(
        "propagates SQL failure at statement %i for caller rollback without retry",
        async (index) => {
            const failure = new Error("SQL failure (FK/deadlock/timeout)");
            if (index > 0) query.mockResolvedValueOnce([]);
            if (index > 1) query.mockResolvedValueOnce(undefined);
            query.mockRejectedValueOnce(failure);
            await expect(
                resolvePlanningItems([source()], transaction),
            ).rejects.toBe(failure);
            expect(query).toHaveBeenCalledTimes(index + 1);
        },
    );

    it("accepts exactly 100 sources in one sorted batch and rejects 101 before SQL", async () => {
        const inputs = Array.from({ length: 100 }, (_, i) =>
            source(String(99 - i).padStart(3, "0")),
        );
        query.mockResolvedValueOnce(inputs.map((s) => row(s.itemCodeSnapshot)));
        expect(await resolvePlanningItems(inputs, transaction)).toHaveLength(
            100,
        );
        expect(query.mock.calls[0][1].replacements.itemCodes).toEqual(
            inputs.map((s) => s.itemCodeSnapshot).sort(),
        );
        expect(query).toHaveBeenCalledTimes(1);
        query.mockClear();
        await expect(
            resolvePlanningItems([...inputs, source("101")], transaction),
        ).rejects.toMatchObject({ num: 500 });
        expect(query).not.toHaveBeenCalled();
    });

    it("bounds a 100-missing batch to three statements with deterministic insert/read order", async () => {
        const inputs = Array.from({ length: 100 }, (_, i) =>
            source(String(99 - i).padStart(3, "0")),
        );
        query
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce(inputs.map((s) => row(s.itemCodeSnapshot)));
        expect(await resolvePlanningItems(inputs, transaction)).toHaveLength(
            100,
        );
        expect(query).toHaveBeenCalledTimes(3);
        expect(query.mock.calls[1][1].replacements.code0).toBe("000");
        expect(query.mock.calls[1][1].replacements.code99).toBe("099");
        expect(query.mock.calls[2][1].replacements.itemCodes).toEqual(
            inputs.map((s) => s.itemCodeSnapshot).sort(),
        );
    });

    it("accepts 40-character snapshots and rejects invalid/overlong identities before SQL", async () => {
        query.mockResolvedValueOnce([row("A".repeat(40))]);
        await resolvePlanningItems([source("a".repeat(40))], transaction);
        query.mockClear();
        for (const input of [
            source("A".repeat(41)),
            source(""),
            source(" A"),
            source("A", 0),
            source("A", 65536),
        ]) {
            await expect(
                resolvePlanningItems([input], transaction),
            ).rejects.toMatchObject({ num: 500 });
        }
        expect(query).not.toHaveBeenCalled();
    });

    it("requires the caller transaction and issues no SQL for empty input", async () => {
        await expect(
            resolvePlanningItems(
                [source()],
                undefined as unknown as Transaction,
            ),
        ).rejects.toMatchObject({ num: 500 });
        expect(await resolvePlanningItems([], transaction)).toEqual([]);
        expect(query).not.toHaveBeenCalled();
    });
});

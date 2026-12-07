import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryTypes, Transaction } from "sequelize";
import {
    reservePlanningRanges,
    bundleSequenceRequest,
    planningBundleCode,
    planningHeaderNumbering,
} from "../../../../src/usecases/productionPlanning/PlanningSequence";

vi.mock("../../../../src/helpers/TimeHelper", () => ({
    nowSg: () => new Date(2026, 10, 30, 23, 59),
}));

describe("planning batch ranges without DB I/O", () => {
    const query = vi.fn();
    const transaction = {} as Transaction;
    beforeEach(() => {
        query.mockReset();
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
    });
    afterEach(() => vi.unstubAllGlobals());

    it("sorts keys, reads full tuples and propagates one transaction to both statements", async () => {
        query.mockResolvedValueOnce(undefined).mockResolvedValueOnce([
            { name: "pp_bundle:A", period: "0", currentValue: "3" },
            { name: "pp_bundle:B", period: "0", currentValue: "12" },
        ]);
        expect(
            await reservePlanningRanges(
                [bundleSequenceRequest("B", 2), bundleSequenceRequest("A", 3)],
                transaction,
            ),
        ).toEqual([
            { name: "pp_bundle:A", period: "0", start: 1, end: 3 },
            { name: "pp_bundle:B", period: "0", start: 11, end: 12 },
        ]);
        expect(query).toHaveBeenCalledTimes(2);
        expect(query.mock.calls[0][1]).toMatchObject({
            transaction,
            replacements: { name0: "pp_bundle:A" },
        });
        expect(query.mock.calls[1][1]).toMatchObject({
            transaction,
            type: QueryTypes.SELECT,
        });
        expect(query.mock.calls[1][0]).toContain("FOR UPDATE");
        expect(query.mock.calls[1][0]).not.toContain("LAST_INSERT_ID");
    });
    it("rejects exhaustion so the caller can roll back its entire transaction", async () => {
        query
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce([
                { name: "pp_bundle:A", period: "0", currentValue: "10000" },
            ]);
        await expect(
            reservePlanningRanges([bundleSequenceRequest("A", 1)], transaction),
        ).rejects.toMatchObject({ num: 400 });
    });
    it("reserves 101 keys in two bounded chunks without per-key queries", async () => {
        query.mockImplementation(async (sql: string, options: any) => {
            if (!sql.startsWith("SELECT")) return undefined;
            return Object.keys(options.replacements)
                .filter((k) => k.startsWith("name"))
                .map((k) => ({
                    name: options.replacements[k],
                    period: "0",
                    currentValue: "1",
                }));
        });
        const requests = Array.from({ length: 101 }, (_, i) =>
            bundleSequenceRequest(String(i).padStart(3, "0"), 1),
        );
        expect(await reservePlanningRanges(requests, transaction)).toHaveLength(
            101,
        );
        expect(query).toHaveBeenCalledTimes(4);
        expect(
            query.mock.calls.every(
                ([, options]) => options.transaction === transaction,
            ),
        ).toBe(true);
    });
    it("rejects missing readback rather than allocating an invented number", async () => {
        query.mockResolvedValueOnce(undefined).mockResolvedValueOnce([]);
        await expect(
            reservePlanningRanges([bundleSequenceRequest("A", 1)], transaction),
        ).rejects.toMatchObject({ num: 500 });
    });
    it("rejects duplicate keys before writes and issues no SQL for an empty set", async () => {
        await expect(
            reservePlanningRanges(
                [bundleSequenceRequest("A", 1), bundleSequenceRequest("A", 1)],
                transaction,
            ),
        ).rejects.toBeDefined();
        expect(await reservePlanningRanges([], transaction)).toEqual([]);
        expect(query).not.toHaveBeenCalled();
    });
    it("keeps the separate bundle namespace and accepted length/exhaustion limits", () => {
        expect(planningBundleCode("A".repeat(33), 9999)).toHaveLength(40);
        expect(planningBundleCode("ABC", 1)).toBe("P-ABC-0001");
        expect(() => bundleSequenceRequest("A".repeat(34), 1)).toThrow();
        expect(() => planningBundleCode("ABC", 10000)).toThrow();
    });
    it("uses captured business month and permits suffixes beyond five digits", () => {
        const numbering = planningHeaderNumbering();
        expect(numbering.request.period).toBe("2026-11");
        expect(numbering.format(1)).toBe("PP-2611-00001");
        expect(numbering.format(100000)).toBe("PP-2611-100000");
        expect(() => numbering.format(Number.MAX_SAFE_INTEGER)).toThrow();
    });
});

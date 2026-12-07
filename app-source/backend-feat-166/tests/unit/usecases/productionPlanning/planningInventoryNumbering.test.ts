import { afterEach, describe, expect, it, vi } from "vitest";
import { Transaction } from "sequelize";
import {
    captureInventoryNumbering,
    dailyBundleSequenceRequest,
    dailyPlanningBundleCode,
    reserveInventoryMovementCodes,
} from "../../../../src/usecases/productionPlanning/PlanningInventoryNumbering";
import { reservePlanningRanges } from "../../../../src/usecases/productionPlanning/PlanningSequence";

afterEach(() => vi.unstubAllGlobals());
describe("inventory numbering primitives", () => {
    it("starts an independent MV month at one", async () => {
        const context = captureInventoryNumbering(
            new Date("2026-11-30T16:00:00Z"),
        );
        const query = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce([
                {
                    name: "inventory_movement_code",
                    period: "2026-12",
                    currentValue: "1",
                },
            ]);
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
        expect(
            await reserveInventoryMovementCodes(1, context, {} as Transaction),
        ).toEqual(["MV-2612-00001"]);
    });
    it("retains one business date across midnight and accepts the full Item code length", () => {
        const context = captureInventoryNumbering(
            new Date("2026-11-25T15:59:59Z"),
        );
        expect(context.day).toBe("2026-11-25");
        expect(
            captureInventoryNumbering(new Date("2026-11-25T16:00:00Z")).day,
        ).toBe("2026-11-26");
        expect(
            dailyPlanningBundleCode("A".repeat(40), 1000, context),
        ).toHaveLength(52);
        expect(dailyPlanningBundleCode("A", 9999, context)).toBe(
            "A-9999-261125",
        );
        for (const value of [999, 10000])
            expect(() =>
                dailyPlanningBundleCode("A", value, context),
            ).toThrow();
        expect(() =>
            dailyBundleSequenceRequest("A".repeat(41), 1, context),
        ).toThrow();
        expect(() =>
            dailyBundleSequenceRequest("ß".repeat(40), 1, context),
        ).toThrow();
    });
    it("seeds only a new daily key with 999, while duplicate increments use the actual count", async () => {
        const context = captureInventoryNumbering(
            new Date("2026-11-25T00:00:00Z"),
        );
        const query = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce([
                {
                    name: "pp_bundle:A",
                    period: context.day,
                    currentValue: "1001",
                },
            ]);
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
        expect(
            await reservePlanningRanges(
                [dailyBundleSequenceRequest("A", 2, context)],
                {} as Transaction,
            ),
        ).toEqual([
            {
                name: "pp_bundle:A",
                period: context.day,
                start: 1000,
                end: 1001,
            },
        ]);
        expect(query.mock.calls[0][1].replacements).toMatchObject({
            initial0: 1001,
            count0: 2,
        });
        expect(query.mock.calls[0][0]).toContain("THEN :count0");
        expect(query).toHaveBeenCalledTimes(2);
    });
    it("keeps MV monthly padding as a minimum, growing beyond five digits", async () => {
        const context = captureInventoryNumbering(
            new Date("2026-11-30T15:59:59Z"),
        );
        const query = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce([
                {
                    name: "inventory_movement_code",
                    period: "2026-11",
                    currentValue: "100000",
                },
            ]);
        vi.stubGlobal("DB_PRIMARY", { sequelize: { query } });
        expect(
            await reserveInventoryMovementCodes(2, context, {} as Transaction),
        ).toEqual(["MV-2611-99999", "MV-2611-100000"]);
        expect(query.mock.calls[0][1].replacements).toMatchObject({
            initial0: 2,
            count0: 2,
        });
    });
});

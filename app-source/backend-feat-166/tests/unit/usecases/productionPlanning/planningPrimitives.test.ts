import { describe, expect, it } from "vitest";
import {
    sourceVolume,
    totalVolume,
    capacityMillimeters,
} from "../../../../src/usecases/productionPlanning/PlanningArithmetic";
import {
    planningRequestHash,
    planningGraphSignature,
    planningSourceIdentity,
} from "../../../../src/usecases/productionPlanning/PlanningCanonical";
import type { CreateProductionPlanningDto } from "../../../../src/schemas/ProductionPlanningSchema";

const source = {
    lengthMm: 1000,
    widthMm: 1000,
    plannedQty: 1,
    dryWeightPerM2: "100.00",
    densityKgPerM3: 2370,
};
const body = (): CreateProductionPlanningDto => ({
    status: "PROCESSED",
    productionDueDate: "2026-11-25",
    YardConfigurationId: "YARD",
    sources: [
        { sourceKey: "b", sourceType: "SO", OrderItemId: "ABC", plannedQty: 8 },
        {
            sourceKey: "a",
            sourceType: "WITHOUT_SO",
            ProductMasterId: "DEF",
            lengthMm: 1000,
            plannedQty: 4,
        },
    ],
    lanes: [
        {
            BcResourceId: "LANE",
            bundles: [
                { sourceKey: "b", piecesCount: 4 },
                { sourceKey: "a", piecesCount: 4 },
                { sourceKey: "b", piecesCount: 4 },
            ],
        },
    ],
});

describe("planning pure primitives", () => {
    it("sums normalized source values instead of rounding an unnormalized total", () => {
        const volume = sourceVolume(source);
        expect(volume.concreteVolumeM3).toBe("0.042194");
        expect(totalVolume(Array.from({ length: 6 }, () => volume))).toEqual({
            concreteVolumeM3: "0.253164",
            volumeState: "COMPLETE",
        });
    });
    it("rounds HALF_UP and preserves calculable zero independently of completeness", () => {
        expect(
            sourceVolume({
                ...source,
                dryWeightPerM2: "0.01",
                densityKgPerM3: 20000,
            }).concreteVolumeM3,
        ).toBe("0.000001");
        const tiny = sourceVolume({
            ...source,
            lengthMm: 1,
            widthMm: 1,
            dryWeightPerM2: "0.01",
            densityKgPerM3: 1000,
        });
        expect(tiny).toMatchObject({
            concreteVolumeM3: "0.000000",
            volumeState: "COMPLETE",
            isDensityEstimated: false,
        });
        expect(sourceVolume({ ...source, densityKgPerM3: null })).toMatchObject(
            {
                densityUsedKgPerM3: 1000,
                isDensityEstimated: true,
                volumeState: "PARTIAL",
            },
        );
    });
    it("distinguishes unavailable, partial subtotal and overflow", () => {
        const missing = sourceVolume({ ...source, widthMm: null });
        expect(totalVolume([missing])).toEqual({
            concreteVolumeM3: null,
            volumeState: "PARTIAL",
        });
        expect(totalVolume([missing, sourceVolume(source)])).toEqual({
            concreteVolumeM3: "0.042194",
            volumeState: "PARTIAL",
        });
        expect(() =>
            sourceVolume({
                ...source,
                lengthMm: 65535,
                widthMm: 65535,
                plannedQty: 4294967295,
                dryWeightPerM2: "9999.99",
                densityKgPerM3: 1,
            }),
        ).toThrow();
        const max = {
            ...sourceVolume(source),
            concreteVolumeM3: "9999999999.999999",
        };
        expect(() => totalVolume([max, sourceVolume(source)])).toThrow();
    });
    it("converts capacity exactly and rejects excess precision", () => {
        expect(capacityMillimeters("0.001")).toBe(1);
        expect(capacityMillimeters("9999.999")).toBe(9999999);
        expect(() => capacityMillimeters("10.0001")).toThrow();
    });
    it("normalizes UUID casing and array order without losing bundle multiplicity", () => {
        const original = body(),
            reordered = body();
        reordered.sources.reverse();
        reordered.lanes[0].BcResourceId = "lane";
        reordered.lanes[0].bundles.reverse();
        expect(planningRequestHash(original)).toBe(
            planningRequestHash(reordered),
        );
        reordered.lanes[0].bundles.pop();
        expect(planningRequestHash(original)).not.toBe(
            planningRequestHash(reordered),
        );
        expect(
            planningRequestHash({ ...original, version: 1 }, "PLAN"),
        ).not.toBe(planningRequestHash({ ...original, version: 2 }, "plan"));
    });
    it("compares effective identities independently of request aliases", () => {
        const s = body().sources[0];
        expect(planningSourceIdentity(s)).toBe(
            planningSourceIdentity({ ...s, sourceKey: "new" }),
        );
        const sources = [
            { identity: "SO:abc", plannedQty: 8, snapshots: ["old", 100] },
        ];
        const placement = {
            sourceIdentity: "SO:abc",
            resourceId: "LANE",
            piecesCount: 4,
        };
        expect(
            planningGraphSignature(sources, [placement, placement]),
        ).not.toBe(planningGraphSignature(sources, [placement]));
        expect(planningGraphSignature(sources, [placement])).not.toBe(
            planningGraphSignature(
                [{ ...sources[0], snapshots: ["new", 100] }],
                [placement],
            ),
        );
    });
});

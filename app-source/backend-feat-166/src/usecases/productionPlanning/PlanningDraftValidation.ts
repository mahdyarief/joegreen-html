import { langHelper } from "../../helpers/LangHelper";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import type {
    PlanningSavedSource,
    PlanningSavedLane,
    PlanningBundleGroup,
    PlanningCurrentSource,
    PlanningIssue,
} from "../../types/ProductionPlanningContracts";
import { integer, positive, inconsistentPlanning } from "./PlanningSavedRead";

/**
 * Return the approved regular division as PCS-to-bundle-count pairs.
 * Use the fewest bundles and preserve the minimum target where feasible; a short
 * remainder is allowed when no such division exists. Work is bounded by bundles, not PCS.
 */
export function expectedBundleDivision(
    quantity: number,
    minimum: number,
    maximum: number,
): Map<number, number> | null {
    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        minimum < 1 ||
        maximum < minimum
    )
        return null;
    const count = Math.ceil(quantity / maximum);
    if (count > P.MAX_BUNDLES) return null;
    const balanced = quantity >= count * minimum;
    const result = new Map<number, number>();
    let remaining = quantity;
    for (let index = 0; index < count; index++) {
        const pcs = balanced
            ? Math.min(maximum, remaining - (count - index - 1) * minimum)
            : Math.min(maximum, remaining);
        result.set(pcs, (result.get(pcs) ?? 0) + 1);
        remaining -= pcs;
    }
    return result;
}

/** Snapshot corruption is distinct from current-data issues; invoke only after the version guard. */
export function reconcileDraftGroups(
    sources: PlanningSavedSource[],
    lanes: PlanningSavedLane[],
    groups: PlanningBundleGroup[],
) {
    if (
        !sources.length ||
        sources.length > P.MAX_SOURCES ||
        !lanes.length ||
        lanes.length > P.MAX_LANES ||
        groups.length > P.MAX_BUNDLES
    )
        throw inconsistentPlanning();
    const sourceMap = new Map(sources.map((s) => [s.id, s]));
    const laneMap = new Map(lanes.map((l) => [l.id, l]));
    const quantities = new Map<string, number>(),
        counts = new Map<string, number>(),
        origins = new Map<string, Set<string>>();
    const divisions = new Map<string, Map<number, number>>();
    const used = new Map<string, number>();
    let totalBundles = 0;
    for (const g of groups) {
        const source = sourceMap.get(g.ProductionPlanningSourceId),
            lane = laneMap.get(g.ProductionPlanningLaneId);
        if (!source || !lane) throw inconsistentPlanning();
        const pcs = positive(g.piecesCount, P.MAX_PCS_PER_BUNDLE),
            count = positive(g.bundleCount, P.MAX_BUNDLES);
        totalBundles += count;
        quantities.set(
            source.id,
            (quantities.get(source.id) ?? 0) + pcs * count,
        );
        counts.set(source.id, (counts.get(source.id) ?? 0) + count);
        const division = divisions.get(source.id) ?? new Map<number, number>();
        division.set(pcs, (division.get(pcs) ?? 0) + count);
        divisions.set(source.id, division);
        const laneIds = origins.get(source.id) ?? new Set<string>();
        laneIds.add(lane.id);
        origins.set(source.id, laneIds);
        used.set(
            lane.id,
            (used.get(lane.id) ?? 0) + pcs * count * source.lengthMm,
        );
    }
    if (totalBundles > P.MAX_BUNDLES) throw inconsistentPlanning();
    for (const s of sources)
        if (
            quantities.get(s.id) !== s.plannedQty ||
            (s.sourceType === P.SOURCE_TYPE.EXTRA &&
                (counts.get(s.id) !== 1 || origins.get(s.id)?.size !== 1))
        )
            throw inconsistentPlanning();
    for (const s of sources) {
        if (s.sourceType === P.SOURCE_TYPE.EXTRA) continue;
        const expected =
            s.minPcsPerBundle === null || s.maxPcsPerBundle === null
                ? null
                : expectedBundleDivision(
                      s.plannedQty,
                      s.minPcsPerBundle,
                      s.maxPcsPerBundle,
                  );
        const actual = divisions.get(s.id);
        if (
            !expected ||
            !actual ||
            expected.size !== actual.size ||
            [...expected].some(([pcs, count]) => actual.get(pcs) !== count)
        )
            throw inconsistentPlanning();
    }
    for (const lane of lanes)
        if (!used.get(lane.id) || integer(used.get(lane.id)!) > lane.capacityMm)
            throw inconsistentPlanning();
    return {
        totalBundles,
        totalPcs: sources.reduce((n, s) => n + s.plannedQty, 0),
        totalLengthMm: sources.reduce(
            (n, s) => n + s.plannedQty * s.lengthMm,
            0,
        ),
    };
}

/**
 * Check saved placements against live grouping, division and Lane capacity facts.
 * Return actionable issues without moving bundles, reducing quantities or writing data.
 * Saved graph integrity must already have passed reconciliation.
 */
export function validateCurrentPlacement(
    sources: PlanningSavedSource[],
    groups: PlanningBundleGroup[],
    current: PlanningCurrentSource[],
    laneCapacity: Map<string, number | null>,
    laneIndexes: Map<string, number>,
): PlanningIssue[] {
    const issues: PlanningIssue[] = [];
    const add = (path: string, key: string) =>
        issues.push({ path, message: langHelper.t(key) });
    const currentById = new Map(
        current.map((s) => [s.ProductionPlanningSourceId, s]),
    );
    const savedById = new Map(
        sources.map((s, index) => [s.id, { source: s, index }]),
    );
    const divisions = new Map<string, Map<number, number>>();
    const regularUsage = new Map<string, number>(),
        extraUsage = new Map<string, number>();
    const laneGroup = new Map<string, string>();
    for (const g of groups) {
        const source = currentById.get(g.ProductionPlanningSourceId)!,
            saved = savedById.get(g.ProductionPlanningSourceId)!;
        const sourcePath = "draft.sources." + saved.index;
        if (
            source.thicknessMm === null ||
            source.diameterMm === null ||
            source.lengthMm === null
        )
            continue;
        const key = source.thicknessMm + ":" + source.diameterMm;
        const old = laneGroup.get(g.ProductionPlanningLaneId);
        if (old && old !== key) add(sourcePath, "PlanningLaneGroupInvalid");
        laneGroup.set(g.ProductionPlanningLaneId, key);
        const usage =
            saved.source.sourceType === P.SOURCE_TYPE.EXTRA
                ? extraUsage
                : regularUsage;
        usage.set(
            g.ProductionPlanningLaneId,
            (usage.get(g.ProductionPlanningLaneId) ?? 0) +
                g.piecesCount * g.bundleCount * source.lengthMm,
        );
        const division =
            divisions.get(saved.source.id) ?? new Map<number, number>();
        division.set(
            g.piecesCount,
            (division.get(g.piecesCount) ?? 0) + g.bundleCount,
        );
        divisions.set(saved.source.id, division);
    }
    sources.forEach((saved, index) => {
        const source = currentById.get(saved.id)!;
        if (saved.sourceType === P.SOURCE_TYPE.EXTRA) return;
        const expected =
            source.minPcsPerBundle === null || source.maxPcsPerBundle === null
                ? null
                : expectedBundleDivision(
                      saved.plannedQty,
                      source.minPcsPerBundle,
                      source.maxPcsPerBundle,
                  );
        const actual = divisions.get(saved.id);
        if (
            !expected ||
            !actual ||
            expected.size !== actual.size ||
            [...expected].some(([pcs, count]) => actual.get(pcs) !== count)
        )
            add("draft.sources." + index, "PlanningBundleDivisionInvalid");
    });
    for (const [laneId, capacity] of laneCapacity) {
        if (capacity === null) continue;
        const regular = regularUsage.get(laneId) ?? 0,
            extra = extraUsage.get(laneId) ?? 0;
        if (regular + extra > capacity)
            add(
                "draft.lanes." + laneIndexes.get(laneId),
                "PlanningLaneCapacityExceeded",
            );
        const balance = capacity - regular;
        if (
            extra &&
            (!regular ||
                balance <= 0 ||
                balance * 100 > capacity * P.EXTRA_MAX_REMAINING_PERCENT ||
                extra > balance)
        )
            add(
                "draft.lanes." + laneIndexes.get(laneId),
                "PlanningExtraInvalid",
            );
    }
    return issues;
}

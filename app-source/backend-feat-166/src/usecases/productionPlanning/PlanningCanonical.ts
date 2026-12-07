import { createHash } from "node:crypto";
import type {
    CreateProductionPlanningDto,
    UpdateProductionPlanningDto,
} from "../../schemas/ProductionPlanningSchema";
import { internalError } from "../../helpers/ErrorHelper";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";

/** Use a locale-independent ordering for canonical keys and sequence acquisition. */
export const comparePlanningKeys = (a: string, b: string): number =>
    a < b ? -1 : a > b ? 1 : 0;

/** Identify demand by SO line or product/length; Extra also retains its physical origin Lane. */
export function planningSourceIdentity(
    source: CreateProductionPlanningDto["sources"][number],
    originResourceId?: string,
): string {
    if (source.sourceType === P.SOURCE_TYPE.SO)
        return JSON.stringify([
            source.sourceType,
            source.OrderItemId.toLowerCase(),
        ]);
    if (source.sourceType === P.SOURCE_TYPE.EXTRA && !originResourceId)
        throw internalError("PlanningDataInconsistent");
    return JSON.stringify([
        source.sourceType,
        source.ProductMasterId.toLowerCase(),
        source.lengthMm,
        source.sourceType === P.SOURCE_TYPE.EXTRA
            ? originResourceId!.toLowerCase()
            : null,
    ]);
}

/**
 * Hash validated submitted content, including request aliases and the original Update version.
 * Normalize UUID casing and array ordering while retaining duplicate physical bundles.
 * Mutable masters, generated IDs and actor identity do not affect same-operation replay.
 */
export function planningRequestHash(
    body: CreateProductionPlanningDto | UpdateProductionPlanningDto,
    targetPlanningId?: string,
): string {
    const content = {
        action: targetPlanningId ? "UPDATE_PROCESS" : "CREATE_PROCESS",
        target: targetPlanningId?.toLowerCase() ?? null,
        version: "version" in body ? body.version : null,
        status: body.status,
        productionDueDate: body.productionDueDate,
        YardConfigurationId: body.YardConfigurationId.toLowerCase(),
        sources: body.sources
            .map((s) =>
                s.sourceType === "SO"
                    ? {
                          sourceKey: s.sourceKey,
                          sourceType: s.sourceType,
                          OrderItemId: s.OrderItemId.toLowerCase(),
                          plannedQty: s.plannedQty,
                      }
                    : {
                          sourceKey: s.sourceKey,
                          sourceType: s.sourceType,
                          ProductMasterId: s.ProductMasterId.toLowerCase(),
                          lengthMm: s.lengthMm,
                          plannedQty: s.plannedQty,
                      },
            )
            .sort((a, b) => comparePlanningKeys(a.sourceKey, b.sourceKey)),
        lanes: body.lanes
            .map((l) => ({
                BcResourceId: l.BcResourceId.toLowerCase(),
                bundles: l.bundles
                    .map((b) => ({
                        sourceKey: b.sourceKey,
                        piecesCount: b.piecesCount,
                    }))
                    .sort(
                        (a, b) =>
                            comparePlanningKeys(a.sourceKey, b.sourceKey) ||
                            a.piecesCount - b.piecesCount,
                    ),
            }))
            .sort((a, b) =>
                comparePlanningKeys(a.BcResourceId, b.BcResourceId),
            ),
    };
    return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export interface BusinessSource {
    /** Derived from OrderItemId, or product/length/type plus Extra origin Lane; never sourceKey. */
    identity: string;
    plannedQty: number;
    /** Fixed-order accepted snapshot tuple supplied by the authoritative resolver. */
    snapshots: Array<string | number | boolean | null>;
}
export interface BusinessPlacement {
    sourceIdentity: string;
    resourceId: string;
    piecesCount: number;
}
export interface BusinessLane {
    resourceId: string;
    code: string;
    capacityMm: number;
}

/**
 * Describe the effective business graph for child-row retention, not Process replay.
 * Ignore aliases and row ordering while preserving snapshots and bundle multiplicity.
 */
export function planningGraphSignature(
    sources: BusinessSource[],
    placements: BusinessPlacement[],
    lanes: BusinessLane[] = [],
): string {
    const normalizedSources = sources
        .map((s) => [s.identity, s.plannedQty, s.snapshots] as const)
        .sort((a, b) => comparePlanningKeys(a[0], b[0]));
    const normalizedPlacements = placements
        .map(
            (p) =>
                [
                    p.sourceIdentity,
                    p.resourceId.toLowerCase(),
                    p.piecesCount,
                ] as const,
        )
        .sort(
            (a, b) =>
                comparePlanningKeys(a[0], b[0]) ||
                comparePlanningKeys(a[1], b[1]) ||
                a[2] - b[2],
        );
    const normalizedLanes = lanes
        .map((l) => [l.resourceId.toLowerCase(), l.code, l.capacityMm] as const)
        .sort((a, b) => comparePlanningKeys(a[0], b[0]));
    return JSON.stringify({
        sources: normalizedSources,
        placements: normalizedPlacements,
        lanes: normalizedLanes,
    });
}

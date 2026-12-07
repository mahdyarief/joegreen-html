import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { langHelper } from "../../helpers/LangHelper";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import {
    PlanningParamsSchema,
    PlanningEmptyQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningEditData,
    PlanningSavedLane,
    PlanningBundleGroup,
    PlanningIssue,
} from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import {
    savedHeader,
    verifyPlanningVersion,
    planningNotDraft,
    mapSavedSource,
    savedSourceColumns,
    savedSourceJoins,
    savedSourceOrder,
    readOptions,
    positive,
    integer,
    inconsistentPlanning,
    verifySourceSummary,
} from "./PlanningSavedRead";
import { currentSource, CurrentSourceRow } from "./PlanningCurrentSource";
import {
    reconcileDraftGroups,
    validateCurrentPlacement,
} from "./PlanningDraftValidation";
import { planningLaneOption } from "./PlanningYardReads";
import { totalVolume } from "./PlanningArithmetic";

type EditLaneRow = PlanningSavedLane & {
    currentResourceId: string | null;
    resourceCandidateId: string | null;
    isActiveFromBc: number | boolean | null;
    no: string | null;
    name: string | null;
    name2: string | null;
    availabilityVersion: number | null;
    configurationId: string | null;
    capacityMeters: string | null;
    resourceAvailabilityVersion: number | null;
};

/** Current header facts deduplicated by saved identity, without candidate eligibility filters. */
export function editSalesOrders(
    rows: Array<{
        sourceType: string;
        OrderId: number | null;
        deliveryStartDate: string | null;
        deliveryEndDate: string | null;
        customerRegistrationNumber: string | null;
    }>,
): PlanningEditData["current"]["salesOrders"] {
    return [
        ...new Map(
            rows
                .filter((s) => s.sourceType === "SO" && s.OrderId !== null)
                .map((s) => [
                    Number(s.OrderId),
                    {
                        id: Number(s.OrderId),
                        deliveryStartDate: s.deliveryStartDate,
                        deliveryEndDate: s.deliveryEndDate,
                        customerRegistrationNumber:
                            s.customerRegistrationNumber,
                    },
                ]),
        ).values(),
    ];
}

export class GetProductionPlanningEditDataUseCase {
    /**
     * Hydrate a Draft with saved inputs, compact placements and current validation facts.
     * Current-data issues guide explicit Reset; this reader never recalculates saved
     * allocations, reserves quantity or proves future submit eligibility.
     */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningEditData> {
        const { id } = validateAllOrThrow(PlanningParamsSchema, params);
        validateAllOrThrow(PlanningEmptyQuerySchema, query);
        requirePlanningInternalActor(actor);
        // Step 1: load the saved Draft and batch current source/Lane facts with compact bundle groups.
        const header = await savedHeader(id);
        if (header.status !== P.STATUS.DRAFT) throw planningNotDraft();
        type EditSourceRow = CurrentSourceRow & {
            deliveryStartDate: string | null;
            deliveryEndDate: string | null;
            customerRegistrationNumber: string | null;
        };
        const sourceRows: EditSourceRow[] =
            await DB_PRIMARY.sequelize.query<EditSourceRow>(
                `SELECT ${savedSourceColumns},
                DATE_FORMAT(o.deliveryStartDate, '%Y-%m-%d') AS deliveryStartDate,
                DATE_FORMAT(o.deliveryEndDate, '%Y-%m-%d') AS deliveryEndDate,
                c.registrationNumber AS customerRegistrationNumber,
                o.id AS currentOrderId, o.status AS currentOrderStatus, oi.id AS currentOrderItemId,
                oi.ProductMasterId AS lineProductId, oi.category AS lineCategory, oi.lengthMm AS lineLengthMm,
                oi.itemCode AS lineItemCode, oi.snapWidthMm AS lineWidthMm, oi.snapDryWeightPerM2 AS lineDryWeightPerM2,
                oi.quantity, oi.qtyProductionPlanned, pm.id AS currentProductId, pm.category AS currentCategory,
                pm.status AS currentProductStatus, pm.thicknessMm AS currentThicknessMm, pm.diameterMm AS currentDiameterMm,
                pm.panelType AS currentPanelType, pm.minLengthMm AS currentMinLengthMm,
                pm.maxLengthMm AS currentMaxLengthMm, pm.lengthStepMm AS currentLengthStepMm,
                pm.widthMm AS currentWidthMm, pm.dryWeightPerM2 AS currentDryWeightPerM2,
                pm.hollowCount AS currentHollowCount, pm.wireType AS currentWireType, pm.wiredCode AS currentWiredCode
             FROM tb_production_planning_source s ${savedSourceJoins}
             LEFT JOIN tb_product_master pm ON pm.id = CASE WHEN s.sourceType = 'SO' THEN oi.ProductMasterId ELSE s.ProductMasterId END
                AND pm.deletedAt IS NULL
             WHERE s.ProductionPlanningId = :id ${savedSourceOrder} LIMIT :limit`,
                {
                    ...readOptions,
                    replacements: { id, limit: P.MAX_SOURCES + 1 },
                },
            );
        const [groupRows, laneRows]: [PlanningBundleGroup[], EditLaneRow[]] =
            await Promise.all([
                sourceRows.length
                    ? DB_PRIMARY.sequelize.query<PlanningBundleGroup>(
                          `SELECT pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId, b.piecesCount, COUNT(*) AS bundleCount
                 FROM tb_production_planning_po_line pl JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
                 JOIN tb_production_planning_bundle b ON b.ProductionPlanningPoLineId = pl.id
                 WHERE po.ProductionPlanningId = :id AND pl.ProductionPlanningSourceId IN (:sourceIds)
                 GROUP BY pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId, b.piecesCount
                 ORDER BY pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId, b.piecesCount LIMIT :limit`,
                          {
                              ...readOptions,
                              replacements: {
                                  id,
                                  sourceIds: sourceRows.map((s) => s.id),
                                  limit: P.MAX_BUNDLES + 1,
                              },
                          },
                      )
                    : Promise.resolve([]),
                DB_PRIMARY.sequelize.query<EditLaneRow>(
                    `SELECT l.id, l.BcResourceId, l.laneCodeSnapshot AS laneCode, l.capacityMm,
                    r.id AS currentResourceId, r.YardCandidateId AS resourceCandidateId, r.isActiveFromBc,
                    r.no, r.name, r.name2, r.availabilityVersion, lc.id AS configurationId,
                    lc.capacityMeters, lc.resourceAvailabilityVersion
                 FROM tb_production_planning_lane l
                 LEFT JOIN tb_bc_resources r ON r.id = l.BcResourceId
                 LEFT JOIN tb_yard_lane_configuration lc ON lc.BcResourceId = l.BcResourceId AND lc.YardConfigurationId = :yardId
                 WHERE l.ProductionPlanningId = :id ORDER BY l.laneCodeSnapshot, l.id LIMIT :limit`,
                    {
                        ...readOptions,
                        replacements: {
                            id,
                            yardId: header.YardConfigurationId,
                            limit: P.MAX_LANES + 1,
                        },
                    },
                ),
            ]);
        // Step 2: ensure the graph revision is stable before checking persisted invariants.
        await verifyPlanningVersion(id, header);
        const sources = sourceRows.map(mapSavedSource);
        verifySourceSummary(header, sources);
        const lanes: PlanningSavedLane[] = laneRows.map((l) => ({
            id: l.id,
            BcResourceId: l.BcResourceId,
            laneCode: l.laneCode,
            capacityMm: positive(l.capacityMm, P.CAPACITY_MAX_MM),
        }));
        const bundleGroups = groupRows.map((g) => ({
            ProductionPlanningSourceId: g.ProductionPlanningSourceId,
            ProductionPlanningLaneId: g.ProductionPlanningLaneId,
            piecesCount: positive(g.piecesCount, P.MAX_PCS_PER_BUNDLE),
            bundleCount: positive(g.bundleCount, P.MAX_BUNDLES),
        }));
        const totals = reconcileDraftGroups(sources, lanes, bundleGroups);
        if (
            totals.totalBundles !== integer(header.totalBundles) ||
            totals.totalPcs !== integer(header.totalPcs) ||
            totals.totalLengthMm !== integer(header.totalLengthMm) ||
            lanes.length !== integer(header.laneCount)
        )
            throw inconsistentPlanning();
        // Step 3: report current eligibility and placement issues without altering saved inputs.
        const issues: PlanningIssue[] = [];
        if (!header.currentYardId || header.currentYardStatus !== "ACTIVE")
            issues.push({
                path: "draft.YardConfigurationId",
                message: langHelper.t(
                    header.currentYardId
                        ? "PlanningYardInactive"
                        : "PlanningLaneUnavailable",
                ),
            });
        const resolved = sourceRows.map(currentSource);
        for (const result of resolved) issues.push(...result.issues);
        const capacities = new Map<string, number | null>(),
            laneIndexes = new Map<string, number>();
        const currentLanes: PlanningEditData["current"]["lanes"] = laneRows.map(
            (row, index) => {
                const missing =
                    !row.currentResourceId ||
                    !row.isActiveFromBc ||
                    row.resourceCandidateId !== header.currentYardCandidateId;
                const option = missing
                    ? null
                    : planningLaneOption({
                          id: row.currentResourceId!,
                          no: row.no!,
                          name: row.name,
                          name2: row.name2,
                          availabilityVersion: row.availabilityVersion!,
                          configurationId: row.configurationId,
                          capacityMeters: row.capacityMeters,
                          resourceAvailabilityVersion:
                              row.resourceAvailabilityVersion,
                      });
                const laneStatus = option?.laneStatus ?? "MISSING_FROM_BC",
                    capacityMm = option?.capacityMm ?? null;
                capacities.set(row.id, capacityMm);
                laneIndexes.set(row.id, index);
                if (laneStatus !== "CONFIGURED")
                    issues.push({
                        path: "draft.lanes." + index,
                        message:
                            option?.disabledReason ??
                            langHelper.t("PlanningLaneUnavailable"),
                    });
                return {
                    ProductionPlanningLaneId: row.id,
                    laneStatus,
                    capacityMm,
                };
            },
        );
        const current = resolved.map((r) => r.source);
        issues.push(
            ...validateCurrentPlacement(
                sources,
                bundleGroups,
                current,
                capacities,
                laneIndexes,
            ),
        );
        let volume: Pick<
            PlanningEditData["current"],
            "volumeState" | "concreteVolumeM3"
        >;
        try {
            volume = totalVolume(
                current.map((s) => ({
                    densityUsedKgPerM3: s.densityUsedKgPerM3,
                    isDensityEstimated: s.isDensityEstimated,
                    concreteVolumeM3: s.concreteVolumeM3,
                    volumeState:
                        s.concreteVolumeM3 !== null && !s.isDensityEstimated
                            ? P.VOLUME_STATE.COMPLETE
                            : P.VOLUME_STATE.PARTIAL,
                })),
            );
        } catch (error) {
            if (
                !(error as { isApiError?: boolean })?.isApiError ||
                (error as { num: number }).num !== 400
            )
                throw error;
            volume = {
                concreteVolumeM3: null,
                volumeState: P.VOLUME_STATE.PARTIAL,
            };
            issues.push({
                path: "draft.sources",
                message: langHelper.t("PlanningVolumeOverflow"),
            });
        }
        const seenIssues = new Set<string>();
        const uniqueIssues = issues.filter((issue) => {
            const key = JSON.stringify([issue.path, issue.message]);
            if (seenIssues.has(key)) return false;
            seenIssues.add(key);
            return true;
        });
        return {
            draft: {
                id: header.id,
                code: header.code,
                version: positive(header.version, 4294967295),
                productionDueDate: header.productionDueDate,
                YardConfigurationId: header.YardConfigurationId,
                sources,
                lanes,
                bundleGroups,
            },
            current: {
                salesOrders: editSalesOrders(sourceRows),
                sources: current,
                yard:
                    header.currentYardId &&
                    header.yardName !== null &&
                    header.currentYardStatus
                        ? {
                              id: header.currentYardId,
                              name: header.yardName,
                              status: header.currentYardStatus,
                          }
                        : null,
                lanes: currentLanes,
                ...volume,
            },
            validation: {
                requiresReset: uniqueIssues.length > 0,
                issues: uniqueIssues,
            },
        };
    }
}
export const getProductionPlanningEditDataUseCase =
    new GetProductionPlanningEditDataUseCase();

import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    PlanningParamsSchema,
    PlanningEmptyQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import type {
    PlanningDetail,
    PlanningPo,
    PlanningPoLine,
    PlanningLane,
} from "../../types/ProductionPlanningContracts";
import {
    planningActionPermissions,
    PlanningReadActor,
} from "./PlanningReadAccess";
import {
    savedHeader,
    verifyPlanningVersion,
    headerProjection,
    savedSourceColumns,
    savedSourceJoins,
    savedSourceOrder,
    mapSavedSource,
    SavedSourceRow,
    readOptions,
    integer,
    positive,
    inconsistentPlanning,
    verifySourceSummary,
} from "./PlanningSavedRead";

type PoRow = PlanningPo & {
    laneId: string | null;
    BcResourceId: string | null;
    laneCode: string | null;
    capacityMm: number | null;
};

export class GetProductionPlanningUseCase {
    /**
     * Read saved Sources and PO/Lane projections without refreshing technical snapshots.
     * Bound every collection and verify the final header revision before diagnosing
     * integrity; current labels may change independently of the saved planning graph.
     */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningDetail> {
        const { id } = validateAllOrThrow(PlanningParamsSchema, params);
        validateAllOrThrow(PlanningEmptyQuerySchema, query);
        const access = await planningActionPermissions(actor);
        // Step 1: establish the saved revision and load its bounded child projections.
        const header = await savedHeader(id);
        const [sourceRows, poRows]: [SavedSourceRow[], PoRow[]] =
            await Promise.all([
                DB_PRIMARY.sequelize.query<SavedSourceRow>(
                    `SELECT ${savedSourceColumns} FROM tb_production_planning_source s ${savedSourceJoins}
                 WHERE s.ProductionPlanningId = :id ${savedSourceOrder} LIMIT :limit`,
                    {
                        ...readOptions,
                        replacements: { id, limit: P.MAX_SOURCES + 1 },
                    },
                ),
                DB_PRIMARY.sequelize.query<PoRow>(
                    `SELECT po.id, po.poType, po.ProductionPlanningLaneId, po.bcProdOrderNo, po.bcProductionOrderCreateStatus,
                    l.id AS laneId, l.BcResourceId, l.laneCodeSnapshot AS laneCode, l.capacityMm
                 FROM tb_production_planning_po po LEFT JOIN tb_production_planning_lane l
                   ON l.id = po.ProductionPlanningLaneId AND l.ProductionPlanningId = po.ProductionPlanningId
                 WHERE po.ProductionPlanningId = :id ORDER BY po.poType ASC, po.id ASC LIMIT :limit`,
                    {
                        ...readOptions,
                        replacements: { id, limit: P.MAX_LANES + 2 },
                    },
                ),
            ]);
        const lines: PlanningPoLine[] = poRows.length
            ? await DB_PRIMARY.sequelize.query<PlanningPoLine>(
                  `SELECT pl.id, pl.ProductionPlanningPoId, pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId,
                pl.allocatedQty, pl.plannedBundles AS bundleCount
             FROM tb_production_planning_po_line pl
             WHERE pl.ProductionPlanningPoId IN (:poIds)
             ORDER BY pl.ProductionPlanningPoId ASC, pl.id ASC LIMIT :limit`,
                  {
                      ...readOptions,
                      replacements: {
                          poIds: poRows.map((po) => po.id),
                          limit: P.MAX_BUNDLES + 1,
                      },
                  },
              )
            : [];
        // Step 2: reject a concurrent replacement before interpreting mixed reads as corruption.
        await verifyPlanningVersion(id, header);
        if (
            !sourceRows.length ||
            sourceRows.length > P.MAX_SOURCES ||
            !poRows.length ||
            poRows.length > P.MAX_LANES + 1 ||
            !lines.length ||
            lines.length > P.MAX_BUNDLES
        )
            throw inconsistentPlanning();
        const sources = sourceRows.map(mapSavedSource),
            sourceById = new Map(sources.map((s) => [s.id, s]));
        verifySourceSummary(header, sources);
        const lanes = new Map<string, PlanningLane>(),
            pos = new Map<string, PlanningPo>();
        let extras = 0;
        for (const po of poRows) {
            if (po.poType === P.PO_TYPE.REGULAR) {
                if (
                    !po.laneId ||
                    po.laneId !== po.ProductionPlanningLaneId ||
                    !po.BcResourceId ||
                    po.laneCode === null ||
                    po.capacityMm === null ||
                    lanes.has(po.laneId)
                )
                    throw inconsistentPlanning();
                lanes.set(po.laneId, {
                    id: po.laneId,
                    BcResourceId: po.BcResourceId,
                    laneCode: po.laneCode,
                    capacityMm: positive(po.capacityMm, P.CAPACITY_MAX_MM),
                    usedMm: 0,
                    balanceMm: 0,
                });
            } else if (
                po.poType !== P.PO_TYPE.EXTRA ||
                po.ProductionPlanningLaneId !== null ||
                ++extras > 1
            )
                throw inconsistentPlanning();
            pos.set(po.id, {
                id: po.id,
                poType: po.poType,
                ProductionPlanningLaneId: po.ProductionPlanningLaneId,
                bcProdOrderNo: po.bcProdOrderNo,
                bcProductionOrderCreateStatus: po.bcProductionOrderCreateStatus,
            });
        }
        // Step 3: reconcile physical Lane usage and source quantities without further SQL.
        const allocated = new Map<string, number>(),
            sourceBundleCount = new Map<string, number>(),
            extraOrigins = new Map<string, string>();
        const nonemptyPos = new Set<string>();
        const poLines: PlanningPoLine[] = lines.map((line) => {
            const po = pos.get(line.ProductionPlanningPoId),
                source = sourceById.get(line.ProductionPlanningSourceId),
                lane = lanes.get(line.ProductionPlanningLaneId);
            if (
                !po ||
                !source ||
                !lane ||
                (source.sourceType === P.SOURCE_TYPE.EXTRA) !==
                    (po.poType === P.PO_TYPE.EXTRA) ||
                (po.poType === P.PO_TYPE.REGULAR &&
                    po.ProductionPlanningLaneId !== lane.id)
            )
                throw inconsistentPlanning();
            const qty = positive(line.allocatedQty, 4294967295),
                bundleCount = positive(line.bundleCount, P.MAX_BUNDLES);
            if (source.sourceType === P.SOURCE_TYPE.EXTRA) {
                if (extraOrigins.has(source.id)) throw inconsistentPlanning();
                extraOrigins.set(source.id, lane.id);
            }
            lane.usedMm += qty * source.lengthMm;
            allocated.set(source.id, (allocated.get(source.id) ?? 0) + qty);
            sourceBundleCount.set(
                source.id,
                (sourceBundleCount.get(source.id) ?? 0) + bundleCount,
            );
            nonemptyPos.add(po.id);
            return {
                id: line.id,
                ProductionPlanningPoId: po.id,
                ProductionPlanningSourceId: source.id,
                ProductionPlanningLaneId: lane.id,
                allocatedQty: qty,
                bundleCount,
            };
        });
        const overview = headerProjection(header, access);
        let totalPcs = 0,
            totalLength = 0,
            totalBundles = 0;
        for (const source of sources) {
            if (
                allocated.get(source.id) !== source.plannedQty ||
                (source.sourceType === P.SOURCE_TYPE.EXTRA &&
                    sourceBundleCount.get(source.id) !== 1) ||
                (source.sourceType === P.SOURCE_TYPE.SO
                    ? source.OrderId === null || source.OrderItemId === null
                    : source.OrderId !== null || source.OrderItemId !== null)
            )
                throw inconsistentPlanning();
            totalPcs += source.plannedQty;
            totalLength += source.plannedQty * source.lengthMm;
            totalBundles += sourceBundleCount.get(source.id) ?? 0;
        }
        for (const lane of lanes.values()) {
            integer(lane.usedMm);
            lane.balanceMm = lane.capacityMm - lane.usedMm;
            if (lane.balanceMm < 0 || !lane.usedMm)
                throw inconsistentPlanning();
        }
        if (
            nonemptyPos.size !== pos.size ||
            lanes.size !== overview.laneCount ||
            lanes.size > P.MAX_LANES ||
            totalPcs !== overview.totalPcs ||
            totalLength !== overview.totalLengthMm ||
            totalBundles !== overview.totalBundles
        )
            throw inconsistentPlanning();
        return {
            ...overview,
            sources,
            lanes: [...lanes.values()],
            pos: [...pos.values()],
            poLines,
        };
    }
}
export const getProductionPlanningUseCase = new GetProductionPlanningUseCase();

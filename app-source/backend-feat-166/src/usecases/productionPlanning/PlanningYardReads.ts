import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { badRequest, notFound } from "../../helpers/ErrorHelper";
import { langHelper } from "../../helpers/LangHelper";
import { YARD } from "../../constants/YardConstants";
import {
    PlanningYardsQuerySchema,
    PlanningHistoricalYardsQuerySchema,
    PlanningParamsSchema,
    PlanningEmptyQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningYardOption,
    PlanningHistoricalYardOption,
    PlanningLaneOptions,
    PlanningLaneOption,
} from "../../types/ProductionPlanningContracts";
import { resourceLabel } from "../yardConfiguration/YardConfigurationQueryHelper";
import { capacityMillimeters } from "./PlanningArithmetic";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";

export class ListPlanningYardsUseCase {
    /** Offer active configured Yards with available Resources; readiness is checked per Lane later. */
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningYardOption[]> {
        requirePlanningInternalActor(actor);
        const dto = validateAllOrThrow(PlanningYardsQuerySchema, query);
        return DB_PRIMARY.sequelize.query<PlanningYardOption>(
            `SELECT yc.id, c.code, yc.name
             FROM tb_yard_configuration yc
             JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
             WHERE yc.status = :activeStatus AND c.availableLaneCount > 0
               ${dto.search ? "AND (c.code LIKE :search OR yc.name LIKE :search)" : ""}
             ORDER BY c.code ASC, yc.id ASC LIMIT :limit`,
            {
                type: QueryTypes.SELECT,
                useMaster: true,
                replacements: {
                    activeStatus: YARD.STATUS.ACTIVE,
                    search: dto.search ? "%" + dto.search + "%" : null,
                    limit: dto.pageSize,
                },
            },
        );
    }
}

export class ListPlanningHistoricalYardsUseCase {
    /** Offer Yards referenced by saved planning, independent of current form eligibility. */
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningHistoricalYardOption[]> {
        requirePlanningInternalActor(actor);
        const dto = validateAllOrThrow(
            PlanningHistoricalYardsQuerySchema,
            query,
        );
        return DB_PRIMARY.sequelize.query<PlanningHistoricalYardOption>(
            `SELECT yc.id, c.code FROM tb_yard_configuration yc
             JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
             WHERE EXISTS (SELECT 1 FROM tb_production_planning p WHERE p.YardConfigurationId = yc.id)
               ${dto.search ? "AND c.code LIKE :search" : ""}
             ORDER BY c.code ASC, yc.id ASC LIMIT :limit`,
            {
                type: QueryTypes.SELECT,
                useMaster: true,
                replacements: {
                    search: dto.search ? "%" + dto.search + "%" : null,
                    limit: dto.pageSize,
                },
            },
        );
    }
}

type LaneRow = {
    id: string;
    no: string;
    name: string | null;
    name2: string | null;
    availabilityVersion: number;
    configurationId: string | null;
    capacityMeters: string | null;
    resourceAvailabilityVersion: number | null;
};

/** Only available rows reach this projection. Missing history remains owned by saved planning reads. */
export function planningLaneOption(row: LaneRow): PlanningLaneOption {
    const capacity = row.capacityMeters;
    const validCapacity =
        capacity !== null &&
        /^\d+(\.\d{1,3})?$/.test(capacity) &&
        Number(capacity) >= YARD.CAPACITY_MIN &&
        Number(capacity) <= YARD.CAPACITY_MAX;
    const configured =
        row.configurationId !== null &&
        validCapacity &&
        row.resourceAvailabilityVersion === row.availabilityVersion;
    const status = configured
        ? YARD.LANE_STATUS.CONFIGURED
        : row.configurationId
          ? YARD.LANE_STATUS.NEEDS_CONFIGURATION
          : YARD.LANE_STATUS.NEW;
    return {
        BcResourceId: row.id,
        no: row.no,
        name: resourceLabel(row),
        laneStatus: status,
        capacityMm: configured ? capacityMillimeters(capacity!) : null,
        disabledReason: configured
            ? null
            : langHelper.t(
                  row.configurationId
                      ? "PlanningLaneNeedsConfiguration"
                      : "PlanningLaneNotConfigured",
              ),
    };
}

export class GetPlanningYardLanesUseCase {
    /** Read available Lane options with readiness reasons; Missing history is not selectable. */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningLaneOptions> {
        requirePlanningInternalActor(actor);
        const dto = validateAllOrThrow(PlanningParamsSchema, params);
        validateAllOrThrow(PlanningEmptyQuerySchema, query);
        const headers = await DB_PRIMARY.sequelize.query<{
            id: string;
            code: string;
            name: string;
            status: string;
            YardCandidateId: string;
        }>(
            `SELECT yc.id, yc.name, yc.status, yc.YardCandidateId, c.code
             FROM tb_yard_configuration yc JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
             WHERE yc.id = :id LIMIT 1`,
            {
                type: QueryTypes.SELECT,
                useMaster: true,
                replacements: { id: dto.id },
            },
        );
        const yard = headers[0];
        if (!yard) throw notFound();
        if (yard.status !== YARD.STATUS.ACTIVE)
            throw badRequest("PlanningYardInactive");
        const rows = await DB_PRIMARY.sequelize.query<LaneRow>(
            `SELECT r.id, r.no, r.name, r.name2, r.availabilityVersion,
                    l.id AS configurationId, l.capacityMeters, l.resourceAvailabilityVersion
             FROM tb_bc_resources r
             LEFT JOIN tb_yard_lane_configuration l ON l.BcResourceId = r.id AND l.YardConfigurationId = :id
             WHERE r.YardCandidateId = :candidateId AND r.isActiveFromBc = 1
             ORDER BY r.no ASC, r.id ASC LIMIT :limit`,
            {
                type: QueryTypes.SELECT,
                useMaster: true,
                replacements: {
                    id: dto.id,
                    candidateId: yard.YardCandidateId,
                    limit: YARD.MAX_LANES + 1,
                },
            },
        );
        if (rows.length > YARD.MAX_LANES)
            throw badRequest("PlanningLaneLimitExceeded");
        return {
            YardConfigurationId: yard.id,
            code: yard.code,
            name: yard.name,
            lanes: rows.map(planningLaneOption),
        };
    }
}

export const listPlanningYardsUseCase = new ListPlanningYardsUseCase();
export const listPlanningHistoricalYardsUseCase =
    new ListPlanningHistoricalYardsUseCase();
export const getPlanningYardLanesUseCase = new GetPlanningYardLanesUseCase();

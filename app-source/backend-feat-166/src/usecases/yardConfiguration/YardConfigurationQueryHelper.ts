import { QueryTypes, Transaction } from "sequelize";
import { YARD } from "../../constants/YardConstants";
import { badRequest } from "../../helpers/ErrorHelper";
import type {
    YardConfigurationDetail,
    YardConfigurationRecord,
    YardLaneDetail,
} from "../../types/YardConfigurationContracts";

type CandidateRow = {
    id: string;
    code: string;
    suggestedName: string;
    membershipVersion: number;
    availableLaneCount: number;
};

type CandidateLaneDropdownRow = CandidateRow & {
    existingConfigurationId: string | null;
};

type ResourceRow = {
    id: string;
    no: string;
    name: string | null;
    name2: string | null;
    availabilityVersion: number;
};

type SavedLaneRow = {
    id: string;
    YardConfigurationId: string;
    BcResourceId: string;
    no: string;
    capacityMeters: string | number | null;
    resourceAvailabilityVersion: number;
    resourceNameSnapshot: string;
};

/** Resolve a display label using the primary name, secondary name, and Resource code in that order. */
export const resourceLabel = (resource: ResourceRow) =>
    resource.name?.trim() || resource.name2?.trim() || resource.no;
/** Convert MySQL DECIMAL values to API numbers while preserving unset capacity. */
const toNumber = (value: string | number | null): number | null =>
    value === null ? null : Number(value);

/** Read a candidate by primary key and optionally lock it for a configuration write. */
export async function getCandidate(
    id: string,
    transaction?: Transaction,
    lock = false,
): Promise<CandidateRow | null> {
    const rows = await DB_PRIMARY.sequelize.query<CandidateRow>(
        `SELECT id, code, suggestedName, membershipVersion, availableLaneCount
         FROM tb_yard_candidate
         WHERE id = :id
         LIMIT 1${lock ? " FOR UPDATE" : ""}`,
        { type: QueryTypes.SELECT, replacements: { id }, transaction },
    );
    return rows[0] ?? null;
}

/** Read candidate eligibility and configuration existence together for the Create dropdown. */
export async function getCandidateLaneDropdown(
    id: string,
): Promise<CandidateLaneDropdownRow | null> {
    const rows = await DB_PRIMARY.sequelize.query<CandidateLaneDropdownRow>(
        `SELECT c.id, c.code, c.suggestedName, c.membershipVersion,
                c.availableLaneCount, yc.id AS existingConfigurationId
         FROM tb_yard_candidate c
         LEFT JOIN tb_yard_configuration yc
           ON yc.YardCandidateId = c.id
         WHERE c.id = :id
         LIMIT 1`,
        { type: QueryTypes.SELECT, replacements: { id } },
    );
    return rows[0] ?? null;
}

/** Read active Resources for one candidate, with optional lookahead for overflow detection. */
export async function getAvailableResources(
    candidateId: string,
    transaction?: Transaction,
    limit?: number,
): Promise<ResourceRow[]> {
    return DB_PRIMARY.sequelize.query<ResourceRow>(
        `SELECT id, no,
                COALESCE(NULLIF(TRIM(name), ''), NULLIF(TRIM(name2), ''), no) AS name,
                name2, availabilityVersion
         FROM tb_bc_resources
         WHERE YardCandidateId = :candidateId
           AND isActiveFromBc = 1
         ORDER BY no ASC, id ASC
         ${limit ? "LIMIT :limit" : ""}`,
        {
            type: QueryTypes.SELECT,
            replacements: limit ? { candidateId, limit } : { candidateId },
            transaction,
        },
    );
}

/** Read saved Lane rows and their Resource codes, including retained inactive Resources. */
export async function getSavedLanes(
    configurationId: string,
    transaction?: Transaction,
    limit = YARD.MAX_LANES + 1,
): Promise<SavedLaneRow[]> {
    return DB_PRIMARY.sequelize.query<SavedLaneRow>(
        `SELECT l.id, l.YardConfigurationId, l.BcResourceId, r.no, l.capacityMeters,
                l.resourceAvailabilityVersion, l.resourceNameSnapshot
         FROM tb_yard_lane_configuration l
         INNER JOIN tb_bc_resources r ON r.id = l.BcResourceId
         WHERE l.YardConfigurationId = :configurationId
         ORDER BY l.BcResourceId ASC
         LIMIT :limit`,
        {
            type: QueryTypes.SELECT,
            replacements: { configurationId, limit },
            transaction,
        },
    );
}

/** Reconcile current Resources and saved history for the shared Detail and Edit response. */
export function buildDetail(
    header: {
        id: string;
        code: string;
        name: string;
        status: "ACTIVE" | "INACTIVE";
        version: number;
        YardCandidateId: string;
        membershipVersion: number;
        availableLaneCount: number;
    },
    resources: ResourceRow[],
    savedLanes: SavedLaneRow[],
): YardConfigurationDetail {
    const resourceIds = new Set(resources.map((resource) => resource.id));
    const savedByResource = new Map(
        savedLanes.map((lane) => [lane.BcResourceId, lane]),
    );
    const lanes: YardLaneDetail[] = resources.map((resource) => {
        const saved = savedByResource.get(resource.id);
        const capacity = toNumber(saved?.capacityMeters ?? null);
        // A saved capacity belongs to the availability cycle in which it was configured.
        const configured = Boolean(
            saved &&
            capacity !== null &&
            capacity >= YARD.CAPACITY_MIN &&
            capacity <= YARD.CAPACITY_MAX &&
            saved.resourceAvailabilityVersion === resource.availabilityVersion,
        );

        return {
            BcResourceId: resource.id,
            no: resource.no,
            name: resourceLabel(resource),
            laneStatus: saved
                ? configured
                    ? YARD.LANE_STATUS.CONFIGURED
                    : YARD.LANE_STATUS.NEEDS_CONFIGURATION
                : YARD.LANE_STATUS.NEW,
            capacityMeters: configured ? capacity : null,
        };
    });

    for (const saved of savedLanes) {
        if (!resourceIds.has(saved.BcResourceId)) {
            lanes.push({
                BcResourceId: saved.BcResourceId,
                no: saved.no,
                name: saved.resourceNameSnapshot,
                laneStatus: YARD.LANE_STATUS.MISSING_FROM_BC,
                capacityMeters: null,
            });
        }
    }

    const available = lanes.filter(
        (lane) => lane.laneStatus !== YARD.LANE_STATUS.MISSING_FROM_BC,
    );
    const validAvailable = available.filter(
        (lane) => lane.laneStatus === YARD.LANE_STATUS.CONFIGURED,
    );
    // An incomplete available set has no usable total. Missing history does not contribute.
    const yardCapacityMeters =
        available.length === 0
            ? 0
            : validAvailable.length === available.length
              ? validAvailable.reduce(
                    (total, lane) => total + (lane.capacityMeters ?? 0),
                    0,
                )
              : null;

    return {
        id: header.id,
        code: header.code,
        name: header.name,
        status: header.status,
        availableLaneCount: header.availableLaneCount,
        yardCapacityMeters,
        YardCandidateId: header.YardCandidateId,
        version: header.version,
        membershipVersion: header.membershipVersion,
        lanes,
    };
}

/** Project the List contract from a Yard header and its computed capacity. */
export function toRecord(
    header: {
        id: string;
        code: string;
        name: string;
        status: "ACTIVE" | "INACTIVE";
        availableLaneCount: number;
    },
    yardCapacityMeters: number | null,
): YardConfigurationRecord {
    return {
        id: header.id,
        code: header.code,
        name: header.name,
        status: header.status,
        availableLaneCount: header.availableLaneCount,
        yardCapacityMeters,
    };
}

/** Reject oversized unions while counting a Resource present in both inputs only once. */
export function assertLaneLimit(
    resources: ResourceRow[],
    savedLanes: SavedLaneRow[] = [],
) {
    const resourceIds = new Set(resources.map((resource) => resource.id));
    for (const saved of savedLanes) resourceIds.add(saved.BcResourceId);
    if (resourceIds.size > YARD.MAX_LANES) {
        throw badRequest("YardLaneLimitExceeded");
    }
}

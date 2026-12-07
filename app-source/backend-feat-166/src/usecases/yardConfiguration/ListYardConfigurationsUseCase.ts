import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { ListYardConfigurationsQuerySchema } from "../../schemas/YardConfigurationSchema";
import type { YardConfigurationList } from "../../types/YardConfigurationContracts";
import { toRecord } from "./YardConfigurationQueryHelper";

type CountRow = { count: number | string };
type HeaderRow = {
    id: string;
    code: string;
    name: string;
    status: "ACTIVE" | "INACTIVE";
    availableLaneCount: number;
};
type AggregateRow = {
    configurationId: string;
    availableCount: number | string;
    validCount: number | string;
    yardCapacityMeters: number | string | null;
};

export class ListYardConfigurationsUseCase {
    /** Return live Yard summaries. Concurrent writes can affect the count, page, and capacity reads independently. */
    async execute(query: unknown): Promise<YardConfigurationList> {
        const dto = validateAllOrThrow(
            ListYardConfigurationsQuerySchema,
            query,
        );
        const where: string[] = [];
        const replacements: Record<string, unknown> = {
            limit: dto.pageSize,
            offset: (dto.page - 1) * dto.pageSize,
        };
        if (dto.search) {
            where.push("(c.code LIKE :search OR yc.name LIKE :search)");
            replacements.search = `%${dto.search}%`;
        }
        if (dto.status) {
            where.push("yc.status = :status");
            replacements.status = dto.status;
        }
        const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
        const [countRows, headers]: [CountRow[], HeaderRow[]] =
            await Promise.all([
                DB_PRIMARY.sequelize.query<CountRow>(
                    `SELECT COUNT(*) AS count
                     FROM tb_yard_configuration yc
                     INNER JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
                     ${whereSql}`,
                    {
                        type: QueryTypes.SELECT,
                        replacements,
                    },
                ),
                DB_PRIMARY.sequelize.query<HeaderRow>(
                    `SELECT yc.id, c.code, yc.name, yc.status, c.availableLaneCount
                     FROM tb_yard_configuration yc
                     INNER JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
                     ${whereSql}
                     ORDER BY c.code ASC, yc.id ASC
                     LIMIT :limit OFFSET :offset`,
                    {
                        type: QueryTypes.SELECT,
                        replacements,
                    },
                ),
            ]);
        const count = Number(countRows[0]?.count ?? 0);
        if (headers.length === 0) {
            return {
                count,
                records: [],
                page: dto.page,
                pageSize: dto.pageSize,
                pageNum: Math.ceil(count / dto.pageSize),
            };
        }

        // Scope capacity work to this page. A Lane contributes only when its saved
        // capacity belongs to the current Resource availability cycle.
        const ids = headers.map((header) => header.id);
        const aggregates: AggregateRow[] =
            await DB_PRIMARY.sequelize.query<AggregateRow>(
                `SELECT yc.id AS configurationId,
                        COUNT(r.id) AS availableCount,
                        COUNT(l.id) AS validCount,
                        SUM(l.capacityMeters) AS yardCapacityMeters
                 FROM tb_yard_configuration yc
                 LEFT JOIN tb_bc_resources r
                        ON r.YardCandidateId = yc.YardCandidateId AND r.isActiveFromBc = 1
                 LEFT JOIN tb_yard_lane_configuration l
                        ON l.YardConfigurationId = yc.id AND l.BcResourceId = r.id
                       AND l.capacityMeters IS NOT NULL
                       AND l.resourceAvailabilityVersion = r.availabilityVersion
                 WHERE yc.id IN (:ids)
                 GROUP BY yc.id`,
                {
                    type: QueryTypes.SELECT,
                    replacements: { ids },
                },
            );
        const aggregateById = new Map<string, AggregateRow>(
            aggregates.map((row: AggregateRow) => [row.configurationId, row]),
        );
        const records = headers.map((header) => {
            const aggregate = aggregateById.get(header.id);
            const availableCount = Number(aggregate?.availableCount ?? 0);
            const validCount = Number(aggregate?.validCount ?? 0);
            const capacity =
                aggregate?.yardCapacityMeters == null
                    ? 0
                    : Number(aggregate.yardCapacityMeters);
            return toRecord(
                header,
                availableCount === 0
                    ? 0
                    : validCount === availableCount
                      ? capacity
                      : null,
            );
        });
        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        };
    }
}
export const listYardConfigurationsUseCase =
    new ListYardConfigurationsUseCase();

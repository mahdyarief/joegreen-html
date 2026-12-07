import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { YardCandidatesQuerySchema } from "../../schemas/YardConfigurationSchema";
import type { YardCandidateOption } from "../../types/YardConfigurationContracts";

export class ListYardCandidatesDropdownUseCase {
    /** Offer available candidates that have no saved configuration in any status. */
    async execute(query: unknown): Promise<YardCandidateOption[]> {
        const dto = validateAllOrThrow(YardCandidatesQuerySchema, query);
        const search = dto.search ? `%${dto.search}%` : null;

        return DB_PRIMARY.sequelize.query<YardCandidateOption>(
            `SELECT c.id, c.code, c.suggestedName
             FROM tb_yard_candidate c
             WHERE c.availableLaneCount > 0
               AND NOT EXISTS (
                   SELECT 1
                   FROM tb_yard_configuration yc
                   WHERE yc.YardCandidateId = c.id
               )
               AND (:search IS NULL OR c.code LIKE :search OR c.suggestedName LIKE :search)
             ORDER BY c.code ASC, c.id ASC
             LIMIT :limit`,
            {
                type: QueryTypes.SELECT,
                replacements: { search, limit: dto.pageSize },
            },
        );
    }
}
export const listYardCandidatesDropdownUseCase =
    new ListYardCandidatesDropdownUseCase();

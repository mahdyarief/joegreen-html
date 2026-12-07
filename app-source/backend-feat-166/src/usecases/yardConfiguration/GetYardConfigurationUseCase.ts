import { entityNotFound } from "../../helpers/ErrorHelper";
import { QueryTypes } from "sequelize";
import { YARD } from "../../constants/YardConstants";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { YardConfigurationParamsSchema } from "../../schemas/YardConfigurationSchema";
import type { YardConfigurationDetail } from "../../types/YardConfigurationContracts";
import {
    assertLaneLimit,
    buildDetail,
    getAvailableResources,
    getSavedLanes,
} from "./YardConfigurationQueryHelper";

export class GetYardConfigurationUseCase {
    /** Load live data for Detail and Edit. Save revalidates both versions and membership. */
    async execute(params: unknown): Promise<YardConfigurationDetail> {
        const { id } = validateAllOrThrow(
            YardConfigurationParamsSchema,
            params,
        );
        const rows = await DB_PRIMARY.sequelize.query<{
            id: string;
            YardCandidateId: string;
            code: string;
            name: string;
            status: "ACTIVE" | "INACTIVE";
            version: number;
            membershipVersion: number;
            availableLaneCount: number;
        }>(
            `SELECT yc.id, yc.YardCandidateId, c.code, yc.name, yc.status,
                    yc.version, c.membershipVersion, c.availableLaneCount
             FROM tb_yard_configuration yc
             INNER JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
             WHERE yc.id = :id
             LIMIT 1`,
            {
                type: QueryTypes.SELECT,
                replacements: { id },
            },
        );
        const header = rows[0];
        if (!header) throw entityNotFound("YardConfiguration");
        // These reads may see different committed states if a sync or Save finishes between queries.
        const [resources, savedLanes] = await Promise.all([
            getAvailableResources(
                header.YardCandidateId,
                undefined,
                YARD.MAX_LANES + 1,
            ),
            getSavedLanes(id),
        ]);
        assertLaneLimit(resources, savedLanes);
        return buildDetail(header, resources, savedLanes);
    }
}
export const getYardConfigurationUseCase = new GetYardConfigurationUseCase();

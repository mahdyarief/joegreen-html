import {
    badRequest,
    conflictErrorWithParams,
    entityNotFound,
} from "../../helpers/ErrorHelper";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import type { Transaction } from "sequelize";
import { YARD } from "../../constants/YardConstants";
import { CreateYardConfigurationSchema } from "../../schemas/YardConfigurationSchema";
import { v7 as uuidv7 } from "uuid";
import {
    getAvailableResources,
    getCandidate,
    resourceLabel,
} from "./YardConfigurationQueryHelper";

export class CreateYardConfigurationUseCase {
    /** Create a Yard from the full available Lane set and save its initial capacities atomically. */
    async execute(params: {
        data: unknown;
        accountId: string;
    }): Promise<{ id: string }> {
        const dto = validateAllOrThrow(
            CreateYardConfigurationSchema,
            params.data,
        );
        const configurationId = uuidv7();
        const capacityByResource = new Map(
            dto.lanes.map((lane) => [lane.BcResourceId, lane.capacityMeters]),
        );
        return DB_PRIMARY.sequelize.transaction(
            async (transaction: Transaction) => {
                // Lock the candidate before checking duplicates and reading the live membership.
                const candidate = await getCandidate(
                    dto.YardCandidateId,
                    transaction,
                    true,
                );
                if (!candidate) throw entityNotFound("YardCandidate");
                if (candidate.availableLaneCount <= 0)
                    throw badRequest("YardCandidateUnavailable");

                // The unique YardCandidateId constraint is the database backstop for concurrent inserts.
                const existing = await DB_PRIMARY.YardConfiguration.findOne({
                    where: { YardCandidateId: dto.YardCandidateId },
                    attributes: ["id"],
                    transaction,
                });
                if (existing) {
                    throw conflictErrorWithParams(
                        "YardConfigurationAlreadyExists",
                        { code: candidate.code },
                    );
                }
                if (candidate.membershipVersion !== dto.membershipVersion) {
                    throw conflictErrorWithParams("YardLaneMembershipChanged", {
                        code: candidate.code,
                    });
                }

                const resources = await getAvailableResources(
                    dto.YardCandidateId,
                    transaction,
                    YARD.MAX_LANES + 1,
                );
                if (resources.length === 0)
                    throw badRequest("YardCandidateUnavailable");
                if (resources.length > YARD.MAX_LANES)
                    throw badRequest("YardLaneLimitExceeded");
                // Equal counts and a complete ID match rule out both missing and foreign Lanes.
                if (
                    dto.lanes.length !== resources.length ||
                    resources.some(
                        (resource) => !capacityByResource.has(resource.id),
                    )
                ) {
                    throw badRequest("YardLaneMembershipInvalid");
                }

                await DB_PRIMARY.YardConfiguration.create(
                    {
                        id: configurationId,
                        YardCandidateId: dto.YardCandidateId,
                        name: dto.name,
                        status: dto.status,
                        version: 1,
                        CreatedByAccountId: params.accountId,
                    },
                    { transaction },
                );
                // Capture each capacity against the Resource availability version read for this Save.
                await DB_PRIMARY.YardLaneConfiguration.bulkCreate(
                    resources.map((resource) => ({
                        id: uuidv7(),
                        YardConfigurationId: configurationId,
                        BcResourceId: resource.id,
                        capacityMeters: capacityByResource.get(resource.id)!,
                        resourceAvailabilityVersion:
                            resource.availabilityVersion,
                        resourceNameSnapshot: resourceLabel(resource),
                    })),
                    { transaction },
                );
                return { id: configurationId };
            },
        );
    }
}
export const createYardConfigurationUseCase =
    new CreateYardConfigurationUseCase();

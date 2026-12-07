import {
    badRequest,
    conflictErrorWithParams,
    entityNotFound,
} from "../../helpers/ErrorHelper";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { YardConfigurationParamsSchema } from "../../schemas/YardConfigurationSchema";
import type { YardCandidateLanes } from "../../types/YardConfigurationContracts";
import {
    getAvailableResources,
    getCandidateLaneDropdown,
} from "../yardConfiguration/YardConfigurationQueryHelper";

export class ListYardCandidateLanesDropdownUseCase {
    /** Return the complete available Lane group for an unconfigured candidate or reject overflow. */
    async execute(params: {
        routeParams: unknown;
    }): Promise<YardCandidateLanes> {
        const { id } = validateAllOrThrow(
            YardConfigurationParamsSchema,
            params.routeParams,
        );
        const candidate = await getCandidateLaneDropdown(id);
        if (!candidate) throw entityNotFound("YardCandidate");
        if (candidate.existingConfigurationId) {
            throw conflictErrorWithParams("YardConfigurationAlreadyExists", {
                code: candidate.code,
            });
        }
        if (candidate.availableLaneCount <= 0) {
            throw badRequest("YardCandidateUnavailable");
        }

        const resources = await getAvailableResources(id, undefined, 1001);
        if (resources.length > 1000) {
            throw badRequest("YardLaneLimitExceeded");
        }

        return {
            YardCandidateId: candidate.id,
            code: candidate.code,
            suggestedName: candidate.suggestedName,
            membershipVersion: candidate.membershipVersion,
            lanes: resources.map((resource) => ({
                BcResourceId: resource.id,
                no: resource.no,
                name: resource.name?.trim() || resource.no,
            })),
        } satisfies YardCandidateLanes;
    }
}
export const listYardCandidateLanesDropdownUseCase =
    new ListYardCandidateLanesDropdownUseCase();

import {
    badRequest,
    conflictErrorWithParams,
    entityNotFound,
} from "../../helpers/ErrorHelper";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { QueryTypes, type Transaction } from "sequelize";
import { YARD } from "../../constants/YardConstants";
import {
    UpdateYardConfigurationSchema,
    YardConfigurationParamsSchema,
} from "../../schemas/YardConfigurationSchema";
import { v7 as uuidv7 } from "uuid";
import {
    assertLaneLimit,
    getAvailableResources,
    getCandidate,
    getSavedLanes,
    resourceLabel,
} from "./YardConfigurationQueryHelper";

export class UpdateYardConfigurationUseCase {
    /** Save Yard edits against the submitted configuration and membership versions. */
    async execute(params: {
        routeParams: unknown;
        data: unknown;
        accountId: string;
    }): Promise<void> {
        const { id } = validateAllOrThrow(
            YardConfigurationParamsSchema,
            params.routeParams,
        );
        const dto = validateAllOrThrow(
            UpdateYardConfigurationSchema,
            params.data,
        );
        const payloadByResource = new Map(
            dto.lanes.map((lane) => [lane.BcResourceId, lane.capacityMeters]),
        );
        // Only the immutable candidate ID is read here. The configuration version
        // is checked after locking the header inside the transaction.
        const headerRows = await DB_PRIMARY.sequelize.query<{
            YardCandidateId: string;
        }>(
            `SELECT YardCandidateId
             FROM tb_yard_configuration
             WHERE id = :id
             LIMIT 1`,
            {
                type: QueryTypes.SELECT,
                replacements: { id },
            },
        );
        const header = headerRows[0];
        if (!header) throw entityNotFound("YardConfiguration");
        await DB_PRIMARY.sequelize.transaction(
            async (transaction: Transaction) => {
                // Lock the candidate first to keep a consistent order across Yard writers.
                const candidate = await getCandidate(
                    header.YardCandidateId,
                    transaction,
                    true,
                );
                if (!candidate) throw entityNotFound("YardCandidate");
                const lockedHeader =
                    await DB_PRIMARY.YardConfiguration.findByPk(id, {
                        attributes: ["id", "YardCandidateId", "version"],
                        transaction,
                        lock: transaction.LOCK.UPDATE,
                    });
                if (!lockedHeader) throw entityNotFound("YardConfiguration");
                if (lockedHeader.version !== dto.version) {
                    throw conflictErrorWithParams("YardConfigurationChanged", {
                        code: candidate.code,
                    });
                }
                if (candidate.membershipVersion !== dto.membershipVersion) {
                    throw conflictErrorWithParams("YardLaneMembershipChanged", {
                        code: candidate.code,
                    });
                }

                // Read current membership and retained history only after checking for a stale form.
                const [resources, savedLanes] = await Promise.all([
                    getAvailableResources(
                        candidate.id,
                        transaction,
                        YARD.MAX_LANES + 1,
                    ),
                    getSavedLanes(id, transaction),
                ]);
                assertLaneLimit(resources, savedLanes);
                if (resources.length === 0 && dto.status === YARD.STATUS.ACTIVE)
                    throw badRequest("YardActiveRequiresAvailableLanes");

                if (
                    dto.lanes.length !== resources.length ||
                    resources.some(
                        (resource) => !payloadByResource.has(resource.id),
                    )
                ) {
                    throw badRequest("YardLaneMembershipInvalid");
                }
                const resourceById = new Map(
                    resources.map((resource) => [resource.id, resource]),
                );
                const savedByResource = new Map(
                    savedLanes.map((lane) => [lane.BcResourceId, lane]),
                );
                // Keep saved IDs for returning Lanes and preserve the last known label and
                // version for Missing Lanes. Clear Missing capacity so it cannot be reused.
                const rows = savedLanes.map((saved) => {
                    const resource = resourceById.get(saved.BcResourceId);
                    return {
                        id: saved.id,
                        YardConfigurationId: id,
                        BcResourceId: saved.BcResourceId,
                        capacityMeters: resource
                            ? payloadByResource.get(resource.id)!
                            : null,
                        resourceAvailabilityVersion:
                            resource?.availabilityVersion ??
                            saved.resourceAvailabilityVersion,
                        resourceNameSnapshot: resource
                            ? resourceLabel(resource)
                            : saved.resourceNameSnapshot,
                    };
                });
                for (const resource of resources) {
                    if (!savedByResource.has(resource.id)) {
                        rows.push({
                            id: uuidv7(),
                            YardConfigurationId: id,
                            BcResourceId: resource.id,
                            capacityMeters: payloadByResource.get(resource.id)!,
                            resourceAvailabilityVersion:
                                resource.availabilityVersion,
                            resourceNameSnapshot: resourceLabel(resource),
                        });
                    }
                }
                if (rows.length > 0) {
                    await DB_PRIMARY.YardLaneConfiguration.bulkCreate(rows, {
                        transaction,
                        updateOnDuplicate: [
                            "capacityMeters",
                            "resourceAvailabilityVersion",
                            "resourceNameSnapshot",
                            "updatedAt",
                        ],
                    });
                }
                await lockedHeader.update(
                    {
                        name: dto.name,
                        status: dto.status,
                        version: dto.version + 1,
                    },
                    { transaction },
                );
            },
        );
    }
}
export const updateYardConfigurationUseCase =
    new UpdateYardConfigurationUseCase();

import type { BcResourceSyncStatus } from "../../../types/BcResourceSyncContracts";
import { QUEUE_NAMES } from "../../../config/BullMQConfig";
import { getBcIntegrationConfig } from "../../../config/BcIntegrationConfig";
import QueueManager from "../../../queues/QueueManager";
import { QueryTypes } from "sequelize";

type ResourceSyncStateRow = {
    LastPublishedRunId: number | string | null;
};

type ResourceQueueStatusJob = {
    data?: { triggerType?: string };
    attemptsMade?: number;
};

const RESOURCE_JOB_STATUSES = ["waiting", "active", "delayed"] as const;

export class GetBcResourceSyncStatusUseCase {
    /** Read bounded queue activity and the publication marker through the unique target key. */
    async execute(): Promise<BcResourceSyncStatus> {
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_RESOURCE_PULL_SYNC);
        const bcConfig = getBcIntegrationConfig();
        const target = {
            tenantId: bcConfig.tenantId,
            environment: bcConfig.environment,
            companyId: bcConfig.productionCompanyId,
        };
        // Failed attempts do not replace the control row's successful publication marker.
        const [[waiting, active, delayed], [state]] = await Promise.all([
            Promise.all(
                RESOURCE_JOB_STATUSES.map((status) =>
                    queue.getJobs([status], 0, 100, false) as Promise<ResourceQueueStatusJob[]>,
                ),
            ),
            DB_PRIMARY.sequelize.query<ResourceSyncStateRow>(
                `SELECT LastPublishedRunId
                 FROM tb_bc_resource_sync_state
                 WHERE tenantId = :tenantId
                   AND environment = :environment
                   AND companyId = :companyId
                 LIMIT 1`,
                {
                    replacements: target,
                    type: QueryTypes.SELECT,
                },
            ),
        ]);
        // Ignore future scheduled occurrences, but keep their automatic retry backoff busy.
        // The response still counts all delayed jobs returned by the queue lookup.
        const operationalDelayed = delayed.filter(
            (job: ResourceQueueStatusJob) =>
                job.data?.triggerType !== "SCHEDULED" || (job.attemptsMade ?? 0) > 0,
        );
        return {
            queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
            isQueuedOrRunning:
                waiting.length > 0 ||
                active.length > 0 ||
                operationalDelayed.length > 0,
            counts: {
                waiting: waiting.length,
                active: active.length,
                delayed: delayed.length,
            },
            lastSuccess:
                state?.LastPublishedRunId != null
                    ? { runId: String(state.LastPublishedRunId) }
                    : null,
        };
    }
}
export const getBcResourceSyncStatusUseCase =
    new GetBcResourceSyncStatusUseCase();

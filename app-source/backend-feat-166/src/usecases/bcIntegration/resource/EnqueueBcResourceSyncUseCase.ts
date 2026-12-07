import type { BcResourceSyncEnqueueResult } from "../../../types/BcResourceSyncContracts";
import { QUEUE_NAMES } from "../../../config/BullMQConfig";
import { BC_INTEGRATION_RUN } from "../../../constants/AppConstants";
import { getBcIntegrationConfig } from "../../../config/BcIntegrationConfig";
import QueueManager from "../../../queues/QueueManager";
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
    buildBcPullSyncDeduplicationOptions,
} from "../../../queues/QueueDeduplication";
import {
    bcIntegrationRunWriterUseCase,
    shouldReuseActiveRunOrCancelStale,
} from "../run";
import { Op } from "sequelize";
import { logError } from "../../../telemetry/logger";
import { serviceUnavailable } from "../../../helpers/ErrorHelper";

const STALE_RUN_ERROR_MESSAGE =
    "Resource sync run was pending but BullMQ job is no longer active.";

const DEDUPLICATED_RUN_ERROR_CODE = "BC_RESOURCE_SYNC_DEDUPLICATED";
const DEDUPLICATED_RUN_ERROR_MESSAGE =
    "Resource sync request reused an existing queue operation.";

type CanonicalResourceRun = {
    runId: string;
    jobId: string;
    triggerType: "MANUAL" | "RETRY";
};

type ResourceQueueJob = {
    id?: string | number;
    data?: { runId?: string | number; triggerType?: string };
};

/** Resolve the persisted job after a deduplication race and cancel the surplus Log Center run. */
async function reconcileCanonicalResourceRun(
    job: { id?: string | number } | null | undefined,
    createdRunId: number | string,
): Promise<CanonicalResourceRun | null> {
    if (!job?.id) throw serviceUnavailable();
    // A run-specific submitted ID makes ownership unambiguous without another Redis read.
    if (String(job.id) === `bc-resource-run-${createdRunId}`) return null;

    // A different returned ID proves this run was deduplicated and will not execute.
    await bcIntegrationRunWriterUseCase.markCancelled({
        runId: createdRunId,
        totalCount: 0,
        successCount: 0,
        failedCount: 0,
        skippedCount: 1,
        lastErrorCode: DEDUPLICATED_RUN_ERROR_CODE,
        lastErrorMessage: DEDUPLICATED_RUN_ERROR_MESSAGE,
    });

    // BullMQ returns a Job object for the submitted payload even when the
    // deduplication script points it at an existing persisted job. Re-read the
    // canonical job once so the Log Center run cannot point at another run's job.
    let canonicalJob: ResourceQueueJob | null;
    try {
        canonicalJob = await QueueManager.getQueue(
            QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
        ).getJob(String(job.id)) as ResourceQueueJob | null;
    } catch (error) {
        // Acceptance must identify a real canonical run; never attach this surplus run.
        logError("BC.ResourceSync", "reconcileCanonicalResourceRun", error);
        throw serviceUnavailable();
    }
    if (!canonicalJob) throw serviceUnavailable();
    const canonicalRunId = canonicalJob?.data?.runId;
    if (!canonicalRunId || String(canonicalRunId) === String(createdRunId)) {
        throw serviceUnavailable();
    }

    const canonicalRun = await DB_PRIMARY.BcIntegrationRun.findByPk(
        Number(canonicalRunId),
        { attributes: ["id", "queueJobId", "triggerType"] },
    );
    if (!canonicalRun) throw serviceUnavailable();

    return {
        runId: String(canonicalRun.id),
        jobId: String(canonicalJob.id),
        triggerType:
            canonicalRun.triggerType === BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY
                ? "RETRY"
                : "MANUAL",
    };
}

export class EnqueueBcResourceSyncUseCase {
    /** Enqueue a manual Resource sync or Log Center retry, reusing an active operation when possible. */
    async execute(params: {
        triggeredByAccountId: string;
        triggerType?: "MANUAL" | "RETRY";
        retryOfRunId?: string;
    }): Promise<BcResourceSyncEnqueueResult> {
        const bcConfig = getBcIntegrationConfig();
        const triggerType = params.triggerType || "MANUAL";
        // Bind the job and its Log Center context to the configured Production company.
        const target = {
            tenantId: bcConfig.tenantId,
            environment: bcConfig.environment,
            companyId: bcConfig.productionCompanyId,
        };
        const deduplication = buildBcPullSyncDeduplicationOptions(
            BC_PULL_SYNC_DOMAIN.RESOURCE,
        );
        // Step 1: Reuse a live manual or retry run before creating another Log Center entry.
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.RESOURCE,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            // Search only manual and retry runs so a future scheduled occurrence
            // cannot be reused as the result of an explicit sync request.
            extraWhere: {
                triggerType: {
                    [Op.in]: [
                        BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
                        BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY,
                    ],
                },
            },
        });
        if (
            activeRun &&
            (await shouldReuseActiveRunOrCancelStale({
                run: activeRun,
                queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
                staleErrorMessage: STALE_RUN_ERROR_MESSAGE,
            }))
        ) {
            // The shared grace period protects an enqueue still in flight; it does not prove acceptance.
            // Leave that run untouched and let the caller retry after its job metadata is attached.
            if (!activeRun.queueJobId) throw serviceUnavailable();
            return {
                runId: String(activeRun.id),
                queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
                jobId: activeRun.queueJobId,
                triggerType:
                    activeRun.triggerType ===
                    BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY
                        ? "RETRY"
                        : "MANUAL",
                deduplicationId: deduplication.deduplication.id,
                reusedActiveRun: true,
            };
        }

        // Step 2: Create the run before enqueueing so the worker can correlate the job and its result.
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.RESOURCE,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType:
                triggerType === "RETRY"
                    ? BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY
                    : BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
            context: {
                resourceSync: { target, retryOfRunId: params.retryOfRunId },
            },
        });
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
                domain: BC_INTEGRATION_RUN.DOMAIN.RESOURCE,
            },
            () =>
                QueueManager.addJobToQueue(
                    QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
                    {
                        runId: String(run.id),
                        syncDomain: "RESOURCE",
                        triggerType,
                        triggeredByAccountId: params.triggeredByAccountId,
                        target,
                        retryOfRunId: params.retryOfRunId,
                    },
                    { ...deduplication, jobId: `bc-resource-run-${run.id}` },
                ),
        );
        const jobId = job?.id ? String(job.id) : null;

        // Step 3: Resolve any queue deduplication race before linking the job to the new run.
        const canonicalRun = await reconcileCanonicalResourceRun(job, run.id);
        if (canonicalRun) {
            return {
                runId: canonicalRun.runId,
                queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
                jobId: canonicalRun.jobId,
                triggerType: canonicalRun.triggerType,
                deduplicationId: deduplication.deduplication.id,
                reusedActiveRun: true,
            };
        }

        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
            queueJobId: jobId,
        });
        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_RESOURCE_PULL_SYNC,
            jobId,
            triggerType,
            deduplicationId: deduplication.deduplication.id,
            reusedActiveRun: false,
        };
    }
}
export const enqueueBcResourceSyncUseCase = new EnqueueBcResourceSyncUseCase();

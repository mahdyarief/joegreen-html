import { BcIntegrationRunModel } from '../../../models/BcIntegrationRunModel'
import QueueManager from '../../../queues/QueueManager'

import { bcIntegrationRunWriterUseCase } from './BcIntegrationRunWriterUseCase'

type QueueName = Parameters<typeof QueueManager.getQueue>[0]

const ACTIVE_BULLMQ_JOB_STATES = new Set(['waiting', 'active', 'delayed'])
const STALE_ACTIVE_RUN_GRACE_MS = 5 * 60 * 1000
const STALE_ACTIVE_RUN_ERROR_CODE = 'STALE_QUEUE_RUN'
const DEFAULT_STALE_ACTIVE_RUN_ERROR_MESSAGE =
    'Integration run was pending or processing but the BullMQ job is no longer active.'

type ActiveRunGuardParams = {
    /** Active Log Center run returned by BcIntegrationRunWriterUseCase.findActiveRun. */
    run: BcIntegrationRunModel
    /** BullMQ queue that should contain the job referenced by run.queueJobId. */
    queueName: QueueName
    /** Optional domain-specific message stored when an orphaned active run is cancelled. */
    staleErrorMessage?: string
}

/**
 * Keeps a short protection window before declaring an active run stale.
 *
 * This avoids cancelling a run during the small timing gap where BullMQ has
 * already completed or removed the job, but the worker has not finished writing
 * the terminal Log Center status yet.
 *
 * @param run - Active Log Center run being checked.
 * @returns True when the run was updated recently enough to keep deduping.
 */
function isWithinGracePeriod(run: BcIntegrationRunModel): boolean {
    const updatedAt = run.updatedAt ? new Date(run.updatedAt).getTime() : 0
    return updatedAt > 0 && Date.now() - updatedAt < STALE_ACTIVE_RUN_GRACE_MS
}

/**
 * Decide whether an active Log Center run should still block a manual enqueue.
 *
 * The run is reusable only when its BullMQ job is still live (`waiting`,
 * `active`, or `delayed`) or the run is still inside the grace period. If the
 * run is stale/orphaned, it is marked CANCELLED so the caller can create a fresh
 * run and enqueue a new job in the same request.
 *
 * @param params.run - Active Log Center run to validate.
 * @param params.queueName - Queue expected to contain params.run.queueJobId.
 * @param params.staleErrorMessage - Optional domain-specific stale-run message.
 * @returns True when caller should reuse the active run; false when caller may enqueue a fresh job.
 */
export async function shouldReuseActiveRunOrCancelStale(
    params: ActiveRunGuardParams
): Promise<boolean> {
    const { run, queueName } = params

    if (!run.queueJobId) {
        if (isWithinGracePeriod(run)) return true
        await cancelStaleActiveRun(params)
        return false
    }

    const queue = QueueManager.getQueue(queueName)
    const job = await queue.getJob(String(run.queueJobId))

    if (!job) {
        if (isWithinGracePeriod(run)) return true
        await cancelStaleActiveRun(params)
        return false
    }

    const state = await job.getState()
    if (ACTIVE_BULLMQ_JOB_STATES.has(state)) return true

    if (isWithinGracePeriod(run)) return true

    await cancelStaleActiveRun(params)
    return false
}

/**
 * Mark an orphaned active run as CANCELLED with a stable error code.
 *
 * This makes stale manual sync blockers visible in Log Center while keeping the
 * enqueue endpoint self-healing for the next retry.
 *
 * @param params - Active run and optional stale-run message.
 */
async function cancelStaleActiveRun(params: ActiveRunGuardParams): Promise<void> {
    await bcIntegrationRunWriterUseCase.markCancelled({
        runId: params.run.id,
        lastErrorCode: STALE_ACTIVE_RUN_ERROR_CODE,
        lastErrorMessage:
            params.staleErrorMessage || DEFAULT_STALE_ACTIVE_RUN_ERROR_MESSAGE,
    })
}

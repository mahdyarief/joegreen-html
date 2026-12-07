import { Op, Transaction, WhereOptions } from 'sequelize'

import { BcIntegrationRunModel } from '../../../models/BcIntegrationRunModel'
import {
    BC_INTEGRATION_RUN,
    BcIntegrationRunActionType,
    BcIntegrationRunDirectionType,
    BcIntegrationRunDomainType,
    BcIntegrationRunStatusType,
    BcIntegrationRunTriggerType,
} from '../../../constants/AppConstants'
import { BcIntegrationError } from '../../../helpers/bc/BcIntegrationError'
import { sendBcQueueEnqueueFailedAlert } from '../../../helpers/LarkAlertHelper'
import { fireAndForget } from '../../../helpers/SafeExecute'
import { logError } from '../../../telemetry/logger'

const MAX_ERROR_CODE_LENGTH = 100
const MAX_ERROR_MESSAGE_LENGTH = 2000

export type BcIntegrationRunContext = Record<string, unknown>

type WriteOptions = {
    transaction?: Transaction
}

type MarkEnqueueFailedOptions = WriteOptions & {
    queueName: string
    domain: BcIntegrationRunDomainType
}

export type BcIntegrationEnqueueContext = WriteOptions & {
    runId: number | string
    queueName: string
    domain: BcIntegrationRunDomainType
}

export type BcIntegrationRunCounterInput = {
    totalCount?: number | null
    successCount?: number | null
    failedCount?: number | null
    skippedCount?: number | null
}

export type BcIntegrationRunCounters = {
    totalCount: number
    successCount: number
    failedCount: number
    skippedCount: number
}

export type BcIntegrationRunErrorSummary = {
    lastErrorCode: string
    lastErrorMessage: string
}

export type CreateBcIntegrationRunParams = {
    direction: BcIntegrationRunDirectionType
    domain: BcIntegrationRunDomainType
    action: BcIntegrationRunActionType
    triggerType: BcIntegrationRunTriggerType
    status?: BcIntegrationRunStatusType
    sourceType?: string | null
    sourceId?: string | null
    referenceType?: string | null
    referenceId?: string | null
    queueName?: string | null
    queueJobId?: string | null
    context?: BcIntegrationRunContext | null
    createdBy?: string | null
    retryCount?: number | null
}

export type FindActiveBcIntegrationRunParams = {
    direction: BcIntegrationRunDirectionType
    domain: BcIntegrationRunDomainType
    action: BcIntegrationRunActionType
    triggerType?: BcIntegrationRunTriggerType
    sourceType?: string | null
    sourceId?: string | null
    referenceType?: string | null
    referenceId?: string | null
    context?: BcIntegrationRunContext | null
    extraWhere?: WhereOptions
}

export type AttachQueueMetadataParams = {
    runId: number | string
    queueName: string
    queueJobId?: string | number | null
}

export type MarkRunFinalParams = BcIntegrationRunCounterInput & {
    runId: number | string
    status: Extract<
        BcIntegrationRunStatusType,
        'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILED' | 'RETRY_SCHEDULED' | 'CANCELLED'
    >
    retryable?: boolean
    lastErrorCode?: string | null
    lastErrorMessage?: string | null
}

function toRunId(runId: number | string): number {
    return Number(runId)
}

function truncate(value: string, maxLength: number): string {
    return value.length > maxLength ? value.slice(0, maxLength) : value
}

function toNonNegativeInteger(value: number | null | undefined): number {
    const numericValue = Number(value)
    if (!Number.isFinite(numericValue)) return 0
    return Math.max(0, Math.trunc(numericValue))
}

export function toBcIntegrationRunCounters(
    counters: BcIntegrationRunCounterInput = {}
): BcIntegrationRunCounters {
    return {
        totalCount: toNonNegativeInteger(counters.totalCount),
        successCount: toNonNegativeInteger(counters.successCount),
        failedCount: toNonNegativeInteger(counters.failedCount),
        skippedCount: toNonNegativeInteger(counters.skippedCount),
    }
}

/**
 * Convert unknown enqueue/BC errors into bounded fields safe for DB storage.
 */
export function sanitizeBcIntegrationRunError(
    error: unknown,
    fallbackCode = 'BC_INTEGRATION_ERROR'
): BcIntegrationRunErrorSummary {
    if (error instanceof BcIntegrationError) {
        return {
            lastErrorCode: truncate(error.code || fallbackCode, MAX_ERROR_CODE_LENGTH),
            lastErrorMessage: truncate(error.message || 'Business Central integration failed', MAX_ERROR_MESSAGE_LENGTH),
        }
    }

    if (error instanceof Error) {
        return {
            lastErrorCode: truncate(error.name || fallbackCode, MAX_ERROR_CODE_LENGTH),
            lastErrorMessage: truncate(error.message || 'Business Central integration failed', MAX_ERROR_MESSAGE_LENGTH),
        }
    }

    if (
        typeof error === 'object' &&
        error !== null &&
        'isApiError' in error &&
        'message' in error
    ) {
        return {
            lastErrorCode: fallbackCode,
            lastErrorMessage: truncate(String((error as TApiError).message), MAX_ERROR_MESSAGE_LENGTH),
        }
    }

    return {
        lastErrorCode: fallbackCode,
        lastErrorMessage: 'Business Central integration failed',
    }
}

export class BcIntegrationRunWriterUseCase {
    /** Execute one enqueue operation and centrally persist any failure before rethrowing it. */
    async executeEnqueue<T>(
        context: BcIntegrationEnqueueContext,
        enqueue: () => Promise<T>
    ): Promise<T> {
        try {
            return await enqueue()
        } catch (error) {
            const { runId, ...options } = context
            try {
                // Persist and notify through one path shared by every BC enqueue use case.
                await this.markEnqueueFailed(runId, error, options)
            } catch (persistenceError) {
                // Audit persistence must never replace the enqueue failure seen by the caller.
                logError('BC.IntegrationRun', 'markEnqueueFailed', persistenceError)
            }
            throw error
        }
    }

    /**
     * Create a run-level Log Center header before enqueueing worker jobs.
     */
    async createRun(
        params: CreateBcIntegrationRunParams,
        options: WriteOptions = {}
    ): Promise<BcIntegrationRunModel> {
        const { BcIntegrationRun } = DB_PRIMARY

        return BcIntegrationRun.create(
            {
                direction: params.direction,
                domain: params.domain,
                action: params.action,
                triggerType: params.triggerType,
                status: params.status || BC_INTEGRATION_RUN.STATUS.PENDING,
                sourceType: params.sourceType || null,
                sourceId: params.sourceId || null,
                referenceType: params.referenceType || null,
                referenceId: params.referenceId || null,
                queueName: params.queueName || null,
                queueJobId: params.queueJobId || null,
                context: params.context || null,
                createdBy: params.createdBy || null,
                retryCount: toNonNegativeInteger(params.retryCount),
            },
            { transaction: options.transaction }
        )
    }

    /**
     * Find an already pending/processing run for deduped manual actions.
     */
    async findActiveRun(
        params: FindActiveBcIntegrationRunParams,
        options: WriteOptions = {}
    ): Promise<BcIntegrationRunModel | null> {
        const { BcIntegrationRun } = DB_PRIMARY

        // Step 1: build only the identity filters supplied by the caller. This
        // keeps CUSTOMER/ITEM/BSO/manual import dedupe rules explicit per use case.
        const where: WhereOptions = {
            direction: params.direction,
            domain: params.domain,
            action: params.action,
            status: {
                [Op.in]: [
                    BC_INTEGRATION_RUN.STATUS.PENDING,
                    BC_INTEGRATION_RUN.STATUS.PROCESSING,
                ],
            },
            ...(params.triggerType ? { triggerType: params.triggerType } : {}),
            ...(params.sourceType !== undefined ? { sourceType: params.sourceType } : {}),
            ...(params.sourceId !== undefined ? { sourceId: params.sourceId } : {}),
            ...(params.referenceType !== undefined ? { referenceType: params.referenceType } : {}),
            ...(params.referenceId !== undefined ? { referenceId: params.referenceId } : {}),
            ...(params.context !== undefined ? { context: params.context } : {}),
            ...(params.extraWhere || {}),
        }

        return BcIntegrationRun.findOne({
            where,
            order: [['createdAt', 'DESC']],
            transaction: options.transaction,
        })
    }

    /**
     * Attach BullMQ queue metadata after enqueue succeeds.
     */
    async attachQueueJobMetadata(
        params: AttachQueueMetadataParams,
        options: WriteOptions = {}
    ): Promise<void> {
        const { BcIntegrationRun } = DB_PRIMARY

        await BcIntegrationRun.update(
            {
                queueName: params.queueName,
                queueJobId: params.queueJobId ? String(params.queueJobId) : null,
            },
            {
                where: { id: toRunId(params.runId) },
                transaction: options.transaction,
            }
        )
    }

    /** Mark a run as processing when the worker starts consuming it. */
    async markProcessing(
        runId: number | string,
        options: WriteOptions = {}
    ): Promise<void> {
        const { BcIntegrationRun } = DB_PRIMARY

        await BcIntegrationRun.update(
            {
                status: BC_INTEGRATION_RUN.STATUS.PROCESSING,
                startedAt: new Date(),
            },
            {
                where: { id: toRunId(runId) },
                transaction: options.transaction,
            }
        )
    }

    /**
     * Finalize a run with normalized counters and optional sanitized error data.
     */
    async markFinal(
        params: MarkRunFinalParams,
        options: WriteOptions = {}
    ): Promise<void> {
        const { BcIntegrationRun } = DB_PRIMARY
        // Step 1: normalize counters once so all status-specific wrappers share
        // the same non-negative values.
        const counters = toBcIntegrationRunCounters(params)

        await BcIntegrationRun.update(
            {
                status: params.status,
                finishedAt: new Date(),
                totalCount: counters.totalCount,
                successCount: counters.successCount,
                failedCount: counters.failedCount,
                skippedCount: counters.skippedCount,
                retryable: params.retryable ?? false,
                lastErrorCode: params.lastErrorCode || null,
                lastErrorMessage: params.lastErrorMessage || null,
            },
            {
                // Evaluate the current DB status atomically; a stale caller cannot downgrade Resource SUCCESS.
                where: {
                    id: toRunId(params.runId),
                    [Op.or]: [
                        { domain: { [Op.ne]: BC_INTEGRATION_RUN.DOMAIN.RESOURCE } },
                        { status: { [Op.ne]: BC_INTEGRATION_RUN.STATUS.SUCCESS } },
                    ],
                },
                transaction: options.transaction,
            }
        )
    }

    /** Convenience wrapper for successful runs. */
    async markSuccess(
        params: Omit<MarkRunFinalParams, 'status' | 'retryable' | 'lastErrorCode' | 'lastErrorMessage'>,
        options: WriteOptions = {}
    ): Promise<void> {
        await this.markFinal(
            {
                ...params,
                status: BC_INTEGRATION_RUN.STATUS.SUCCESS,
                retryable: false,
            },
            options
        )
    }

    /** Convenience wrapper for runs with mixed success/failure counters. */
    async markPartialSuccess(
        params: Omit<MarkRunFinalParams, 'status'>,
        options: WriteOptions = {}
    ): Promise<void> {
        await this.markFinal(
            {
                ...params,
                status: BC_INTEGRATION_RUN.STATUS.PARTIAL_SUCCESS,
                retryable: params.retryable ?? false,
            },
            options
        )
    }

    /** Convenience wrapper for failed runs. */
    async markFailed(
        params: Omit<MarkRunFinalParams, 'status'>,
        options: WriteOptions = {}
    ): Promise<void> {
        await this.markFinal(
            {
                ...params,
                status: BC_INTEGRATION_RUN.STATUS.FAILED,
                retryable: params.retryable ?? true,
            },
            options
        )
    }

    /** Convenience wrapper for failures that should remain retryable. */
    async markRetryScheduled(
        params: Omit<MarkRunFinalParams, 'status' | 'retryable'>,
        options: WriteOptions = {}
    ): Promise<void> {
        await this.markFinal(
            {
                ...params,
                status: BC_INTEGRATION_RUN.STATUS.RETRY_SCHEDULED,
                retryable: true,
            },
            options
        )
    }

    /** Convenience wrapper for skipped/cancelled runs. */
    async markCancelled(
        params: Omit<MarkRunFinalParams, 'status' | 'retryable'>,
        options: WriteOptions = {}
    ): Promise<void> {
        await this.markFinal(
            {
                ...params,
                status: BC_INTEGRATION_RUN.STATUS.CANCELLED,
                retryable: false,
            },
            options
        )
    }

    /**
     * Mark a run failed when backend could not enqueue the worker job.
     */
    async markEnqueueFailed(
        runId: number | string,
        error: unknown,
        options: MarkEnqueueFailedOptions
    ): Promise<void> {
        const summary = sanitizeBcIntegrationRunError(error, 'QUEUE_ENQUEUE_FAILED')

        await this.markFailed(
            {
                runId,
                retryable: true,
                lastErrorCode: 'QUEUE_ENQUEUE_FAILED',
                lastErrorMessage: summary.lastErrorMessage,
            },
            options
        )

        // Dispatch after persistence so the Log Center is available from the alert link.
        const dispatchAlert = () => {
            fireAndForget('BcIntegration:LarkEnqueueAlert', () =>
                sendBcQueueEnqueueFailedAlert({
                    runId: String(runId),
                    queueName: options.queueName,
                    domain: options.domain,
                    errorCode: 'QUEUE_ENQUEUE_FAILED',
                    errorMessage: summary.lastErrorMessage,
                })
            )
        }

        if (options.transaction) {
            // Avoid exposing an alert for a transaction that later rolls back.
            options.transaction.afterCommit(dispatchAlert)
            return
        }

        dispatchAlert()
    }
}

export const bcIntegrationRunWriterUseCase = new BcIntegrationRunWriterUseCase()

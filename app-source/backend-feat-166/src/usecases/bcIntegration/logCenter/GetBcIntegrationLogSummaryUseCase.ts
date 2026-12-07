import { QueryTypes } from 'sequelize'

import { validate } from '../../../helpers/ZodHelper'
import {
    BcIntegrationLogListQueryDto,
    BcIntegrationLogListQuerySchema,
} from '../../../schemas/BcIntegrationSchema'
import { buildBcIntegrationLogWhere } from './BcIntegrationLogCenterHelpers'

type BcIntegrationLogSummaryRow = {
    totalCount: number
    pendingCount: number
    processingCount: number
    successCount: number
    partialSuccessCount: number
    failedCount: number
    retryScheduledCount: number
    cancelledCount: number
    retryableCount: number
}

type BcIntegrationLogStatusRow = {
    status: string
    count: number
}

type BcIntegrationLogDomainRow = {
    domain: string
    count: number
}

export type GetBcIntegrationLogSummaryResult = BcIntegrationLogSummaryRow & {
    byStatus: Array<{ status: string; count: number }>
    byDomain: Array<{ domain: string; count: number }>
}

export class GetBcIntegrationLogSummaryUseCase {
    /**
     * Return aggregate counters for the same filters used by the list endpoint.
     */
    async execute(query: unknown): Promise<GetBcIntegrationLogSummaryResult> {
        const dto = validate(BcIntegrationLogListQuerySchema, query) as BcIntegrationLogListQueryDto
        const { sequelize } = DB_PRIMARY
        const where = buildBcIntegrationLogWhere(dto, 'r')

        // Step 1: run independent aggregate queries in parallel. Each query reads
        // only the run table, keeping summary cards cheap for admin refreshes.
        const [summaryRows, statusRows, domainRows]: [
            BcIntegrationLogSummaryRow[],
            BcIntegrationLogStatusRow[],
            BcIntegrationLogDomainRow[],
        ] = await Promise.all([
            sequelize.query<BcIntegrationLogSummaryRow>(
                `
                SELECT
                    COUNT(*) AS totalCount,
                    SUM(CASE WHEN r.status = 'PENDING' THEN 1 ELSE 0 END) AS pendingCount,
                    SUM(CASE WHEN r.status = 'PROCESSING' THEN 1 ELSE 0 END) AS processingCount,
                    SUM(CASE WHEN r.status = 'SUCCESS' THEN 1 ELSE 0 END) AS successCount,
                    SUM(CASE WHEN r.status = 'PARTIAL_SUCCESS' THEN 1 ELSE 0 END) AS partialSuccessCount,
                    SUM(CASE WHEN r.status = 'FAILED' THEN 1 ELSE 0 END) AS failedCount,
                    SUM(CASE WHEN r.status = 'RETRY_SCHEDULED' THEN 1 ELSE 0 END) AS retryScheduledCount,
                    SUM(CASE WHEN r.status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledCount,
                    SUM(CASE WHEN r.retryable = 1 THEN 1 ELSE 0 END) AS retryableCount
                FROM tb_bc_integration_runs r
                ${where.whereSql}
                `,
                {
                    replacements: where.replacements,
                    type: QueryTypes.SELECT,
                }
            ),
            sequelize.query<BcIntegrationLogStatusRow>(
                `
                SELECT r.status, COUNT(*) AS count
                FROM tb_bc_integration_runs r
                ${where.whereSql}
                GROUP BY r.status
                ORDER BY count DESC
                `,
                {
                    replacements: where.replacements,
                    type: QueryTypes.SELECT,
                }
            ),
            sequelize.query<BcIntegrationLogDomainRow>(
                `
                SELECT r.domain, COUNT(*) AS count
                FROM tb_bc_integration_runs r
                ${where.whereSql}
                GROUP BY r.domain
                ORDER BY count DESC
                `,
                {
                    replacements: where.replacements,
                    type: QueryTypes.SELECT,
                }
            ),
        ])

        // Step 2: MySQL SUM can return null on an empty set, so normalize every
        // count before returning API data.
        const row = summaryRows[0] || {
            totalCount: 0,
            pendingCount: 0,
            processingCount: 0,
            successCount: 0,
            partialSuccessCount: 0,
            failedCount: 0,
            retryScheduledCount: 0,
            cancelledCount: 0,
            retryableCount: 0,
        }

        return {
            totalCount: Number(row.totalCount || 0),
            pendingCount: Number(row.pendingCount || 0),
            processingCount: Number(row.processingCount || 0),
            successCount: Number(row.successCount || 0),
            partialSuccessCount: Number(row.partialSuccessCount || 0),
            failedCount: Number(row.failedCount || 0),
            retryScheduledCount: Number(row.retryScheduledCount || 0),
            cancelledCount: Number(row.cancelledCount || 0),
            retryableCount: Number(row.retryableCount || 0),
            byStatus: statusRows.map((statusRow) => ({
                status: statusRow.status,
                count: Number(statusRow.count || 0),
            })),
            byDomain: domainRows.map((domainRow) => ({
                domain: domainRow.domain,
                count: Number(domainRow.count || 0),
            })),
        }
    }
}

export const getBcIntegrationLogSummaryUseCase = new GetBcIntegrationLogSummaryUseCase()

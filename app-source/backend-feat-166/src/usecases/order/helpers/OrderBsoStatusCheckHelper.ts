import { BcApiClient, createBcSalesApiClient } from '../../../helpers/bc/BcApiClient'
import { badRequestWithDetails } from '../../../helpers/ErrorHelper'
import { PROJECT } from '../../../constants/AppConstants'
import { normalizeProjectBsoStatus } from '../../../helpers/ProjectBsoStatusHelper'
import {
    BC_BSO_ENDPOINT,
    escapeODataString,
} from '../../bcIntegration/bso/helpers'

const PROJECT_BSO_COMPLETED = 'PROJECT_BSO_COMPLETED'
const PROJECT_BSO_NOT_ORDERABLE = 'PROJECT_BSO_NOT_ORDERABLE'

/**
 * Signals that BC status lookup could not produce a reliable single BSO row.
 */
export class OrderBsoStatusCheckError extends Error {
    readonly code = 'ORDER_BSO_STATUS_CHECK_FAILED'

    constructor(message: string) {
        super(message)
        this.name = 'OrderBsoStatusCheckError'
    }
}

type BcBsoStatusRow = {
    no?: unknown
    bsoStatus?: unknown
}

type BcBsoStatusResponse = {
    value?: BcBsoStatusRow[]
}

/**
 * Normalizes local BSO numbers before building BC lookup filters.
 */
function normalizeBlanketOrderNo(value: string): string {
    const normalized = value.trim().toUpperCase()
    if (!normalized) {
        throw new OrderBsoStatusCheckError('Blanket Order No is required for BSO status check')
    }

    return normalized
}

/**
 * Builds a safe OData filter for exact BSO number lookup.
 */
function buildBsoNoFilter(blanketOrderNo: string): string {
    return `no eq '${escapeODataString(blanketOrderNo)}'`
}

/**
 * Fetches and canonicalizes the current BSO status from BC.
 */
async function fetchBcBsoStatus(params: {
    blanketOrderNo: string
    bcApiClient: BcApiClient
}): Promise<string> {
    const blanketOrderNo = normalizeBlanketOrderNo(params.blanketOrderNo)
    const response = await params.bcApiClient.get<BcBsoStatusResponse>(BC_BSO_ENDPOINT, {
        params: {
            $top: 2,
            $select: 'no,bsoStatus',
            $filter: buildBsoNoFilter(blanketOrderNo),
        },
    })
    const rows = response.value || []

    // BC should return exactly one BSO header for a unique blanket order number.
    if (rows.length !== 1) {
        throw new OrderBsoStatusCheckError(
            `Expected one BC BSO header for ${blanketOrderNo}, got ${rows.length}`
        )
    }

    const normalized = normalizeProjectBsoStatus(rows[0].bsoStatus)
    if (!normalized.ok) {
        const bsoStatus = typeof rows[0].bsoStatus === 'string'
            ? rows[0].bsoStatus.trim() || null
            : null
        throw badRequestWithDetails(
            'ProjectBsoNotOrderable',
            PROJECT_BSO_NOT_ORDERABLE,
            {
                source: 'BC',
                blanketOrderNo,
                bsoStatus,
            }
        )
    }

    return normalized.value
}

/**
 * Rechecks BC directly before confirm so stale local sync cannot confirm a completed BSO.
 */
export async function assertBcBsoStatusOrderable(params: {
    blanketOrderNo: string
    bcApiClient?: BcApiClient
}): Promise<void> {
    const blanketOrderNo = normalizeBlanketOrderNo(params.blanketOrderNo)
    const bcApiClient = params.bcApiClient || createBcSalesApiClient()
    const bsoStatus = await fetchBcBsoStatus({ blanketOrderNo, bcApiClient })

    if (bsoStatus === PROJECT.BSO_STATUS.COMPLETED) {
        throw badRequestWithDetails(
            'ProjectBsoCompleted',
            PROJECT_BSO_COMPLETED,
            {
                source: 'BC',
                blanketOrderNo,
                bsoStatus,
            }
        )
    }
}

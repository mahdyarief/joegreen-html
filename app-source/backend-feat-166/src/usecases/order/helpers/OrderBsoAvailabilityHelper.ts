import pLimit from 'p-limit'

import { BcApiClient, createBcSalesApiClient } from '../../../helpers/bc/BcApiClient'
import { buildBcODataFunctionUrl, getBcIntegrationConfig } from '../../../config/BcIntegrationConfig'

const BC_BSO_LINE_AVAILABILITY_FUNCTION = 'JGPIntegrationMgt_fnGetBSOLineLineAvailability'
const DEFAULT_AVAILABILITY_CONCURRENCY = 2

export type OrderBsoLineAvailabilityInput = {
    blanketOrderNo: string
    blanketOrderLineNo: number | string
}

export type OrderBsoLineAvailabilityResult = {
    blanketOrderNo: string
    blanketOrderLineNo: number
    availableQuantity: number
}

type BcDecimalFunctionResponse = {
    value?: unknown
}

export class OrderBsoAvailabilityCheckError extends Error {
    readonly code = 'ORDER_BSO_AVAILABILITY_CHECK_FAILED'

    constructor(message: string) {
        super(message)
        this.name = 'OrderBsoAvailabilityCheckError'
    }
}

/** Normalize BC Blanket Order No. before using it as a request parameter or map key. */
function normalizeBlanketOrderNo(value: string): string {
    const normalized = value.trim()
    if (!normalized) {
        throw new OrderBsoAvailabilityCheckError('Blanket Order No is required for BSO availability check')
    }

    return normalized
}

/** BC line numbers must be positive integers; invalid values indicate bad local mapping data. */
function normalizeBlanketOrderLineNo(value: number | string): number {
    const numeric = Number(value)
    if (!Number.isInteger(numeric) || numeric <= 0) {
        throw new OrderBsoAvailabilityCheckError('Blanket Order Line No is invalid for BSO availability check')
    }

    return numeric
}

/** Build the stable in-memory key used to dedupe availability checks and read results. */
export function buildBsoLineAvailabilityKey(params: OrderBsoLineAvailabilityInput): string {
    return `${normalizeBlanketOrderNo(params.blanketOrderNo)}:${normalizeBlanketOrderLineNo(params.blanketOrderLineNo)}`
}

/** Dedupe repeated BSO lines so one confirm request never calls BC more than needed. */
function uniqueBsoLineAvailabilityInputs(
    lines: OrderBsoLineAvailabilityInput[]
): OrderBsoLineAvailabilityInput[] {
    const seen = new Set<string>()
    const uniqueLines: OrderBsoLineAvailabilityInput[] = []

    for (const line of lines) {
        const normalized = {
            blanketOrderNo: normalizeBlanketOrderNo(line.blanketOrderNo),
            blanketOrderLineNo: normalizeBlanketOrderLineNo(line.blanketOrderLineNo),
        }
        const key = buildBsoLineAvailabilityKey(normalized)
        if (seen.has(key)) {
            continue
        }

        seen.add(key)
        uniqueLines.push(normalized)
    }

    return uniqueLines
}

/** Parse BC function output, which has been observed as either a number or numeric string. */
function toAvailabilityDecimal(value: unknown, line: OrderBsoLineAvailabilityInput): number {
    const numeric = typeof value === 'string' ? Number(value) : value
    if (typeof numeric !== 'number' || !Number.isFinite(numeric)) {
        throw new OrderBsoAvailabilityCheckError(
            `Invalid BC availability response for ${buildBsoLineAvailabilityKey(line)}`
        )
    }

    return numeric
}

/** Build the sales-company OData function URL through the centralized BC config helper. */
function buildSalesBcODataFunctionUrl(functionName: string): string {
    const bcConfig = getBcIntegrationConfig()

    return buildBcODataFunctionUrl({
        tenantId: bcConfig.tenantId,
        environment: bcConfig.environment,
        functionName,
        companyId: bcConfig.salesCompanyId,
    })
}

/** Call BC once for a single BSO line availability value. */
async function fetchBsoLineAvailability(params: {
    bcApiClient: BcApiClient
    line: OrderBsoLineAvailabilityInput
}): Promise<OrderBsoLineAvailabilityResult> {
    const line = {
        blanketOrderNo: normalizeBlanketOrderNo(params.line.blanketOrderNo),
        blanketOrderLineNo: normalizeBlanketOrderLineNo(params.line.blanketOrderLineNo),
    }
    const response = await params.bcApiClient.request<BcDecimalFunctionResponse>({
        method: 'POST',
        url: buildSalesBcODataFunctionUrl(BC_BSO_LINE_AVAILABILITY_FUNCTION),
        data: {
            blanketOrderNo: line.blanketOrderNo,
            blanketOrderLineNo: line.blanketOrderLineNo,
        },
    })

    return {
        ...line,
        availableQuantity: toAvailabilityDecimal(response.value, line),
    }
}

/**
 * Fetch BSO line availability in a bounded-concurrency batch and return a keyed
 * result map for the confirm allocation planner.
 */
export async function fetchBsoLineAvailabilities(params: {
    lines: OrderBsoLineAvailabilityInput[]
    bcApiClient?: BcApiClient
    concurrency?: number
}): Promise<Map<string, OrderBsoLineAvailabilityResult>> {
    const uniqueLines = uniqueBsoLineAvailabilityInputs(params.lines)
    if (uniqueLines.length === 0) {
        return new Map()
    }

    const bcApiClient = params.bcApiClient || createBcSalesApiClient()
    const concurrency = Math.max(1, Math.floor(params.concurrency || DEFAULT_AVAILABILITY_CONCURRENCY))
    const limit = pLimit(concurrency)

    const results = await Promise.all(
        uniqueLines.map((line) => limit(() => fetchBsoLineAvailability({ bcApiClient, line })))
    )

    return new Map(results.map((result) => [buildBsoLineAvailabilityKey(result), result]))
}

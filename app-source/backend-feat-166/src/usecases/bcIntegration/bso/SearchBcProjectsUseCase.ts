import { Op } from 'sequelize'

import { BC_SYNC } from '../../../constants/AppConstants'
import { createBcSalesApiClient, BcApiClient } from '../../../helpers/bc/BcApiClient'
import { badRequest } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import { ProjectModel } from '../../../models/ProjectModel'
import {
    BcProjectSearchQueryDto,
    BcProjectSearchQuerySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_BSO_ENDPOINT,
    BcODataListResponse,
    RawBcBsoHeaderPayload,
    escapeODataString,
    normalizeBcBsoHeader,
} from './helpers'

type ProjectLookupRow = {
    id: string
    externalKey: string | null
    status: string
    deletedAt: Date | null
}

export type BcProjectSearchResultRow = {
    no: string
    projectCode: string | null
    projectName: string | null
    displayName: string
    sellToCustomerNo: string | null
    status: string | null
    bsoStatus: string | null
    localStatus: {
        isImported: boolean
        projectId: string | null
        externalKey: string | null
        status: string | null
        deletedAt: Date | null
    }
}

export type SearchBcProjectsResult = {
    items: BcProjectSearchResultRow[]
    count: number
    hasMore: boolean
    limit: number
}

const BSO_EXTERNAL_KEY_PREFIX = `${BC_SYNC.EXTERNAL_KEY_PREFIX.BSO}:`

/**
 * Builds the local Project idempotency key for a BC BSO-backed Project.
 */
function buildBsoExternalKey(bsoNo: string): string {
    return `${BSO_EXTERNAL_KEY_PREFIX}${bsoNo}`
}

/**
 * BC custom API uses `@` for case-insensitive matching and `*` as wildcard.
 * Keep this shape for text search fields instead of `tolower(...)`, which was
 * not reliable in BC smoke tests.
 */
function buildCaseInsensitiveContainsPattern(field: string, value: string): string {
    return `${field} eq '@*${escapeODataString(value.trim())}*'`
}

/**
 * Prevents broad BC reads from the import modal. Users must narrow the search
 * by at least one BC Project/BSO field.
 */
function requireAtLeastOneSearchField(dto: BcProjectSearchQueryDto) {
    if (dto.codePrefix || dto.bsoNoPrefix || dto.projectName || dto.customerNoPrefix) return

    throw badRequest('BcProjectSearchRequired')
}

/**
 * Converts FE search inputs into a BC OData filter. BC matching is intentionally
 * delegated to BC so the import modal reflects the source system's search rules.
 */
function buildBcProjectSearchFilter(params: BcProjectSearchQueryDto): string | undefined {
    const filters: string[] = []

    if (params.codePrefix) {
        filters.push(`startswith(projectcode,'${escapeODataString(params.codePrefix.trim().toUpperCase())}')`)
    }

    if (params.bsoNoPrefix) {
        filters.push(`startswith(no,'${escapeODataString(params.bsoNoPrefix.trim().toUpperCase())}')`)
    }

    if (params.projectName) {
        filters.push(buildCaseInsensitiveContainsPattern('projectName', params.projectName))
    }

    if (params.customerNoPrefix) {
        filters.push(`startswith(sellToCustomerNo,'${escapeODataString(params.customerNoPrefix.trim().toUpperCase())}')`)
    }

    return filters.length ? filters.join(' and ') : undefined
}

/**
 * Indexes existing local Projects by stable BSO identity fields so search
 * results can mark already-imported rows without relying on Project.code.
 */
function indexLocalProjects(rows: ProjectLookupRow[]) {
    const byExternalKey = new Map<string, ProjectLookupRow>()

    rows.forEach(row => {
        if (row.externalKey) byExternalKey.set(row.externalKey, row)
    })

    return { byExternalKey }
}

/**
 * Searches BC BSO headers as importable Projects and annotates each BC row with
 * local import status. This use case is read-only: it never writes BC data to DB.
 */
export class SearchBcProjectsUseCase {
    constructor(private readonly bcApiClient?: BcApiClient) { }

    /**
     * Returns a bounded BC Project/BSO search result for the import modal.
     */
    async execute(query: unknown): Promise<SearchBcProjectsResult> {
        // Step 1: validate and build a bounded BC search.
        const dto = validate(BcProjectSearchQuerySchema, query) as BcProjectSearchQueryDto
        requireAtLeastOneSearchField(dto)

        const filter = buildBcProjectSearchFilter(dto)
        const bcApiClient = this.bcApiClient || createBcSalesApiClient()
        const response = await bcApiClient.get<BcODataListResponse<RawBcBsoHeaderPayload>>(
            BC_BSO_ENDPOINT,
            {
                params: {
                    $top: dto.limit + 1,
                    $select: [
                        'id',
                        'no',
                        'projectcode',
                        'sellToCustomerNo',
                        'status',
                        'bsoStatus',
                        'projectName',
                    ].join(','),
                    $orderby: 'projectcode asc,no asc',
                    ...(filter ? { $filter: filter } : {}),
                },
            }
        )

        // Step 2: normalize the visible page only; one extra row tells FE there is more.
        const rawRows = response.value || []
        const hasMore = rawRows.length > dto.limit || Boolean(response['@odata.nextLink'])
        const normalizedItems = rawRows
            .slice(0, dto.limit)
            .map(normalizeBcBsoHeader)
            .filter((row): row is NonNullable<ReturnType<typeof normalizeBcBsoHeader>> => Boolean(row))

        const externalKeys = normalizedItems.map(item => buildBsoExternalKey(item.no))

        // Step 3: annotate imported status in one local DB query.
        const localRows = externalKeys.length
            ? (await ProjectModel.findAll({
                attributes: ['id', 'externalKey', 'status', 'deletedAt'],
                where: {
                    externalKey: { [Op.in]: externalKeys },
                },
                paranoid: false,
                raw: true,
            })) as ProjectLookupRow[]
            : []

        const localIndex = indexLocalProjects(localRows)
        const items = normalizedItems.map(item => {
            const externalKey = buildBsoExternalKey(item.no)
            const localProject =
                localIndex.byExternalKey.get(externalKey) || null

            return {
                no: item.no,
                projectCode: item.projectCode,
                projectName: item.projectName,
                displayName: item.projectName || item.projectCode || item.no,
                sellToCustomerNo: item.sellToCustomerNo,
                status: item.status,
                bsoStatus: item.bsoStatus,
                localStatus: {
                    isImported: Boolean(localProject),
                    projectId: localProject?.id || null,
                    externalKey: localProject?.externalKey || null,
                    status: localProject?.status || null,
                    deletedAt: localProject?.deletedAt || null,
                },
            }
        })

        return {
            items,
            count: items.length,
            hasMore,
            limit: dto.limit,
        }
    }
}

export const searchBcProjectsUseCase = new SearchBcProjectsUseCase()

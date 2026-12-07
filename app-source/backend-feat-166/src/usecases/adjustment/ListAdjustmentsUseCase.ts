import { QueryTypes } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    ListAdjustmentsQueryDto,
    ListAdjustmentsQuerySchema,
} from '../../schemas/AdjustmentSchema'

interface AdjustmentListRecord {
    id: string
    code: string
    CreatedByAccountId: string
    CreatedByAccount: AdjustmentCreatorSummary | null
    createdAt: Date
    newItemCodes: string[]
    newBatchCodes: string[]
    sourceItemCodes: string[]
}

interface AdjustmentCreatorSummary {
    id: string
    fullName: string
}

interface ListAdjustmentsResult {
    count: number
    records: AdjustmentListRecord[]
    page: number
    pageSize: number
    pageNum: number
}

interface AdjustmentListRow {
    id: string
    code: string
    CreatedByAccountId: string
    creatorAccountId: string | null
    creatorFullName: string | null
    createdAt: Date
}

interface AdjustmentCountRow {
    count: number
}

/**
 * Deduplicate values without changing the display order returned by the DB query.
 */
function uniqueStable(values: string[]): string[] {
    const seen = new Set<string>()
    const result: string[] = []

    for (const value of values) {
        if (!value || seen.has(value)) continue
        seen.add(value)
        result.push(value)
    }

    return result
}

/**
 * Build lightweight EXISTS filters for list search.
 *
 * The list endpoint intentionally avoids joining detail tables into the page query,
 * so filters are expressed as indexed EXISTS clauses against group/result snapshots.
 */
function buildExistsClauses(dto: ListAdjustmentsQueryDto, outerAlias: string): string[] {
    const clauses: string[] = []
    const { sequelize } = DB_PRIMARY

    if (dto.searchNewItemCode) {
        const keyword = sequelize.escape(`${dto.searchNewItemCode}%`)
        clauses.push(
            `EXISTS (
                SELECT 1
                FROM tb_repacking_result_batch rb
                WHERE rb.RepackingId = ${outerAlias}.id
                  AND rb.snapItemCode LIKE ${keyword}
            )`
        )
    }

    if (dto.searchSourceItemCode) {
        const keyword = sequelize.escape(`${dto.searchSourceItemCode}%`)
        clauses.push(
            `EXISTS (
                SELECT 1
                FROM tb_repacking_group rg
                WHERE rg.RepackingId = ${outerAlias}.id
                  AND rg.sourceItemCode LIKE ${keyword}
            )`
        )
    }

    return clauses
}

export class ListAdjustmentsUseCase {
    /**
     * Return paginated Adjustment V2 records using the existing adjustment list shape.
     *
     * Query strategy:
     * 1. page the repacking headers;
     * 2. count matching headers;
     * 3. load source/result snapshots only for current page IDs;
     * 4. aggregate display arrays in memory.
     */
    async execute(query: unknown): Promise<ListAdjustmentsResult> {
        // Step 1: validate and normalize pagination/search query parameters.
        const dto = validate(ListAdjustmentsQuerySchema, query) as ListAdjustmentsQueryDto

        const { RepackingGroup, RepackingResultBatch, sequelize } = DB_PRIMARY
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize
        const filterClauses = buildExistsClauses(dto, 'r')
        const whereSql = filterClauses.length > 0
            ? `WHERE ${filterClauses.join('\n              AND ')}`
            : ''

        // Step 2: page header rows and count with the same filter clauses.
        const [rows, count]: [AdjustmentListRow[], AdjustmentCountRow[]] = await Promise.all([
            sequelize.query<AdjustmentListRow>(
                `
                    SELECT
                        r.id,
                        r.code,
                        r.CreatedByAccountId,
                        r.createdAt,
                        creator.id AS creatorAccountId,
                        creator.fullName AS creatorFullName
                    FROM tb_repacking r
                    LEFT JOIN tb_account creator
                        ON creator.id = r.CreatedByAccountId
                    ${whereSql}
                    ORDER BY r.id DESC
                    LIMIT :limit OFFSET :offset
                `,
                {
                    replacements: {
                        limit: pageSize,
                        offset,
                    },
                    type: QueryTypes.SELECT,
                }
            ),
            sequelize.query<AdjustmentCountRow>(
                `
                    SELECT COUNT(*) as count
                    FROM tb_repacking r
                    ${whereSql}
                `,
                {
                    type: QueryTypes.SELECT,
                }
            ),
        ])
        const totalCount = Number(count[0]?.count || 0)

        // Step 3: avoid aggregate queries when the requested page is empty.
        if (rows.length === 0) {
            return {
                count: totalCount,
                records: [],
                page: dto.page,
                pageSize,
                pageNum: Math.ceil(totalCount / pageSize),
            }
        }

        // Step 4: load only current-page source/result snapshots for display arrays.
        const repackingIds = rows.map((row) => row.id)
        const [groupRows, resultRows] = await Promise.all([
            RepackingGroup.findAll({
                where: { RepackingId: repackingIds },
                attributes: ['RepackingId', 'sourceItemCode'],
                order: [['id', 'ASC']],
            }),
            RepackingResultBatch.findAll({
                where: { RepackingId: repackingIds },
                attributes: ['RepackingId', 'snapItemCode', 'snapBatchCode'],
                order: [['id', 'ASC']],
            }),
        ])

        // Step 5: build source item code map by repacking ID.
        const sourceMap = new Map<string, string[]>()
        for (const groupRow of groupRows as any[]) {
            if (!sourceMap.has(groupRow.RepackingId)) {
                sourceMap.set(groupRow.RepackingId, [])
            }
            sourceMap.get(groupRow.RepackingId)!.push(groupRow.sourceItemCode)
        }

        // Step 6: build output item and output batch maps by repacking ID.
        const resultItemMap = new Map<string, string[]>()
        const resultBatchMap = new Map<string, string[]>()
        for (const resultRow of resultRows as any[]) {
            if (!resultItemMap.has(resultRow.RepackingId)) {
                resultItemMap.set(resultRow.RepackingId, [])
            }
            if (!resultBatchMap.has(resultRow.RepackingId)) {
                resultBatchMap.set(resultRow.RepackingId, [])
            }
            resultItemMap.get(resultRow.RepackingId)!.push(resultRow.snapItemCode)
            resultBatchMap.get(resultRow.RepackingId)!.push(resultRow.snapBatchCode)
        }

        // Step 7: return the existing frontend-compatible list record shape.
        const records: AdjustmentListRecord[] = rows.map((row) => ({
            id: row.id,
            code: row.code,
            CreatedByAccountId: row.CreatedByAccountId,
            CreatedByAccount: row.creatorAccountId && row.creatorFullName
                ? {
                    id: row.creatorAccountId,
                    fullName: row.creatorFullName,
                }
                : null,
            createdAt: row.createdAt,
            newItemCodes: uniqueStable(resultItemMap.get(row.id) || []),
            newBatchCodes: uniqueStable(resultBatchMap.get(row.id) || []),
            sourceItemCodes: uniqueStable(sourceMap.get(row.id) || []),
        }))

        return {
            count: totalCount,
            records,
            page: dto.page,
            pageSize,
            pageNum: Math.ceil(totalCount / pageSize),
        }
    }
}

export const listAdjustmentsUseCase = new ListAdjustmentsUseCase()

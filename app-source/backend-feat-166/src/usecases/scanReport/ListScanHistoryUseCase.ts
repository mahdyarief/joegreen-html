import { QueryTypes, type Sequelize } from 'sequelize'
import { STOCK_MOVEMENT, StockMovementType } from '../../constants/AppConstants'
import { internalError } from '../../helpers/ErrorHelper'
import { BUSINESS_TZ, parseDateOnlyInTz, toUtcIso } from '../../helpers/TimeHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ListScanHistoryQuerySchema } from '../../schemas/ScanReportSchema'
import type { ListScanHistoryResult, ScanHistoryRecord, ScanReportQueryInput } from '../../types/ScanReport'
import { resolveScanReportAccess } from './helpers/ScanReportAccessHelper'

/** SQL casts preserve BIGINT precision until the numeric API contract is checked. */
type SqlInteger = number | string

/** Minimal page projection; display joins must not affect pagination or counts. */
interface ActivityRow {
    activityId: SqlInteger
    movementId: SqlInteger
    createdAt: Date | string
    movementType: StockMovementType
}

/** Page-only display projection, including nullable historical actor references. */
interface ActivityDisplayRow {
    activityId: SqlInteger
    piecesCount: SqlInteger
    userId: string | null
    fullName: string | null
    roleName: string | null
    bundleId: string
    bundleCode: string
    batchId: string
    batchCode: string
    itemId: string
    itemCode: string
    itemName: string
}

/** Reject missing or unsafe ledger numbers instead of silently rounding JSON identifiers or totals. */
function safeInteger(value: SqlInteger | undefined, minimum: number): number {
    const parsed = value === undefined || value === '' ? NaN : Number(value)
    if (!Number.isSafeInteger(parsed) || parsed < minimum) throw internalError()
    return parsed
}

/**
 * Normalize driver Date values or stored UTC datetime strings for the response.
 * Zone-less SQL strings are UTC, never the application host's local timezone.
 */
function utcTimestamp(value: Date | string): string {
    const normalized = typeof value === 'string' ? value.replace(' ', 'T') : undefined
    const date = normalized === undefined
        ? new Date((value as Date).getTime())
        : new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`)
    if (!Number.isFinite(date.getTime())) throw internalError()
    return date.toISOString()
}

/** Read bundle-level scan activities without changing stock or invoking BC integration. */
export class ListScanHistoryUseCase {
    /**
     * Return a scoped activity page and total using two base reads and at most one enrichment read.
     *
     * @param input Untrusted query filters plus a separately trusted authenticated actor.
     * @returns Newest-first bundle activities; count includes all matching pages.
     * @throws API 422 for invalid filters, 403 for denied scope, or 500 for invalid persisted response data.
     */
    async execute(input: ScanReportQueryInput): Promise<ListScanHistoryResult> {
        // Step 1: Validate filters and resolve actor scope before any report data is read.
        const dto = validateAllOrThrow(ListScanHistoryQuerySchema, input.query)
        const { actorId } = await resolveScanReportAccess(input.actor, dto.userId)
        const timezone = dto.timezone ?? BUSINESS_TZ()

        // Step 2: Resolve the inclusive date range into half-open UTC bounds.
        // Advance the calendar label, then resolve each local midnight independently for DST safety.
        const nextDate = new Date(`${dto.dateTo}T00:00:00.000Z`)
        nextDate.setUTCDate(nextDate.getUTCDate() + 1)
        const start = parseDateOnlyInTz(dto.dateFrom, timezone)
        const end = parseDateOnlyInTz(nextDate.toISOString().slice(0, 10), timezone)
        const replacements = {
            refType: STOCK_MOVEMENT.REF_TYPE.BATCH,
            startUtc: toUtcIso(start).replace('T', ' ').replace('Z', ''),
            endUtc: toUtcIso(end).replace('T', ' ').replace('Z', ''),
            ...(actorId ? { actorId } : {}),
        }
        // Exclude compensation entries, not their original scans; current bundle state is irrelevant.
        const where = `m.refType = :refType
            AND m.UndoOfStockMovementId IS NULL
            AND m.createdAt >= :startUtc AND m.createdAt < :endUtc
            ${actorId ? 'AND m.CreatedByAccountId = :actorId' : ''}`
        const sequelize: Sequelize = DB_PRIMARY.sequelize

        // Step 3: Page detail activities and count the same population without display-table joins.
        // These are live reads, not a shared snapshot during concurrent stock operations.
        const [rows, counts] = await Promise.all([
            sequelize.query<ActivityRow>(`SELECT CAST(d.id AS CHAR) AS activityId,
                    CAST(m.id AS CHAR) AS movementId, m.createdAt, m.movementType
                FROM tb_stock_movement m
                JOIN tb_stock_movement_bundle d ON d.StockMovementId = m.id
                WHERE ${where}
                ORDER BY m.createdAt DESC, m.id DESC, d.id DESC
                LIMIT :limit OFFSET :offset`, {
                type: QueryTypes.SELECT,
                replacements: { ...replacements, limit: dto.pageSize, offset: (dto.page - 1) * dto.pageSize },
            }),
            sequelize.query<{ count: SqlInteger }>(`SELECT CAST(COUNT(*) AS CHAR) AS count
                FROM tb_stock_movement m
                JOIN tb_stock_movement_bundle d ON d.StockMovementId = m.id
                WHERE ${where}`, { type: QueryTypes.SELECT, replacements }),
        ])
        const count = safeInteger(counts[0]?.count, 0)
        const result: ListScanHistoryResult = {
            count, records: [], page: dto.page, pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        }
        // Preserve the actual total on beyond-last pages without issuing an enrichment query.
        if (rows.length === 0) return result

        // Step 4: Enrich only this page; raw joins retain soft-deleted display references.
        // LEFT JOIN keeps legacy activities whose creator or current role is unavailable.
        const activityIds = rows.map((row) => safeInteger(row.activityId, 1))
        const details = await sequelize.query<ActivityDisplayRow>(`SELECT CAST(d.id AS CHAR) AS activityId, d.piecesCount,
                a.id AS userId, a.fullName, r.name AS roleName,
                b.id AS bundleId, b.bundleCode, batch.id AS batchId, batch.batchCode,
                i.id AS itemId, i.itemCode, p.name AS itemName
            FROM tb_stock_movement_bundle d
            JOIN tb_stock_movement m ON m.id = d.StockMovementId
            JOIN tb_qr_bundle b ON b.id = d.BundleId
            JOIN tb_qr_batch batch ON batch.id = b.QrBatchId
            JOIN tb_item i ON i.id = m.ItemId
            JOIN tb_product_master p ON p.id = i.ProductMasterId
            LEFT JOIN tb_account a ON a.id = m.CreatedByAccountId
            LEFT JOIN tb_role r ON r.id = a.RoleId
            WHERE d.id IN (:activityIds)`, {
            type: QueryTypes.SELECT,
            replacements: { activityIds },
        })
        // Step 5: Restore page order and expose only the agreed response fields.
        const byActivity = new Map<number, ActivityDisplayRow>(details.map((detail) => [safeInteger(detail.activityId, 1), detail]))
        result.records = rows.map((row): ScanHistoryRecord => {
            const activityId = safeInteger(row.activityId, 1)
            const detail = byActivity.get(activityId)
            // Required FK-backed references must not silently disappear from a counted page.
            if (!detail) throw internalError()
            // Activity PCS survives later undo/repacking; current bundle/header quantities may differ.
            // Snapshot column is SMALLINT UNSIGNED; never fall back to those mutable quantities.
            if (detail.piecesCount == null) throw internalError()
            const piecesCount = safeInteger(detail.piecesCount, 0)
            if (piecesCount > 65535) throw internalError()
            let user: ScanHistoryRecord['user'] = null
            if (detail.userId !== null) {
                if (detail.fullName === null) throw internalError()
                user = { id: detail.userId, fullName: detail.fullName, roleName: detail.roleName }
            }
            return {
                activityId,
                movementId: safeInteger(row.movementId, 1),
                createdAt: utcTimestamp(row.createdAt),
                movementType: row.movementType,
                piecesCount,
                user,
                bundle: { id: detail.bundleId, bundleCode: detail.bundleCode },
                batch: { id: detail.batchId, batchCode: detail.batchCode },
                item: { id: detail.itemId, itemCode: detail.itemCode, name: detail.itemName },
            }
        })
        return result
    }
}

export const listScanHistoryUseCase = new ListScanHistoryUseCase()

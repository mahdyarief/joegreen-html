import { QueryTypes, type Sequelize } from 'sequelize'
import { internalError } from '../../helpers/ErrorHelper'
import { buildQrBatchProgress } from '../../helpers/QrBatchProgressHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ListStockReportBatchesQuerySchema } from '../../schemas/StockReportSchema'
import type { ListStockReportBatchesResult, StockReportBatchRecord, StockReportQueryInput } from '../../types/StockReport'
import { requireStockReportAccess } from './helpers/StockReportAccessHelper'
import {
    stockReportCount,
    stockReportEligibleAtCutoff,
    stockReportNormalInAtCutoff,
    stockReportReplacements,
    stockReportUnknownInvalidity,
    stockReportUtcTimestamp,
} from './helpers/StockReportQueryHelper'

type SqlCount = number | string
interface BatchPageRow { id: string }
interface BatchDisplayRow {
    id: string
    batchCode: string
    createdAt: Date | string
    totalBundles: SqlCount
    totalPieces: SqlCount
    itemId: string
    itemCode: string
    ProductMasterId: string
    lengthMm: SqlCount | null
    category: 'PANEL' | 'ACCESSORY'
    productName: string
    displaySpecification: string | null
    actualBundles: SqlCount
    actualPieces: SqlCount
    validBundles: SqlCount
    validPieces: SqlCount
    stockInBundles: SqlCount
    stockInPieces: SqlCount
    unknownBundles: SqlCount
    lastStockInAt: Date | string | null
}

// Share page/count candidates: creation covers period batches; scans add only older batches.
// Missing source evidence also satisfies eligibility, so unknown history reaches page validation.
const candidates = `SELECT batch.id, batch.createdAt FROM tb_qr_batch batch
    WHERE batch.createdAt >= :startUtc AND batch.createdAt < :endUtc
    UNION
    SELECT batch.id, batch.createdAt FROM tb_stock_movement m
    JOIN tb_stock_movement_bundle detail ON detail.StockMovementId = m.id
    JOIN tb_qr_bundle b ON b.id = detail.BundleId
    JOIN tb_qr_batch batch ON batch.id = b.QrBatchId
    WHERE m.createdAt >= :startUtc AND m.createdAt < :endUtc
      AND batch.createdAt < :startUtc AND b.createdAt < :endUtc
      AND ${stockReportNormalInAtCutoff}
      AND ${stockReportEligibleAtCutoff}`

export class ListStockReportBatchesUseCase {
    /**
     * Select batches by period creation or qualifying IN, then enrich only the selected page.
     * Counters include eligible milestones through period end; Last Scan is restricted to the period.
     * Page, count and enrichment are live reads, not one atomic historical snapshot.
     */
    async execute(input: StockReportQueryInput): Promise<ListStockReportBatchesResult> {
        // Step 1: Resolve validated bounds and access before constructing report reads.
        const dto = validateAllOrThrow(ListStockReportBatchesQuerySchema, input.query)
        await requireStockReportAccess(input.actor)
        const replacements = stockReportReplacements(dto)
        const sequelize: Sequelize = DB_PRIMARY.sequelize
        // Step 2: Use identical candidate membership for pagination and total, without display joins.
        const [page, counts] = await Promise.all([
            sequelize.query<BatchPageRow>(`SELECT candidate.id FROM (${candidates}) candidate
                ORDER BY candidate.createdAt DESC, candidate.id DESC LIMIT :limit OFFSET :offset`, {
                type: QueryTypes.SELECT,
                replacements: { ...replacements, limit: dto.pageSize, offset: (dto.page - 1) * dto.pageSize },
            }),
            sequelize.query<{ count: SqlCount }>(`SELECT CAST(COUNT(*) AS CHAR) AS count
                FROM (${candidates}) candidate`, { type: QueryTypes.SELECT, replacements }),
        ])
        const count = stockReportCount(counts[0]?.count)
        const result: ListStockReportBatchesResult = {
            count, records: [], page: dto.page, pageSize: dto.pageSize, pageNum: Math.ceil(count / dto.pageSize),
        }
        // Beyond-last pages still expose the actual total and need no enrichment query.
        if (page.length === 0) return result
        const batchIds = page.map((row) => row.id)
        // Step 3: Collapse repeated ledger entries to one flag row per bundle before summing PCS.
        // A scan before the period can satisfy progress but cannot populate Last Scan.
        // Selected batch membership defines creation; bundle insert timestamps do not split its plan.
        // Raw display joins retain historical soft-deleted item/product references.
        const rows = await sequelize.query<BatchDisplayRow>(`SELECT batch.id, batch.batchCode, batch.createdAt,
                batch.totalBundles, batch.totalPieces, i.id AS itemId, i.itemCode, i.ProductMasterId, i.lengthMm,
                p.category, p.name AS productName, p.displaySpecification,
                COALESCE(progress.actualBundles, '0') AS actualBundles,
                COALESCE(progress.actualPieces, '0') AS actualPieces,
                COALESCE(progress.validBundles, '0') AS validBundles,
                COALESCE(progress.validPieces, '0') AS validPieces,
                COALESCE(progress.stockInBundles, '0') AS stockInBundles,
                COALESCE(progress.stockInPieces, '0') AS stockInPieces,
                COALESCE(progress.unknownBundles, '0') AS unknownBundles, progress.lastStockInAt
            FROM tb_qr_batch batch
            JOIN tb_item i ON i.id = batch.ItemId
            JOIN tb_product_master p ON p.id = i.ProductMasterId
            LEFT JOIN (
                SELECT flags.QrBatchId,
                    CAST(COUNT(*) AS CHAR) AS actualBundles,
                    CAST(SUM(flags.piecesCount) AS CHAR) AS actualPieces,
                    CAST(SUM(flags.eligible) AS CHAR) AS validBundles,
                    CAST(SUM(CASE WHEN flags.eligible = 1 THEN flags.piecesCount ELSE 0 END) AS CHAR) AS validPieces,
                    CAST(SUM(CASE WHEN flags.eligible = 1 THEN flags.scanned ELSE 0 END) AS CHAR) AS stockInBundles,
                    CAST(SUM(CASE WHEN flags.eligible = 1 AND flags.scanned = 1 THEN flags.piecesCount ELSE 0 END) AS CHAR) AS stockInPieces,
                    CAST(SUM(flags.unknownInvalidity) AS CHAR) AS unknownBundles,
                    MAX(CASE WHEN flags.eligible = 1 THEN flags.lastInPeriod END) AS lastStockInAt
                FROM (
                    SELECT b.QrBatchId, b.id, b.piecesCount,
                        CASE WHEN ${stockReportEligibleAtCutoff} THEN 1 ELSE 0 END AS eligible,
                        CASE WHEN ${stockReportUnknownInvalidity} THEN 1 ELSE 0 END AS unknownInvalidity,
                        MAX(CASE WHEN m.id IS NOT NULL THEN 1 ELSE 0 END) AS scanned,
                        MAX(CASE WHEN m.createdAt >= :startUtc THEN m.createdAt END) AS lastInPeriod
                    FROM tb_qr_bundle b
                    LEFT JOIN tb_stock_movement_bundle detail ON detail.BundleId = b.id
                    LEFT JOIN tb_stock_movement m ON m.id = detail.StockMovementId
                        AND m.createdAt < :endUtc AND ${stockReportNormalInAtCutoff}
                    WHERE b.QrBatchId IN (:batchIds)
                    GROUP BY b.QrBatchId, b.id, b.piecesCount, b.status
                ) flags GROUP BY flags.QrBatchId
            ) progress ON progress.QrBatchId = batch.id
            WHERE batch.id IN (:batchIds)`, {
            type: QueryTypes.SELECT, replacements: { ...replacements, batchIds },
        })
        // Step 4: Restore candidate order; missing required display references must not shrink the page.
        const byId = new Map<string, BatchDisplayRow>(rows.map((row) => [row.id, row]))
        result.records = page.map(({ id }) => {
            const row = byId.get(id)
            if (!row) throw internalError()
            return this.mapRecord(row)
        })
        return result
    }

    /** Validate persisted counts/history before mapping cutoff progress and UTC timestamps. */
    private mapRecord(row: BatchDisplayRow): StockReportBatchRecord {
        if (stockReportCount(row.unknownBundles) !== 0) throw internalError()
        const actualBundles = stockReportCount(row.actualBundles)
        const actualPieces = stockReportCount(row.actualPieces)
        const validBundles = stockReportCount(row.validBundles)
        const validPieces = stockReportCount(row.validPieces)
        const scannedBundles = stockReportCount(row.stockInBundles)
        const scannedPieces = stockReportCount(row.stockInPieces)
        if (validBundles > actualBundles || validPieces > actualPieces || scannedBundles > validBundles || scannedPieces > validPieces) {
            throw internalError()
        }
        // Original header totals remain unchanged; valid/invalid totals describe cutoff eligibility.
        return {
            id: row.id, batchCode: row.batchCode,
            Item: {
                id: row.itemId, itemCode: row.itemCode, ProductMasterId: row.ProductMasterId,
                lengthMm: row.lengthMm === null ? null : stockReportCount(row.lengthMm),
                ProductMaster: {
                    id: row.ProductMasterId, category: row.category, name: row.productName,
                    displaySpecification: row.displaySpecification,
                },
            },
            createdAt: stockReportUtcTimestamp(row.createdAt),
            totalBundles: stockReportCount(row.totalBundles), totalPieces: stockReportCount(row.totalPieces),
            validBundles, validPieces,
            invalidBundles: actualBundles - validBundles, invalidPieces: actualPieces - validPieces,
            stockIn: { ...buildQrBatchProgress({ actualBundles, validBundles, scannedBundles }), pieces: scannedPieces },
            lastStockInAt: row.lastStockInAt === null ? null : stockReportUtcTimestamp(row.lastStockInAt),
        }
    }
}

export const listStockReportBatchesUseCase = new ListStockReportBatchesUseCase()

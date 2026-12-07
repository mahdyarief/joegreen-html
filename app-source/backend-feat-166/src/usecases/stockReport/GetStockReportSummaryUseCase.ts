import { QueryTypes, type Sequelize } from 'sequelize'
import { STOCK_REPORT } from '../../constants/AppConstants'
import { internalError } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { StockReportSummaryQuerySchema } from '../../schemas/StockReportSchema'
import type { StockReportQueryInput, StockReportSummary } from '../../types/StockReport'
import { requireStockReportAccess } from './helpers/StockReportAccessHelper'
import {
    stockReportCount,
    stockReportEligibleAtCutoff,
    stockReportNormalInAtCutoff,
    stockReportReplacements,
    stockReportUnknownInvalidity,
} from './helpers/StockReportQueryHelper'

interface SummaryRow {
    plannedBundles: number | string
    scannedInBundles: number | string
    unknownPlannedBundles: number | string
    unknownScannedBundles: number | string
}

export class GetStockReportSummaryUseCase {
    /**
     * Compare period planning with period Stock In across all batches, not a creation cohort.
     * Eligibility and undo are evaluated at period end; missing invalidation evidence fails closed.
     * Returns an uncapped percentage, or null when no eligible bundles were planned.
     */
    async execute(input: StockReportQueryInput): Promise<StockReportSummary> {
        // Step 1: Validate the period and verify trusted role access before report reads.
        const dto = validateAllOrThrow(StockReportSummaryQuerySchema, input.query)
        await requireStockReportAccess(input.actor)
        const sequelize: Sequelize = DB_PRIMARY.sequelize
        // Step 2: Aggregate planning and scans independently to avoid creation x scan fan-out.
        // No table pagination applies to either population.
        // Batch creation is the planning event even when bundle insertion crosses midnight.
        const rows = await sequelize.query<SummaryRow>(`SELECT
                planned.plannedBundles, scanned.scannedInBundles,
                planned.unknownPlannedBundles, scanned.unknownScannedBundles
            FROM (
                SELECT CAST(COALESCE(SUM(CASE WHEN ${stockReportEligibleAtCutoff} THEN 1 ELSE 0 END), 0) AS CHAR) AS plannedBundles,
                    CAST(COALESCE(SUM(CASE WHEN ${stockReportUnknownInvalidity} THEN 1 ELSE 0 END), 0) AS CHAR) AS unknownPlannedBundles
                FROM tb_qr_batch batch
                JOIN tb_qr_bundle b ON b.QrBatchId = batch.id
                WHERE batch.createdAt >= :startUtc AND batch.createdAt < :endUtc
            ) planned
            CROSS JOIN (
                SELECT CAST(COUNT(DISTINCT CASE WHEN ${stockReportEligibleAtCutoff} THEN b.id END) AS CHAR) AS scannedInBundles,
                    CAST(COUNT(DISTINCT CASE WHEN ${stockReportUnknownInvalidity} THEN b.id END) AS CHAR) AS unknownScannedBundles
                FROM tb_stock_movement m
                JOIN tb_stock_movement_bundle detail ON detail.StockMovementId = m.id
                JOIN tb_qr_bundle b ON b.id = detail.BundleId
                WHERE m.createdAt >= :startUtc AND m.createdAt < :endUtc
                  AND b.createdAt < :endUtc AND ${stockReportNormalInAtCutoff}
            ) scanned`, {
            type: QueryTypes.SELECT,
            replacements: stockReportReplacements(dto),
        })
        // Step 3: Refuse incomplete history rather than returning a misleading zero summary.
        const row = rows[0]
        if (!row || stockReportCount(row.unknownPlannedBundles) > 0 || stockReportCount(row.unknownScannedBundles) > 0) {
            throw internalError()
        }
        // Step 4: Calculate period shortfall, not backlog; older-batch scans may exceed planning.
        const plannedBundles = stockReportCount(row.plannedBundles)
        const scannedInBundles = stockReportCount(row.scannedInBundles)
        return {
            plannedBundles,
            scannedInBundles,
            notScannedBundles: Math.max(plannedBundles - scannedInBundles, 0),
            percentageScanned: plannedBundles === 0 ? null
                : Number((scannedInBundles / plannedBundles * 100).toFixed(STOCK_REPORT.PERCENTAGE_DECIMALS)),
        }
    }
}

export const getStockReportSummaryUseCase = new GetStockReportSummaryUseCase()

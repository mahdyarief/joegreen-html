import type { UserActive } from '../helpers/AuthHelper'
import type { QrBatchItemSummary, QrBatchProgress } from './QrBatch'

/** Controller-supplied auth context; report query input cannot supply a capability. */
export type StockReportActor = Pick<UserActive, 'id' | 'RoleId'>

export interface StockReportQueryInput {
    query: unknown
    actor: StockReportActor
}

/** Independent period populations, not a backlog or a sum of paginated rows. */
export interface StockReportSummary {
    plannedBundles: number
    scannedInBundles: number
    notScannedBundles: number
    /** Uncapped percentage; null when plannedBundles is zero, including periods with scans. */
    percentageScanned: number | null
}

/** Unique eligible bundles and their PCS through the report's end cutoff. */
export interface StockReportStockInProgress extends QrBatchProgress {
    pieces: number
}

/** Original totals plus cutoff eligibility; display identities use current persisted metadata. */
export interface StockReportBatchRecord {
    id: string
    batchCode: string
    Item: QrBatchItemSummary
    /** UTC ISO timestamp, not a local date string. */
    createdAt: string
    totalBundles: number
    totalPieces: number
    validBundles: number
    validPieces: number
    invalidBundles: number
    invalidPieces: number
    stockIn: StockReportStockInProgress
    /** Latest qualifying IN inside the selected period, not all history before its end. */
    lastStockInAt: string | null
}

export interface ListStockReportBatchesResult {
    count: number
    records: StockReportBatchRecord[]
    page: number
    pageSize: number
    pageNum: number
}

import type { StockMovementType } from '../constants/AppConstants'
import type { UserActive } from '../helpers/AuthHelper'

/** Minimal trusted identity required for feature-specific role and actor scope checks. */
export type ScanReportActor = Pick<UserActive, 'id' | 'RoleId'>

/** Authenticated metadata must come from the controller, never from query parameters. */
export interface ScanReportQueryInput {
    query: unknown
    actor: ScanReportActor
}

/** Names-only filter option; current role details belong to history records, not dropdown labels. */
export interface ScanReportUserOption {
    id: string
    fullName: string
}

/** One recorded bundle activity, not a distinct bundle or an entire movement header. */
export interface ScanHistoryRecord {
    activityId: number
    movementId: number
    /** UTC ISO timestamp; the frontend formats it in the request timezone. */
    createdAt: string
    movementType: StockMovementType
    /** Immutable activity quantity from StockMovementBundle.piecesCount, in PCS. */
    piecesCount: number
    /** Current persisted identity; null for unrecorded actors, with a nullable unavailable current role. */
    user: (ScanReportUserOption & { roleName: string | null }) | null
    bundle: {
        id: string
        bundleCode: string
    }
    batch: {
        id: string
        batchCode: string
    }
    item: {
        id: string
        itemCode: string
        name: string
    }
}

/** Activity count and requested page metadata, including empty or beyond-last pages. */
export interface ListScanHistoryResult {
    count: number
    records: ScanHistoryRecord[]
    page: number
    pageSize: number
    pageNum: number
}

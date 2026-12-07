import type {
    StockMovementType,
    StockMovementRefType,
    StockMovementUndoReasonType,
    StockMovementUndoBlockerType,
} from '../constants/AppConstants'
import type { UserActive } from '../helpers/AuthHelper'

export type StockMovementActor = Pick<UserActive, 'id' | 'RoleId'>

export interface StockMovementIdentity {
    id: number
    movementCode: string | null
}

export interface StockMovementUndoBlocker {
    blockedReasonCode: StockMovementUndoBlockerType | null
    blockedReasonMessage: string | null
}

export interface StockMovementUndoPreviewResult {
    movement: StockMovementIdentity & {
        ItemId: string
        movementType: StockMovementType
        qty: number
        refType: StockMovementRefType
        refId: string
        refCode: string
        createdAt: Date | string
        CreatedByAccount: { id: string; fullName: string } | null
    }
    undo: {
        movementType: StockMovementType
        qty: number
        qtyBefore: number
        /** Signed projection; may be negative in a blocked preview. */
        qtyAfter: number
    }
    eligibility: StockMovementUndoBlocker & { canUndo: boolean }
}

export interface UndoStockMovementResult {
    movement: {
        id: number
        movementCode: string
        movementType: StockMovementType
        qty: number
        qtyBefore: number
        qtyAfter: number
    }
    undoOf: { id: number; movementCode: string }
}

export interface BackfillStockMovementCodesResult {
    processedCount: number
}

/** Final list additions; mapping is delivered in A6, not fabricated in Batch 1. */
export interface StockMovementListUndoMetadata {
    movementCode: string | null
    undoOf: StockMovementIdentity | null
    undoneBy: StockMovementIdentity | null
    undoReasonCode: StockMovementUndoReasonType | null
    undoNote: string | null
    actions: { undo: StockMovementUndoBlocker & { canPreview: boolean } }
}

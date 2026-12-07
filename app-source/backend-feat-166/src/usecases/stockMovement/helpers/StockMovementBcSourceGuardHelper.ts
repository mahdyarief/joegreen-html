import type { Transaction } from 'sequelize'
import { badRequest } from '../../../helpers/ErrorHelper'

/**
 * Lock Item then movement and reject compensation or already-undone BC sources.
 * This shared ordering serializes ensure/retry with stock writers and undo of older touching INs.
 * sourceItemId must come from a trusted lookup, not client input; ownership is checked again.
 * For an existing source, callers must acquire the Item lock before snapshot reads and keep
 * the returned locks until their outbox changes commit in the same transaction.
 */
export async function lockActiveStockMovementBcSource(stockMovementId: number, transaction: Transaction, sourceItemId: string) {
    const { StockMovement, Item } = DB_PRIMARY
    // Caller supplies trusted parent identity; validate it again under current locks.
    const item = await Item.findByPk(sourceItemId, {
        attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE,
    })
    if (!item) throw badRequest('StockMovementNotFound')
    const movement = await StockMovement.findByPk(stockMovementId, {
        attributes: ['id', 'ItemId', 'UndoOfStockMovementId'], transaction, lock: transaction.LOCK.UPDATE,
    })
    if (!movement || movement.ItemId !== item.id) throw badRequest('StockMovementNotFound')
    // Compensation identity is already available; no reverse-link lookup is needed to reject it.
    if (movement.UndoOfStockMovementId != null) throw badRequest('StockMovementBcSourceUndone')
    const undoneBy = await StockMovement.findOne({
        // Retry's first snapshot is after Item/movement locks. Stock In owns its new source.
        // Ensure callers must acquire the Item before any pre-existing-source snapshot reads.
        where: { UndoOfStockMovementId: movement.id }, attributes: ['id'], transaction,
    })
    if (undoneBy) throw badRequest('StockMovementBcSourceUndone')
    return movement
}

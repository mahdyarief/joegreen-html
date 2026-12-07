import type { Transaction } from 'sequelize'
import { STOCK_MOVEMENT } from '../../../constants/AppConstants'
import { formatSequenceCode, nextSequenceRange } from '../../../helpers/SequenceHelper'
import { nowSg, toSgDateOnly } from '../../../helpers/TimeHelper'

/**
 * Reserve one monthly sequence range inside the caller's transaction, using APP_TZ.
 * Writers must reuse createdAt for the ledger timestamp to avoid month-boundary drift;
 * backfill supplies the historical timestamp instead. Zero count performs no query.
 * Padding is a minimum width, so sequence values may grow beyond five digits.
 */
export async function allocateStockMovementCodes(
    count: number,
    transaction: Transaction,
    createdAt: Date = nowSg()
): Promise<string[]> {
    if (!Number.isSafeInteger(count) || count < 0) {
        throw new Error('Invalid stock movement code allocation count')
    }
    if (count === 0) return []
    const period = toSgDateOnly(createdAt).slice(0, 7)
    const values = await nextSequenceRange(STOCK_MOVEMENT.SEQUENCE_NAME, period, count, transaction)
    if (values.length !== count || values.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
        throw new Error('Invalid stock movement sequence range')
    }
    return values.map((value) => formatSequenceCode(
        `${STOCK_MOVEMENT.CODE_PREFIX}-${period.slice(2).replace('-', '')}`,
        value,
        STOCK_MOVEMENT.CODE_PAD_LENGTH
    ))
}

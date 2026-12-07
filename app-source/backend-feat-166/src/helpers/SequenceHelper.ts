/**
 * SequenceHelper - Centralized sequence number generator
 * 
 * Features:
 * - Atomic operation using INSERT ON DUPLICATE KEY UPDATE
 * - Race-condition safe (including cold start)
 * - Supports global (never reset) and periodic (yearly/monthly) sequences
 * - Uses LAST_INSERT_ID() for efficient value retrieval
 */
import { Transaction } from 'sequelize'

/**
 * Get the next value for a named sequence
 * 
 * @param sequenceName - Unique identifier for the sequence (e.g., 'customer_registration')
 * @param period - Reset period: '0' for global, 'YYYY' for yearly, 'YYYY-MM' for monthly
 * @param transaction - Active Sequelize transaction (required for atomicity)
 * @returns The next sequence value (starts from 1)
 * 
 * @example
 * // Global sequence (never resets)
 * const value = await nextSequenceValue('customer_registration', '0', transaction)
 * 
 * // Yearly sequence (resets each year)
 * const value = await nextSequenceValue('project_code', '2026', transaction)
 */
export async function nextSequenceValue(
    sequenceName: string,
    period: string,
    transaction: Transaction
): Promise<number> {
    const { sequelize } = DB_PRIMARY

    // Atomic upsert with LAST_INSERT_ID() for value retrieval
    // - If row doesn't exist: INSERT with value = 1
    // - If row exists: UPDATE with value = value + 1
    // - LAST_INSERT_ID() captures the new value in both cases
    await sequelize.query(
        `INSERT INTO tb_sequence (name, period, currentValue) 
         VALUES (:name, :period, LAST_INSERT_ID(1))
         ON DUPLICATE KEY UPDATE currentValue = LAST_INSERT_ID(currentValue + 1)`,
        {
            replacements: { name: sequenceName, period },
            transaction,
        }
    )

    // Retrieve the value set by LAST_INSERT_ID()
    // This is connection-specific, so it's safe for concurrent access
    const [[result]]: any = await sequelize.query(
        `SELECT LAST_INSERT_ID() as seq`,
        { transaction }
    )

    return Number(result.seq)
}

/**
 * Reserve a range of sequence values in one atomic operation.
 *
 * - Uses LAST_INSERT_ID() to fetch the ending value safely.
 * - Returns a contiguous, ascending range.
 *
 * @param sequenceName - Unique identifier for the sequence
 * @param period - Reset period: '0' for global, 'YYYY' for yearly, 'YYYY-MM' for monthly
 * @param count - Number of values to reserve (must be >= 1)
 * @param transaction - Active Sequelize transaction (required for atomicity)
 * @returns Array of reserved sequence values in ascending order (length = count)
 *
 * @example
 * // Reserve 3 values for a monthly sequence
 * const values = await nextSequenceRange('order_code', '2026-01', 3, transaction)
 * // -> [1, 2, 3]
 */
export async function nextSequenceRange(
    sequenceName: string,
    period: string,
    count: number,
    transaction: Transaction
): Promise<number[]> {
    if (count <= 0) {
        return []
    }

    const { sequelize } = DB_PRIMARY

    await sequelize.query(
        `INSERT INTO tb_sequence (name, period, currentValue)
         VALUES (:name, :period, LAST_INSERT_ID(:count))
         ON DUPLICATE KEY UPDATE currentValue = LAST_INSERT_ID(currentValue + :count)`,
        {
            replacements: { name: sequenceName, period, count },
            transaction,
        }
    )

    const [[result]]: any = await sequelize.query(
        `SELECT LAST_INSERT_ID() as seq`,
        { transaction }
    )

    const end = Number(result.seq)
    const start = end - count + 1
    const values: number[] = []
    for (let i = start; i <= end; i += 1) {
        values.push(i)
    }

    return values
}

/**
 * Reserve a range whose first cold-start value is controlled by the caller.
 *
 * Use this for external system identifiers that need environment-scoped ranges.
 * When the sequence row is missing, the row is initialized at
 * `initialCurrentValue` and the reserved range starts at `initialCurrentValue + 1`.
 */
export async function nextSequenceRangeFrom(
    sequenceName: string,
    period: string,
    count: number,
    initialCurrentValue: number,
    transaction: Transaction
): Promise<number[]> {
    if (count <= 0) {
        return []
    }

    const { sequelize } = DB_PRIMARY
    const initialEndValue = initialCurrentValue + count

    await sequelize.query(
        `INSERT INTO tb_sequence (name, period, currentValue)
         VALUES (:name, :period, LAST_INSERT_ID(:initialEndValue))
         ON DUPLICATE KEY UPDATE currentValue = LAST_INSERT_ID(currentValue + :count)`,
        {
            replacements: { name: sequenceName, period, count, initialEndValue },
            transaction,
        }
    )

    const [[result]]: any = await sequelize.query(
        `SELECT LAST_INSERT_ID() as seq`,
        { transaction }
    )

    const end = Number(result.seq)
    const start = end - count + 1
    const values: number[] = []
    for (let i = start; i <= end; i += 1) {
        values.push(i)
    }

    return values
}

/**
 * Format a sequence value with prefix and padding
 * 
 * @param prefix - Code prefix (e.g., 'CUST', 'PRJ')
 * @param value - Numeric sequence value
 * @param padLength - Number of digits to pad to
 * @param separator - Optional separator between prefix and number (default: '-')
 * @returns Formatted code string
 * 
 * @example
 * formatSequenceCode('CUST', 1, 4)        // → 'CUST-0001'
 * formatSequenceCode('2', 1, 7, '')       // → '20000001'
 * formatSequenceCode('PRJ', 1, 4, '-2026-') // → 'PRJ-2026-0001'
 */
export function formatSequenceCode(
    prefix: string,
    value: number,
    padLength: number,
    separator: string = '-'
): string {
    const paddedValue = String(value).padStart(padLength, '0')
    return `${prefix}${separator}${paddedValue}`
}

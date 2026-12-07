/**
 * GenerateProjectCodeUseCase - Generate unique project code
 * Format: PRJ-YYYY-NNNN (e.g., PRJ-2026-0001)
 * Uses centralized SequenceHelper with yearly reset
 *
 * Legacy helper only. Project create/update currently uses manual project codes.
 */
import { Transaction } from 'sequelize'
import { PROJECT } from '../../constants/AppConstants'
import { nextSequenceValue } from '../../helpers/SequenceHelper'
import { nowSg } from '../../helpers/TimeHelper'

export class GenerateProjectCodeUseCase {
    /**
     * Generate next project code within a transaction
     * @param transaction - Active Sequelize transaction (required for atomicity)
     * @returns Project code in format: PRJ-2026-0001
     */
    async execute(transaction: Transaction): Promise<string> {
        const currentYear = nowSg().getFullYear()
        const period = String(currentYear) // e.g., '2026'

        const value = await nextSequenceValue(
            PROJECT.SEQUENCE_NAME,
            period,
            transaction
        )

        // Format: PRJ-2026-0001
        const paddedNumber = String(value).padStart(PROJECT.CODE_PAD_LENGTH, '0')
        return `${PROJECT.CODE_PREFIX}-${currentYear}-${paddedNumber}`
    }
}

// Singleton export
export const generateProjectCodeUseCase = new GenerateProjectCodeUseCase()

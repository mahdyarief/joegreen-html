/**
 * GenerateRegistrationNumberUseCase - Generate unique customer registration number
 * Uses centralized SequenceHelper for race-condition safe generation
 * Global sequence (never reset) - uses period = '0'
 */
import { Transaction } from 'sequelize'
import { CUSTOMER } from '../../constants/AppConstants'
import { nextSequenceValue, formatSequenceCode } from '../../helpers/SequenceHelper'

const GLOBAL_PERIOD = '0'

export class GenerateRegistrationNumberUseCase {
    /**
     * Generate next registration number within a transaction
     * @param transaction - Active Sequelize transaction (required for atomicity)
     * @returns Registration number in format: CUST-0001
     */
    async execute(transaction: Transaction): Promise<string> {
        const value = await nextSequenceValue(
            CUSTOMER.SEQUENCE_NAME,
            GLOBAL_PERIOD,
            transaction
        )

        // Format: CUST-0001
        return formatSequenceCode(
            CUSTOMER.REGISTRATION_PREFIX,
            value,
            CUSTOMER.REGISTRATION_PAD_LENGTH
        )
    }
}

// Singleton export
export const generateRegistrationNumberUseCase = new GenerateRegistrationNumberUseCase()

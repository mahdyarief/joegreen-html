/**
 * GenerateOrderCodeUseCase - Generate unique order code
 * Uses centralized SequenceHelper for race-condition safe generation
 * Monthly sequence scoped per project - uses period = 'YYYY-MM'
 *
 * Format: ProjectCode/yyyy/mm/000001
 * Example: CODEZERO/2026/05/000001
 */
import { Transaction } from 'sequelize'
import { ORDER } from '../../constants/AppConstants'
import { nextSequenceRange, nextSequenceValue } from '../../helpers/SequenceHelper'
import { nowSg } from '../../helpers/TimeHelper'

interface GenerateOrderCodeParams {
    projectId: string
    projectCode: string
    transaction: Transaction
}

interface GenerateOrderCodeBatchParams extends GenerateOrderCodeParams {
    count: number
}

/**
 * Build sequence name for project-scoped order codes.
 *
 * Kept short because tb_sequence.name is VARCHAR(50):
 * "order_code:" + UUID(36) = 47 characters.
 */
export const buildOrderSequenceName = (projectId: string): string =>
    `${ORDER.SEQUENCE_NAME}:${projectId}`

/**
 * Build order code using the PL-173 format.
 */
export const buildOrderCode = (
    projectCode: string,
    now: Date,
    sequence: number
): string => {
    const year = String(now.getFullYear())
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const paddedSequence = String(sequence).padStart(ORDER.CODE_PAD_LENGTH, '0')
    return `${projectCode}/${year}/${month}/${paddedSequence}`
}

export class GenerateOrderCodeUseCase {
    /**
     * Generate next order code within a transaction
     * @param params - Project context and active Sequelize transaction
     * @returns Order code in format: ProjectCode/yyyy/mm/000001
     */
    async execute(params: GenerateOrderCodeParams): Promise<string> {
        const { projectId, projectCode, transaction } = params
        const now = nowSg()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const period = `${now.getFullYear()}-${month}` // YYYY-MM for sequence key

        const seq = await nextSequenceValue(
            buildOrderSequenceName(projectId),
            period,
            transaction
        )

        return buildOrderCode(projectCode, now, seq)
    }

    /**
     * Generate multiple order codes within a transaction.
     *
     * @param params - Count, project context, and active Sequelize transaction
     * @returns Array of order codes in ascending sequence order
     */
    async executeBatch(params: GenerateOrderCodeBatchParams): Promise<string[]> {
        const { count, projectId, projectCode, transaction } = params
        if (count <= 0) {
            return []
        }

        const now = nowSg()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const period = `${now.getFullYear()}-${month}` // YYYY-MM for sequence key

        const seqs = await nextSequenceRange(
            buildOrderSequenceName(projectId),
            period,
            count,
            transaction
        )

        return seqs.map((seq) => buildOrderCode(projectCode, now, seq))
    }
}

// Singleton export
export const generateOrderCodeUseCase = new GenerateOrderCodeUseCase()

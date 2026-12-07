/**
 * SequenceHelper Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { nextSequenceValue, nextSequenceRange } from '../../../src/helpers/SequenceHelper'
import { cleanTablesAndReseed } from '../../setup'

const insertSequenceRow = async (name: string, period: string, value: number) => {
    const { sequelize } = (global as any).DB_PRIMARY
    await sequelize.query(
        'INSERT INTO tb_sequence (name, period, currentValue) VALUES (:name, :period, :value)',
        { replacements: { name, period, value }, raw: true }
    )
}

describe('SequenceHelper (integration)', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_sequence')
    })

    it('should increment sequence value atomically', async () => {
        const { sequelize } = (global as any).DB_PRIMARY

        const result = await sequelize.transaction(async (transaction) => {
            const first = await nextSequenceValue('test_sequence', '0', transaction)
            const second = await nextSequenceValue('test_sequence', '0', transaction)
            return { first, second }
        })

        expect(result.first).toBe(1)
        expect(result.second).toBe(2)
    })

    it('should reserve a contiguous sequence range', async () => {
        const { sequelize } = (global as any).DB_PRIMARY

        const result = await sequelize.transaction(async (transaction) => {
            return nextSequenceRange('range_sequence', '2026-01', 3, transaction)
        })

        expect(result).toEqual([1, 2, 3])
    })

    it('should continue from existing value when reserving range', async () => {
        await insertSequenceRow('range_sequence', '0', 5)

        const { sequelize } = (global as any).DB_PRIMARY
        const result = await sequelize.transaction(async (transaction) => {
            return nextSequenceRange('range_sequence', '0', 2, transaction)
        })

        expect(result).toEqual([6, 7])
    })
})

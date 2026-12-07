/**
 * GenerateOrderCode integration tests.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
    buildOrderSequenceName,
    generateOrderCodeUseCase,
} from '../../../../src/usecases/order/GenerateOrderCodeUseCase'
import { cleanTablesAndReseed } from '../../../setup'

describe('GenerateOrderCodeUseCase', () => {
    const projectAId = '01947b99-aaaa-7890-a1b2-c3d4e5f67890'
    const projectBId = '01947b99-bbbb-7890-a1b2-c3d4e5f67890'

    beforeEach(async () => {
        vi.setSystemTime(new Date('2026-01-19'))
        await cleanTablesAndReseed('tb_sequence')
    })

    it('should generate order code in ProjectCode/yyyy/mm/000001 format', async () => {
        const { sequelize } = (global as any).DB_PRIMARY

        const code = await sequelize.transaction((transaction: any) =>
            generateOrderCodeUseCase.execute({
                projectId: projectAId,
                projectCode: 'CODEZERO',
                transaction,
            })
        )

        expect(code).toBe('CODEZERO/2026/01/000001')
    })

    it('should increment sequence per project per month', async () => {
        const { sequelize } = (global as any).DB_PRIMARY

        const [a1, a2, b1] = await sequelize.transaction(async (transaction: any) => {
            const firstA = await generateOrderCodeUseCase.execute({
                projectId: projectAId,
                projectCode: 'PROJA',
                transaction,
            })
            const secondA = await generateOrderCodeUseCase.execute({
                projectId: projectAId,
                projectCode: 'PROJA',
                transaction,
            })
            const firstB = await generateOrderCodeUseCase.execute({
                projectId: projectBId,
                projectCode: 'PROJB',
                transaction,
            })
            return [firstA, secondA, firstB]
        })

        expect(a1).toBe('PROJA/2026/01/000001')
        expect(a2).toBe('PROJA/2026/01/000002')
        expect(b1).toBe('PROJB/2026/01/000001')
    })

    it('should reset sequence for a new month within the same project', async () => {
        const { sequelize } = (global as any).DB_PRIMARY

        const januaryCode = await sequelize.transaction((transaction: any) =>
            generateOrderCodeUseCase.execute({
                projectId: projectAId,
                projectCode: 'PROJA',
                transaction,
            })
        )

        vi.setSystemTime(new Date('2026-02-01'))

        const februaryCode = await sequelize.transaction((transaction: any) =>
            generateOrderCodeUseCase.execute({
                projectId: projectAId,
                projectCode: 'PROJA',
                transaction,
            })
        )

        expect(januaryCode).toBe('PROJA/2026/01/000001')
        expect(februaryCode).toBe('PROJA/2026/02/000001')
    })

    it('should use a sequence name that fits tb_sequence.name length', () => {
        expect(buildOrderSequenceName(projectAId)).toBe(`order_code:${projectAId}`)
        expect(buildOrderSequenceName(projectAId).length).toBeLessThanOrEqual(50)
    })
})

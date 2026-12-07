/**
 * PatchDeliveryBlackoutUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { patchDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/PatchDeliveryBlackoutUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('PatchDeliveryBlackout', () => {
        const seedBlackout = (overrides: Partial<{
            type: 'HOLIDAY' | 'OPERATIONAL'
            startDate: string
            endDate: string
            reason?: string
            status: 'ACTIVE' | 'INACTIVE'
        }> = {}) =>
            createDeliveryBlackoutUseCase.execute({
                type: 'HOLIDAY',
                startDate: '2026-01-01',
                endDate: '2026-01-03',
                status: 'ACTIVE',
                ...overrides,
            })

        it('should update status only and keep other fields', async () => {
            const created = await seedBlackout({
                type: 'OPERATIONAL',
                startDate: '2026-02-10',
                endDate: '2026-02-12',
                reason: 'Maintenance',
            })

            await patchDeliveryBlackoutUseCase.execute({ id: created.id }, {
                status: 'INACTIVE',
            })

            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            const updated = await DeliveryBlackout.findByPk(created.id)
            expect(updated.status).toBe('INACTIVE')
            expect(updated.type).toBe('OPERATIONAL')
            expect(updated.startDate).toBe('2026-02-10')
            expect(updated.endDate).toBe('2026-02-12')
            expect(updated.reason).toBe('Maintenance')
        })

        it('should patch date range', async () => {
            const created = await seedBlackout()

            await patchDeliveryBlackoutUseCase.execute({ id: created.id }, {
                startDate: '2026-01-02',
                endDate: '2026-01-04',
            })

            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            const updated = await DeliveryBlackout.findByPk(created.id)
            expect(updated.startDate).toBe('2026-01-02')
            expect(updated.endDate).toBe('2026-01-04')
        })

        it('should reject invalid date range after merge', async () => {
            const created = await seedBlackout({
                startDate: '2026-01-05',
                endDate: '2026-01-06',
            })

            await expect(
                patchDeliveryBlackoutUseCase.execute({ id: created.id }, {
                    endDate: '2026-01-01',
                })
            ).rejects.toThrow()
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                patchDeliveryBlackoutUseCase.execute({ id: 999999 }, { status: 'ACTIVE' })
            ).rejects.toThrow()
        })
    })
})

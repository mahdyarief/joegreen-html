/**
 * UpdateDeliveryBlackoutUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { updateDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/UpdateDeliveryBlackoutUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('UpdateDeliveryBlackout', () => {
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

        it('should update blackout fields', async () => {
            const created = await seedBlackout({
                reason: 'Public holiday',
            })

            const result = await updateDeliveryBlackoutUseCase.execute({ id: created.id }, {
                type: 'OPERATIONAL',
                startDate: '2026-02-01',
                endDate: '2026-02-02',
                reason: 'Maintenance',
                status: 'INACTIVE',
            })

            expect(result.id).toBe(created.id)

            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            const updated = await DeliveryBlackout.findByPk(created.id)
            expect(updated.type).toBe('OPERATIONAL')
            expect(updated.startDate).toBe('2026-02-01')
            expect(updated.endDate).toBe('2026-02-02')
            expect(updated.reason).toBe('Maintenance')
            expect(updated.status).toBe('INACTIVE')
        })

        it('should reject invalid date range', async () => {
            const created = await seedBlackout()

            await expect(
                updateDeliveryBlackoutUseCase.execute({ id: created.id }, {
                    type: 'HOLIDAY',
                    startDate: '2026-01-10',
                    endDate: '2026-01-01',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                updateDeliveryBlackoutUseCase.execute({ id: 999999 }, {
                    type: 'HOLIDAY',
                    startDate: '2026-01-01',
                    endDate: '2026-01-02',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })
})

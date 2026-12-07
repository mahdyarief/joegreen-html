/**
 * CreateDeliveryBlackoutUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('CreateDeliveryBlackout', () => {
        const createBlackout = (overrides: Partial<{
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

        it('should create a blackout date range', async () => {
            const result = await createBlackout({
                reason: 'Public holiday',
            })

            expect(result.id).toBeDefined()
            expect(typeof result.id).toBe('number')

            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            const created = await DeliveryBlackout.findByPk(result.id)

            expect(created).toBeTruthy()
            expect(created.type).toBe('HOLIDAY')
            expect(created.startDate).toBe('2026-01-01')
            expect(created.endDate).toBe('2026-01-03')
            expect(created.reason).toBe('Public holiday')
            expect(created.status).toBe('ACTIVE')
        })

        it('should reject invalid date range', async () => {
            await expect(
                createBlackout({
                    startDate: '2026-01-10',
                    endDate: '2026-01-01',
                })
            ).rejects.toThrow()
        })

        it('should reject invalid type', async () => {
            await expect(
                createDeliveryBlackoutUseCase.execute({
                    type: 'MAINTENANCE',
                    startDate: '2026-01-01',
                    endDate: '2026-01-02',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })
})

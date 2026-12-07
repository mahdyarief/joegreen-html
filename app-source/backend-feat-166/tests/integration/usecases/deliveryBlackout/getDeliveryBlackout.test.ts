/**
 * GetDeliveryBlackoutUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { getDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/GetDeliveryBlackoutUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('GetDeliveryBlackout', () => {
        const createBlackout = () =>
            createDeliveryBlackoutUseCase.execute({
                type: 'HOLIDAY',
                startDate: '2026-01-01',
                endDate: '2026-01-03',
                reason: 'Public holiday',
                status: 'ACTIVE',
            })

        it('should get blackout by id', async () => {
            const created = await createBlackout()

            const result = await getDeliveryBlackoutUseCase.execute({ id: created.id })

            expect(result.id).toBe(created.id)
            expect(result.type).toBe('HOLIDAY')
            expect(result.startDate).toBe('2026-01-01')
            expect(result.endDate).toBe('2026-01-03')
            expect(result.status).toBe('ACTIVE')
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                getDeliveryBlackoutUseCase.execute({ id: 999999 })
            ).rejects.toThrow()
        })
    })
})

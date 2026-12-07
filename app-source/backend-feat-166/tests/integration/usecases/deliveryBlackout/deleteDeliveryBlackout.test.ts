/**
 * DeleteDeliveryBlackoutUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { deleteDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/DeleteDeliveryBlackoutUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('DeleteDeliveryBlackout', () => {
        const createBlackout = () =>
            createDeliveryBlackoutUseCase.execute({
                type: 'HOLIDAY',
                startDate: '2026-01-01',
                endDate: '2026-01-03',
                status: 'ACTIVE',
            })

        it('should delete blackout by id', async () => {
            const created = await createBlackout()

            await deleteDeliveryBlackoutUseCase.execute({ id: created.id })

            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            const deleted = await DeliveryBlackout.findByPk(created.id)
            expect(deleted).toBeNull()
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                deleteDeliveryBlackoutUseCase.execute({ id: 999999 })
            ).rejects.toThrow()
        })
    })
})

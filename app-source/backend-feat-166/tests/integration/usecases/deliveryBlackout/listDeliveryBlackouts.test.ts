/**
 * ListDeliveryBlackoutsUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { listDeliveryBlackoutsUseCase } from '../../../../src/usecases/deliveryBlackout/ListDeliveryBlackoutsUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'

describe('DeliveryBlackout', () => {
    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout')
    })

    describe('ListDeliveryBlackouts', () => {
        const seedBlackout = (overrides: Partial<{
            type: 'HOLIDAY' | 'OPERATIONAL'
            startDate: string
            endDate: string
            status: 'ACTIVE' | 'INACTIVE'
        }> = {}) =>
            createDeliveryBlackoutUseCase.execute({
                type: 'HOLIDAY',
                startDate: '2026-01-01',
                endDate: '2026-01-03',
                status: 'ACTIVE',
                ...overrides,
            })

        it('should list blackouts with pagination', async () => {
            await seedBlackout()
            await seedBlackout({
                type: 'OPERATIONAL',
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({ page: 1, pageSize: 10 })

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)
            expect(result.page).toBe(1)
            expect(result.pageSize).toBe(10)
            expect(result.pageNum).toBe(1)
        })

        it('should filter by status', async () => {
            await seedBlackout()
            await seedBlackout({
                startDate: '2026-03-01',
                endDate: '2026-03-02',
                status: 'INACTIVE',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({ status: 'ACTIVE' })

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('ACTIVE')
        })

        it('should filter by type', async () => {
            await seedBlackout()
            await seedBlackout({
                type: 'OPERATIONAL',
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({ type: 'OPERATIONAL' })

            expect(result.count).toBe(1)
            expect(result.records[0].type).toBe('OPERATIONAL')
        })

        it('should filter by date overlap', async () => {
            await seedBlackout({
                endDate: '2026-01-05',
            })
            await seedBlackout({
                startDate: '2026-02-01',
                endDate: '2026-02-03',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({
                startDate: '2026-01-03',
                endDate: '2026-01-10',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].startDate).toBe('2026-01-01')
        })

        it('should filter by startDate only', async () => {
            await seedBlackout({
                endDate: '2026-01-05',
            })
            await seedBlackout({
                startDate: '2026-02-01',
                endDate: '2026-02-03',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({ startDate: '2026-01-03' })

            expect(result.count).toBe(2)
            expect(result.records[0].startDate).toBe('2026-01-01')
        })

        it('should filter by endDate only', async () => {
            await seedBlackout({
                endDate: '2026-01-05',
            })
            await seedBlackout({
                startDate: '2026-02-01',
                endDate: '2026-02-03',
            })

            const result = await listDeliveryBlackoutsUseCase.execute({ endDate: '2026-01-02' })

            expect(result.count).toBe(1)
            expect(result.records[0].startDate).toBe('2026-01-01')
        })
    })
})

/**
 * GetOrderConfigUseCase Integration Tests
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getOrderConfigUseCase } from '../../../../src/usecases/order/GetOrderConfigUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { createDeliveryBlackoutUseCase } from '../../../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { cleanTables } from '../../../setup'
import { SYSTEM_SETTING } from '../../../../src/constants/AppConstants'

// Ensure business TZ is SG for predictable results
vi.mock('../../../../src/config/AllConfig', () => ({
    default: {
        env: {
            APP_TZ: 'Asia/Singapore',
        },
    },
}))

describe('Order', () => {
    const seedLeadTimeDays = async (value: string, status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE') => {
        await createSystemSettingUseCase.execute({
            key: SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
            value,
            valueType: 'INT',
            status,
        })
    }

    const seedBlackoutValidation = async (value: string, status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE') => {
        await createSystemSettingUseCase.execute({
            key: SYSTEM_SETTING.KEY.DELIVERY_BLACKOUT_VALIDATION_ENABLED,
            value,
            valueType: 'BOOL',
            status,
        })
    }

    const seedBlackout = async (params: {
        type: 'HOLIDAY' | 'OPERATIONAL'
        startDate: string
        endDate: string
        reason: string
    }) => {
        await createDeliveryBlackoutUseCase.execute({
            type: params.type,
            startDate: params.startDate,
            endDate: params.endDate,
            reason: params.reason,
            status: 'ACTIVE',
        })
    }

    beforeEach(async () => {
        await cleanTables('tb_delivery_blackout', 'tb_system_setting')
    })

    describe('GetOrderConfig', () => {
        it('should return config with lead time and blackout ranges', async () => {
            // Today (from tests/setup.ts) is 2026-01-19
            await seedLeadTimeDays('1')
            await seedBlackoutValidation('true')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-20',
                endDate: '2026-01-20',
                reason: 'Holiday',
            })

            const result = await getOrderConfigUseCase.execute()

            expect(result.timezone).toBe('Asia/Singapore')
            expect(result.leadTimeDays).toBe(1)
            expect(result.deliveryLeadTimeDays).toBe(1)
            expect(result.collectionLeadTimeDays).toBe(0)
            // lead time = 1 -> 2026-01-20, but blackout -> earliest should skip to 2026-01-21
            expect(result.earliestDeliveryDate).toBe('2026-01-21')
            // collection lead time default = 0 -> today, not in blackout
            expect(result.earliestCollectionDate).toBe('2026-01-19')
            expect(result.BlackoutDates.length).toBe(1)
            expect(result.BlackoutDates[0].startDate).toBe('2026-01-20')
        })

        it('should default leadTimeDays to 0 when setting missing', async () => {
            const result = await getOrderConfigUseCase.execute()
            expect(result.leadTimeDays).toBe(0)
            expect(result.deliveryLeadTimeDays).toBe(0)
            expect(result.collectionLeadTimeDays).toBe(0)
            expect(result.earliestDeliveryDate).toBe('2026-01-19')
            expect(result.earliestCollectionDate).toBe('2026-01-19')
        })

        it('should return timezone and currentDateBusiness', async () => {
            const result = await getOrderConfigUseCase.execute()
            expect(result.timezone).toBe('Asia/Singapore')
            expect(typeof result.currentDateBusiness).toBe('string')
            expect(result.currentDateBusiness.length).toBeGreaterThan(0)
        })

        it('should set earliestDeliveryDate to today when leadTime=0 and no blackout', async () => {
            // Today is 2026-01-19
            await seedLeadTimeDays('0')

            const result = await getOrderConfigUseCase.execute()
            expect(result.earliestDeliveryDate).toBe('2026-01-19')
            expect(result.earliestCollectionDate).toBe('2026-01-19')
            expect(result.BlackoutDates.length).toBe(0)
        })

        it('should compute earliestCollectionDate using collection lead time and blackout', async () => {
            await createSystemSettingUseCase.execute({
                key: SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
                value: '0',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS,
                value: '2',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: SYSTEM_SETTING.KEY.DELIVERY_BLACKOUT_VALIDATION_ENABLED,
                value: 'true',
                valueType: 'BOOL',
                status: 'ACTIVE',
            })

            // today 2026-01-19 + 2 days => 2026-01-21, then skip blackout to 2026-01-22
            await createDeliveryBlackoutUseCase.execute({
                type: 'HOLIDAY',
                startDate: '2026-01-21',
                endDate: '2026-01-21',
                reason: 'Collection blackout',
                status: 'ACTIVE',
            })

            const result = await getOrderConfigUseCase.execute()
            expect(result.collectionLeadTimeDays).toBe(2)
            expect(result.earliestCollectionDate).toBe('2026-01-22')
            expect(result.earliestDeliveryDate).toBe('2026-01-19')
        })

        it('should ignore blackout when blackout validation is disabled', async () => {
            await seedLeadTimeDays('1')
            await seedBlackoutValidation('true', 'INACTIVE')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-20',
                endDate: '2026-01-20',
                reason: 'Holiday',
            })

            const result = await getOrderConfigUseCase.execute()
            // lead time = 1 -> 2026-01-20, blackout ignored (disabled)
            expect(result.earliestDeliveryDate).toBe('2026-01-20')
            expect(result.BlackoutDates.length).toBe(0)
        })

        it('should skip blackout range spanning multiple days', async () => {
            await seedLeadTimeDays('1')
            await seedBlackoutValidation('true')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-20',
                endDate: '2026-01-22',
                reason: 'Long holiday',
            })

            const result = await getOrderConfigUseCase.execute()
            // lead time = 1 -> 2026-01-20 (blackout) -> skip to 2026-01-23
            expect(result.earliestDeliveryDate).toBe('2026-01-23')
        })

        it('should ignore blackout ranges that already ended', async () => {
            await seedLeadTimeDays('0')
            await seedBlackoutValidation('true')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-10',
                endDate: '2026-01-12',
                reason: 'Past holiday',
            })

            const result = await getOrderConfigUseCase.execute()
            // Past blackout should not affect earliest date
            expect(result.earliestDeliveryDate).toBe('2026-01-19')
            expect(result.BlackoutDates.length).toBe(0)
        })

        it('should skip consecutive blackout ranges', async () => {
            await seedLeadTimeDays('1')
            await seedBlackoutValidation('true')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-20',
                endDate: '2026-01-21',
                reason: 'Holiday A',
            })
            await seedBlackout({
                type: 'OPERATIONAL',
                startDate: '2026-01-22',
                endDate: '2026-01-23',
                reason: 'Maintenance',
            })

            const result = await getOrderConfigUseCase.execute()
            // lead time = 1 -> 2026-01-20 (blackout) -> skip to 2026-01-24
            expect(result.earliestDeliveryDate).toBe('2026-01-24')
        })

        it('should stop advancing after guard limit when blackout is very long', async () => {
            await seedLeadTimeDays('0')
            await seedBlackoutValidation('true')
            await seedBlackout({
                type: 'HOLIDAY',
                startDate: '2026-01-01',
                endDate: '2027-12-31',
                reason: 'Long blackout',
            })

            const result = await getOrderConfigUseCase.execute()

            // earliestDeliveryDate stays within blackout after guard break
            expect(result.earliestDeliveryDate).toBe('2027-01-20')
        })
    })
})

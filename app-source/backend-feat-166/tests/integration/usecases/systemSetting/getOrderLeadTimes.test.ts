/**
 * GetOrderLeadTimesUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { getOrderLeadTimesUseCase } from '../../../../src/usecases/systemSetting/GetOrderLeadTimesUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { SYSTEM_SETTING } from '../../../../src/constants/AppConstants'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('GetOrderLeadTimes', () => {
        it('should return empty array when lead time settings are missing', async () => {
            const result = await getOrderLeadTimesUseCase.execute()

            expect(result).toEqual([])
        })

        it('should return system setting records for order lead times', async () => {
            await createSystemSettingUseCase.execute({
                key: SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS,
                value: '2',
                valueType: 'INT',
                status: 'ACTIVE',
            })

            const result = await getOrderLeadTimesUseCase.execute()

            expect(result.length).toBe(2)
            expect(result[0].key).toBe(SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS)
            expect(result[0].value).toBe('7')
            expect(result[0].valueType).toBe(SYSTEM_SETTING.VALUE_TYPE.INT)
            expect(result[1].key).toBe(SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS)
            expect(result[1].value).toBe('2')
            expect(result[1].valueType).toBe(SYSTEM_SETTING.VALUE_TYPE.INT)
        })
    })
})

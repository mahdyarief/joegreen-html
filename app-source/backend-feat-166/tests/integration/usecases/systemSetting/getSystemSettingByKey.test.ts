/**
 * GetSystemSettingByKeyUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { getSystemSettingByKeyUseCase } from '../../../../src/usecases/systemSetting/GetSystemSettingByKeyUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('GetSystemSettingByKey', () => {
        it('should get setting by key', async () => {
            await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })

            const result = await getSystemSettingByKeyUseCase.execute({ key: 'delivery.leadTimeDays' })

            expect(result.key).toBe('delivery.leadTimeDays')
            expect(result.value).toBe('7')
            expect(result.valueType).toBe('INT')
            expect(result.status).toBe('ACTIVE')
        })

        it('should throw error for non-existent key', async () => {
            await expect(
                getSystemSettingByKeyUseCase.execute({ key: 'non.existent.key' })
            ).rejects.toThrow()
        })
    })
})

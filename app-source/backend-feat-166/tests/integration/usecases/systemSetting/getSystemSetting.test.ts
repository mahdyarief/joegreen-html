/**
 * GetSystemSettingUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { getSystemSettingUseCase } from '../../../../src/usecases/systemSetting/GetSystemSettingUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('GetSystemSetting', () => {
        it('should get setting by id', async () => {
            const created = await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })

            const result = await getSystemSettingUseCase.execute({ id: created.id })

            expect(result.id).toBe(created.id)
            expect(result.key).toBe('delivery.leadTimeDays')
            expect(result.value).toBe('7')
            expect(result.valueType).toBe('INT')
            expect(result.status).toBe('ACTIVE')
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                getSystemSettingUseCase.execute({ id: 999999 })
            ).rejects.toThrow()
        })
    })
})

/**
 * UpdateSystemSettingUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { updateSystemSettingUseCase } from '../../../../src/usecases/systemSetting/UpdateSystemSettingUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('UpdateSystemSetting', () => {
        it('should update setting fields', async () => {
            const created = await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
                description: 'Minimum lead time days',
            })

            const result = await updateSystemSettingUseCase.execute({ id: created.id }, {
                key: 'delivery.leadTimeDays',
                value: '10',
                valueType: 'INT',
                status: 'ACTIVE',
                description: 'Updated lead time days',
            })

            expect(result.id).toBe(created.id)

            const { SystemSetting } = (global as any).DB_PRIMARY
            const updated = await SystemSetting.findByPk(created.id)
            expect(updated.value).toBe('10')
            expect(updated.description).toBe('Updated lead time days')
        })

        it('should reject duplicate key', async () => {
            const first = await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: 'delivery.blackoutValidationEnabled',
                value: 'true',
                valueType: 'BOOL',
                status: 'ACTIVE',
            })

            await expect(
                updateSystemSettingUseCase.execute({ id: first.id }, {
                    key: 'delivery.blackoutValidationEnabled',
                    value: 'false',
                    valueType: 'BOOL',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                updateSystemSettingUseCase.execute({ id: 999999 }, {
                    key: 'delivery.leadTimeDays',
                    value: '7',
                    valueType: 'INT',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })
})

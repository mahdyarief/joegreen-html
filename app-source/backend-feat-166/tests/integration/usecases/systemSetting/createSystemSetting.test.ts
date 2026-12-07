/**
 * CreateSystemSettingUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('CreateSystemSetting', () => {
        it('should create a new system setting', async () => {
            const result = await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
                description: 'Minimum lead time days',
            })

            expect(result.id).toBeDefined()
            expect(typeof result.id).toBe('number')

            const { SystemSetting } = (global as any).DB_PRIMARY
            const created = await SystemSetting.findByPk(result.id)

            expect(created).toBeTruthy()
            expect(created.key).toBe('delivery.leadTimeDays')
            expect(created.value).toBe('7')
            expect(created.valueType).toBe('INT')
            expect(created.status).toBe('ACTIVE')
            expect(created.description).toBe('Minimum lead time days')
        })

        it('should reject duplicate key', async () => {
            await createSystemSettingUseCase.execute({
                key: 'delivery.blackoutValidationEnabled',
                value: 'true',
                valueType: 'BOOL',
                status: 'ACTIVE',
            })

            await expect(
                createSystemSettingUseCase.execute({
                    key: 'delivery.blackoutValidationEnabled',
                    value: 'false',
                    valueType: 'BOOL',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })

        it('should reject invalid valueType', async () => {
            await expect(
                createSystemSettingUseCase.execute({
                    key: 'delivery.leadTimeDays',
                    value: '7',
                    valueType: 'NUMBER',
                    status: 'ACTIVE',
                })
            ).rejects.toThrow()
        })
    })
})

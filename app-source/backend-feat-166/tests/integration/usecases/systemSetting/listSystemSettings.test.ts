/**
 * ListSystemSettingsUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { listSystemSettingsUseCase } from '../../../../src/usecases/systemSetting/ListSystemSettingsUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('ListSystemSettings', () => {
        it('should list settings with pagination', async () => {
            await createSystemSettingUseCase.execute({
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

            const result = await listSystemSettingsUseCase.execute({ page: 1, pageSize: 10 })

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)
            expect(result.page).toBe(1)
            expect(result.pageSize).toBe(10)
            expect(result.pageNum).toBe(1)
        })

        it('should filter by status', async () => {
            await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: 'feature.flag',
                value: 'false',
                valueType: 'BOOL',
                status: 'INACTIVE',
            })

            const result = await listSystemSettingsUseCase.execute({ status: 'ACTIVE' })

            expect(result.count).toBe(1)
            expect(result.records[0].key).toBe('delivery.leadTimeDays')
        })

        it('should filter by prefix', async () => {
            await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: 'other.setting',
                value: 'abc',
                valueType: 'STRING',
                status: 'ACTIVE',
            })

            const result = await listSystemSettingsUseCase.execute({ prefix: 'delivery.' })

            expect(result.count).toBe(1)
            expect(result.records[0].key).toBe('delivery.leadTimeDays')
        })

        it('should filter by search', async () => {
            await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })
            await createSystemSettingUseCase.execute({
                key: 'feature.flag',
                value: 'false',
                valueType: 'BOOL',
                status: 'ACTIVE',
            })

            const result = await listSystemSettingsUseCase.execute({ search: 'feature' })

            expect(result.count).toBe(1)
            expect(result.records[0].key).toBe('feature.flag')
        })

        it('should combine prefix and search', async () => {
            await createSystemSettingUseCase.execute({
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
            await createSystemSettingUseCase.execute({
                key: 'other.delivery.flag',
                value: 'true',
                valueType: 'BOOL',
                status: 'ACTIVE',
            })

            const result = await listSystemSettingsUseCase.execute({
                prefix: 'delivery.',
                search: 'blackout',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].key).toBe('delivery.blackoutValidationEnabled')
        })
    })
})

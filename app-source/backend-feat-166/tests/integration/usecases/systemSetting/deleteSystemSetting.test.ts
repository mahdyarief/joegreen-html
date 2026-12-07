/**
 * DeleteSystemSettingUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { deleteSystemSettingUseCase } from '../../../../src/usecases/systemSetting/DeleteSystemSettingUseCase'
import { createSystemSettingUseCase } from '../../../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { cleanTables } from '../../../setup'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('DeleteSystemSetting', () => {
        it('should delete setting by id', async () => {
            const created = await createSystemSettingUseCase.execute({
                key: 'delivery.leadTimeDays',
                value: '7',
                valueType: 'INT',
                status: 'ACTIVE',
            })

            await deleteSystemSettingUseCase.execute({ id: created.id })

            const { SystemSetting } = (global as any).DB_PRIMARY
            const deleted = await SystemSetting.findByPk(created.id)
            expect(deleted).toBeNull()
        })

        it('should throw error for non-existent id', async () => {
            await expect(
                deleteSystemSettingUseCase.execute({ id: 999999 })
            ).rejects.toThrow()
        })
    })
})

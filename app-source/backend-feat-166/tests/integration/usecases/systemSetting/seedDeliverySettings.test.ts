/**
 * SeedDeliverySettingsUseCase Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { seedDeliverySettingsUseCase } from '../../../../src/usecases/systemSetting/SeedDeliverySettingsUseCase'
import { cleanTables } from '../../../setup'

const LEAD_TIME_KEY = 'delivery.leadTimeDays'
const COLLECTION_LEAD_TIME_KEY = 'collection.leadTimeDays'
const BLACKOUT_KEY = 'delivery.blackoutValidationEnabled'

describe('SystemSetting', () => {
    beforeEach(async () => {
        await cleanTables('tb_system_setting')
    })

    describe('SeedDeliverySettings', () => {
        it('should create defaults when empty', async () => {
            const result = await seedDeliverySettingsUseCase.execute()

            expect(result.created).toBe(3)
            expect(result.updated).toBe(0)

            const { SystemSetting } = (global as any).DB_PRIMARY
            const leadTime = await SystemSetting.findOne({ where: { key: LEAD_TIME_KEY } })
            const collectionLeadTime = await SystemSetting.findOne({ where: { key: COLLECTION_LEAD_TIME_KEY } })
            const blackout = await SystemSetting.findOne({ where: { key: BLACKOUT_KEY } })

            expect(leadTime).toBeTruthy()
            expect(collectionLeadTime).toBeTruthy()
            expect(blackout).toBeTruthy()
        })

        it('should update defaults when existing', async () => {
            await seedDeliverySettingsUseCase.execute()

            const result = await seedDeliverySettingsUseCase.execute()

            expect(result.created).toBe(0)
            expect(result.updated).toBe(3)
        })
    })
})

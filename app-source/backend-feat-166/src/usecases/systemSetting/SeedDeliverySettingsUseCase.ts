/**
 * SeedDeliverySettingsUseCase - Upsert delivery settings defaults
 */
import { SYSTEM_SETTING, STATUS } from '../../constants/AppConstants'

interface SeedDeliverySettingsResult {
    created: number
    updated: number
}

export class SeedDeliverySettingsUseCase {
    async execute(): Promise<SeedDeliverySettingsResult> {
        const { SystemSetting } = DB_PRIMARY
        const DEFAULT_DELIVERY_LEAD_TIME_DAYS = 7
        const DEFAULT_COLLECTION_LEAD_TIME_DAYS = 0

        const defaults = [
            {
                key: SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
                value: String(DEFAULT_DELIVERY_LEAD_TIME_DAYS),
                valueType: SYSTEM_SETTING.VALUE_TYPE.INT,
                status: STATUS.ACTIVE,
                description: 'Minimum lead time (days) before delivery start',
            },
            {
                key: SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS,
                value: String(DEFAULT_COLLECTION_LEAD_TIME_DAYS),
                valueType: SYSTEM_SETTING.VALUE_TYPE.INT,
                status: STATUS.ACTIVE,
                description: 'Minimum lead time (days) before self-collection start',
            },
            {
                key: SYSTEM_SETTING.KEY.DELIVERY_BLACKOUT_VALIDATION_ENABLED,
                value: 'false',
                valueType: SYSTEM_SETTING.VALUE_TYPE.BOOL,
                status: STATUS.ACTIVE,
                description: 'Enable blackout validation for delivery dates',
            },
        ]

        let created = 0
        let updated = 0

        for (const item of defaults) {
            const existing = await SystemSetting.findOne({ where: { key: item.key } })
            if (existing) {
                await existing.update({
                    value: item.value,
                    valueType: item.valueType,
                    status: item.status,
                    description: item.description,
                })
                updated += 1
            } else {
                await SystemSetting.create(item)
                created += 1
            }
        }

        return { created, updated }
    }
}

export const seedDeliverySettingsUseCase = new SeedDeliverySettingsUseCase()

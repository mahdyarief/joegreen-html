/**
 * DeliverySettingsHelper - Centralized system setting access for delivery rules
 */
import { Op } from 'sequelize'
import {
    STATUS,
    SYSTEM_SETTING,
} from '../constants/AppConstants'

interface DeliverySettings {
    // Backward-compatible alias of deliveryLeadTimeDays
    leadTimeDays: number
    deliveryLeadTimeDays: number
    collectionLeadTimeDays: number
    blackoutValidationEnabled: boolean
}

/**
 * Parse lead time days from string.
 * Returns 0 when missing or invalid.
 */
const parseLeadTimeDays = (value?: string | null): number => {
    if (!value) return 0
    const parsed = Number(value)
    return Number.isNaN(parsed) ? 0 : parsed
}

/**
 * Parse boolean-like string values.
 * Accepts: true/1/yes/y/on (case-insensitive).
 */
const parseBool = (value?: string | null): boolean => {
    if (!value) return false
    const normalized = value.trim().toLowerCase()
    return ['true', '1', 'yes', 'y', 'on'].includes(normalized)
}

/**
 * Get delivery settings from system settings in a single query.
 * Falls back to defaults if settings are missing or invalid.
 */
export async function getDeliverySettings(): Promise<DeliverySettings> {
    const { SystemSetting } = DB_PRIMARY

    const rows = await SystemSetting.findAll({
        where: {
            status: STATUS.ACTIVE,
            key: {
                [Op.in]: [
                    SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
                    SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS,
                    SYSTEM_SETTING.KEY.DELIVERY_BLACKOUT_VALIDATION_ENABLED,
                ],
            },
        },
    })

    const map = new Map<string, any>()
    for (const row of rows) {
        map.set(row.key, row.value)
    }

    const deliveryLeadTimeDays = parseLeadTimeDays(
        map.get(SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS)
    )
    const collectionLeadTimeDays = parseLeadTimeDays(
        map.get(SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS)
    )

    return {
        leadTimeDays: deliveryLeadTimeDays,
        deliveryLeadTimeDays,
        collectionLeadTimeDays,
        blackoutValidationEnabled: parseBool(
            map.get(SYSTEM_SETTING.KEY.DELIVERY_BLACKOUT_VALIDATION_ENABLED)
        ),
    }
}

/**
 * GetOrderLeadTimesUseCase - Get order lead times by fulfillment method
 */
import { SYSTEM_SETTING } from '../../constants/AppConstants'
import { Op } from 'sequelize'

export class GetOrderLeadTimesUseCase {
    async execute() {
        const { SystemSetting } = DB_PRIMARY

        const records = await SystemSetting.findAll({
            where: {
                key: {
                    [Op.in]: [
                        SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS,
                        SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS,
                    ],
                },
            },
        })

        // Keep response order stable: delivery first, collection second
        const orderMap = new Map<string, number>([
            [SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS, 0],
            [SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS, 1],
        ])

        return records.sort(
            (a: any, b: any) =>
                (orderMap.get(a.key) ?? 99) - (orderMap.get(b.key) ?? 99)
        )
    }
}

export const getOrderLeadTimesUseCase = new GetOrderLeadTimesUseCase()

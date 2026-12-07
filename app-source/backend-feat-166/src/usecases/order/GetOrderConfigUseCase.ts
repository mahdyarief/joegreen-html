/**
 * GetOrderConfigUseCase - Retrieve order configuration for frontend
 */
import { Op } from 'sequelize'
import config from '../../config/AllConfig'
import { STATUS } from '../../constants/AppConstants'
import { todaySgDateOnly, parseDateOnlyInTz, toSgDateOnly, nowSg } from '../../helpers/TimeHelper'
import { getDeliverySettings } from '../../helpers/DeliverySettingsHelper'

interface OrderConfigResult {
    timezone: string
    currentDateBusiness: string
    // Backward-compatible alias (delivery lead time)
    leadTimeDays: number
    deliveryLeadTimeDays: number
    collectionLeadTimeDays: number
    earliestDeliveryDate: string
    earliestCollectionDate: string
    BlackoutDates: Array<{
        startDate: string
        endDate: string
        type: string
        reason: string | null
    }>
}

export class GetOrderConfigUseCase {
    async execute(): Promise<OrderConfigResult> {
        const { DeliveryBlackout } = DB_PRIMARY

        const timezone = config.env.APP_TZ
        const todaySg = todaySgDateOnly()

        // Resolve lead time days from SystemSetting
        const {
            deliveryLeadTimeDays,
            collectionLeadTimeDays,
            blackoutValidationEnabled,
        } = await getDeliverySettings()

        // Fetch active blackout ranges that are still relevant (if enabled)
        const blackouts = blackoutValidationEnabled
            ? await DeliveryBlackout.findAll({
                  where: {
                      status: STATUS.ACTIVE,
                      endDate: { [Op.gte]: todaySg },
                  },
                  order: [['startDate', 'ASC']],
              })
            : []

        const computeEarliestDate = (leadTimeDays: number) => {
            // Compute earliest date in SG (skip blackout ranges)
            const baseDate = parseDateOnlyInTz(todaySg, timezone)
            baseDate.setDate(baseDate.getDate() + leadTimeDays)
            let earliestDate = toSgDateOnly(baseDate)

            const isBlackout = (dateOnly: string) => {
                return blackouts.some((b: any) => dateOnly >= b.startDate && dateOnly <= b.endDate)
            }

            // Advance to next available date if blackout
            let guard = 0
            while (isBlackout(earliestDate)) {
                guard += 1
                if (guard > 366) {
                    break
                }
                baseDate.setDate(baseDate.getDate() + 1)
                earliestDate = toSgDateOnly(baseDate)
            }
            return earliestDate
        }

        const earliestDeliveryDate = computeEarliestDate(deliveryLeadTimeDays)
        const earliestCollectionDate = computeEarliestDate(collectionLeadTimeDays)

        return {
            timezone,
            currentDateBusiness: nowSg().toString(),
            leadTimeDays: deliveryLeadTimeDays,
            deliveryLeadTimeDays,
            collectionLeadTimeDays,
            earliestDeliveryDate,
            earliestCollectionDate,
            BlackoutDates: blackouts.map((b: any) => ({
                startDate: b.startDate,
                endDate: b.endDate,
                type: b.type,
                reason: b.reason || null,
            })),
        }
    }
}

export const getOrderConfigUseCase = new GetOrderConfigUseCase()

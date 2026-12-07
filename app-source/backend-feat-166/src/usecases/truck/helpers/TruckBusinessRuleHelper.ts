import { Op } from 'sequelize'
import { ORDER } from '../../../constants/AppConstants'
import { conflictErrorWithParams, badRequest } from '../../../helpers/ErrorHelper'
import { TruckModel } from '../../../models/TruckModel'

const TRUCK_ASSIGNED_TO_ORDERS_KEY = 'TruckStillAssignedToOrders'
const TRUCK_DELETED_DUPLICATE_KEY = 'TruckDeletedConfigRestoreInstead'
const TRUCK_CONFIG_FIELD = 'configuration'

/**
 * TruckBusinessRuleHelper
 *
 * Encapsulates truck-specific business guards for delete, create/update, and restore.
 */
export class TruckBusinessRuleHelper {
    /**
     * Fail when the target truck is still assigned to any active delivery order.
     */
    async ensureTruckIsNotAssignedToOrders(truckId: string): Promise<void> {
        const existingOrder = await DB_PRIMARY.Order.findOne({
            where: {
                TruckId: truckId,
                fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
                status: {
                    [Op.ne]: ORDER.STATUS.DELIVERED,
                },
            },
            attributes: ['id'],
        })

        if (existingOrder) {
            throw badRequest(TRUCK_ASSIGNED_TO_ORDERS_KEY)
        }
    }

    /**
     * Fail when any target truck is still assigned to any active delivery order.
     */
    async ensureTrucksAreNotAssignedToOrders(truckIds: string[]): Promise<void> {
        const existingOrder = await DB_PRIMARY.Order.findOne({
            where: {
                TruckId: {
                    [Op.in]: truckIds,
                },
                fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
                status: {
                    [Op.ne]: ORDER.STATUS.DELIVERED,
                },
            },
            attributes: ['id'],
        })

        if (existingOrder) {
            throw badRequest(TRUCK_ASSIGNED_TO_ORDERS_KEY)
        }
    }

    /**
     * Fail when another truck already uses the same configuration.
     * Deleted duplicates return a restore-oriented message.
     */
    async ensureTruckConfigIsAvailable(
        size: TruckModel['size'],
        maxLoadTon: number,
        excludeId?: string
    ): Promise<void> {
        const existingTruck = await DB_PRIMARY.Truck.findOne({
            where: {
                size,
                maxLoadTon,
            },
            attributes: ['id', 'deletedAt'],
            paranoid: false,
        })

        if (!existingTruck || existingTruck.id === excludeId) {
            return
        }

        if (existingTruck.deletedAt) {
            throw conflictErrorWithParams(TRUCK_DELETED_DUPLICATE_KEY, {
                field: TRUCK_CONFIG_FIELD,
                value: `${size} / ${maxLoadTon}`,
            })
        }

        throw conflictErrorWithParams('TruckConfigAlreadyExists', {
            field: TRUCK_CONFIG_FIELD,
            value: `${size} / ${maxLoadTon}`,
        })
    }
}

export const truckBusinessRuleHelper = new TruckBusinessRuleHelper()

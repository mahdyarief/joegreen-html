/**
 * OrderStatusLogModel - Sequelize model for tb_order_status_log
 */
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    NonAttribute,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ORDER_LOG_EVENT_TYPE, OrderLogEventType, OrderStatusType } from '../constants/AppConstants'
import { OrderModel } from './OrderModel'
import { AccountModel } from './AccountModel'

class OrderStatusLogModel extends Model<
    InferAttributes<OrderStatusLogModel>,
    InferCreationAttributes<OrderStatusLogModel>
> {
    // Primary key
    declare id: CreationOptional<number>

    // Relation
    declare OrderId: number

    // Status transition
    declare fromStatus: OrderStatusType | null
    declare toStatus: OrderStatusType
    declare eventType: OrderLogEventType
    declare OrderReplacementClaimId: string | null

    // Actor
    declare ActionByAccountId: string
    declare actorRole: string

    // Note
    declare note: string | null

    // Timestamp (only createdAt)
    declare createdAt: CreationOptional<Date>

    // Associations
    declare Order?: NonAttribute<OrderModel>
    declare ActionByAccount?: NonAttribute<AccountModel>
}

const load = (sequelize: Sequelize) => {
    return OrderStatusLogModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            OrderId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            fromStatus: {
                type: DataTypes.ENUM(
                    'order_created',
                    'order_rejected_by_customer',
                    'order_sent',
                    'order_rejected_by_admin',
                    'order_confirmed',
                    'order_cancelled',
                    'on_delivery',
                    'delivered'
                ),
                allowNull: true,
            },
            toStatus: {
                type: DataTypes.ENUM(
                    'order_created',
                    'order_rejected_by_customer',
                    'order_sent',
                    'order_rejected_by_admin',
                    'order_confirmed',
                    'order_cancelled',
                    'on_delivery',
                    'delivered'
                ),
                allowNull: false,
            },
            eventType: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: false,
                defaultValue: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
            },
            OrderReplacementClaimId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            ActionByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            actorRole: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            note: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
        },
        {
            sequelize,
            tableName: 'tb_order_status_log',
            timestamps: false, // Only createdAt, no updatedAt (logs are immutable)
        }
    )
}

const associates = (models: TModels) => {
    OrderStatusLogModel.belongsTo(models.Order, {
        foreignKey: 'OrderId',
        as: 'Order',
    })
    OrderStatusLogModel.belongsTo(models.Account, {
        foreignKey: 'ActionByAccountId',
        as: 'ActionByAccount',
    })
}

export { OrderStatusLogModel }

export default {
    load,
    associates,
}

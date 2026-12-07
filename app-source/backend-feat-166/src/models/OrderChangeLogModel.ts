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
import {
    OrderChangeLogChangeType,
    OrderChangeLogSummaryJson,
} from '../types/OrderChangeLog'
import { OrderModel } from './OrderModel'
import { AccountModel } from './AccountModel'

class OrderChangeLogModel extends Model<
    InferAttributes<OrderChangeLogModel>,
    InferCreationAttributes<OrderChangeLogModel>
> {
    declare id: CreationOptional<number>
    declare OrderId: number
    declare ActionByAccountId: string
    declare actorRole: string
    declare changeType: OrderChangeLogChangeType
    declare summaryJson: OrderChangeLogSummaryJson
    declare createdAt: CreationOptional<Date>

    declare Order?: NonAttribute<OrderModel>
    declare ActionByAccount?: NonAttribute<AccountModel>
}

const load = (sequelize: Sequelize) => {
    return OrderChangeLogModel.init(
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
            ActionByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            actorRole: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            changeType: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            summaryJson: {
                type: DataTypes.JSON,
                allowNull: false,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
        },
        {
            sequelize,
            tableName: 'tb_order_change_log',
            timestamps: false,
        }
    )
}

const associates = (models: TModels) => {
    OrderChangeLogModel.belongsTo(models.Order, {
        foreignKey: 'OrderId',
        as: 'Order',
    })
    OrderChangeLogModel.belongsTo(models.Account, {
        foreignKey: 'ActionByAccountId',
        as: 'ActionByAccount',
    })
}

export { OrderChangeLogModel }

export default {
    load,
    associates,
}


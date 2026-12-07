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
import { OrderReplacementClaimStatusType, OrderReplacementClaimTypeType } from '../constants/AppConstants'
import { OrderModel } from './OrderModel'
import { AccountModel } from './AccountModel'

class OrderReplacementClaimModel extends Model<
    InferAttributes<OrderReplacementClaimModel>,
    InferCreationAttributes<OrderReplacementClaimModel>
> {
    declare id: string
    declare OrderId: number
    declare code: string | null
    declare type: OrderReplacementClaimTypeType
    declare status: OrderReplacementClaimStatusType
    declare CreatedByAccountId: string
    declare ReviewedByAccountId: string | null
    declare reviewedAt: Date | null
    declare rejectReason: string | null
    declare approvalSequence: number | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare Order?: NonAttribute<OrderModel>
    declare CreatedByAccount?: NonAttribute<AccountModel>
    declare ReviewedByAccount?: NonAttribute<AccountModel>
    declare Items?: NonAttribute<any[]>
}

const load = (sequelize: Sequelize) => {
    return OrderReplacementClaimModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            OrderId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            code: {
                type: DataTypes.STRING(50),
                allowNull: true,
                unique: true,
            },
            type: {
                type: DataTypes.ENUM('PHYSICAL_REPLACEMENT', 'CREDIT'),
                allowNull: false,
                defaultValue: 'PHYSICAL_REPLACEMENT',
            },
            status: {
                type: DataTypes.ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'),
                allowNull: false,
                defaultValue: 'SUBMITTED',
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            ReviewedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            reviewedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            rejectReason: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            approvalSequence: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
        },
        {
            sequelize,
            tableName: 'tb_order_replacement_claim',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    OrderReplacementClaimModel.belongsTo(models.Order, {
        foreignKey: 'OrderId',
        as: 'Order',
    })
    OrderReplacementClaimModel.belongsTo(models.Account, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedByAccount',
    })
    OrderReplacementClaimModel.belongsTo(models.Account, {
        foreignKey: 'ReviewedByAccountId',
        as: 'ReviewedByAccount',
    })
    OrderReplacementClaimModel.hasMany(models.OrderReplacementClaimItem, {
        foreignKey: 'OrderReplacementClaimId',
        as: 'Items',
    })
}

export { OrderReplacementClaimModel }

export default {
    load,
    associates,
}

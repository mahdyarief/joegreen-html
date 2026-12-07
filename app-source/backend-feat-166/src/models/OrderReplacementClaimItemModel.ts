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
import { OrderReplacementClaimModel } from './OrderReplacementClaimModel'
import { OrderItemModel } from './OrderItemModel'

class OrderReplacementClaimItemModel extends Model<
    InferAttributes<OrderReplacementClaimItemModel>,
    InferCreationAttributes<OrderReplacementClaimItemModel>
> {
    declare id: string
    declare OrderReplacementClaimId: string
    declare OrderItemId: string
    declare claimQty: number
    declare approvedQty: number
    declare displayOrder: number
    declare reasonCode: string | null
    declare reason: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare Claim?: NonAttribute<OrderReplacementClaimModel>
    declare OrderItem?: NonAttribute<OrderItemModel>
    declare Photos?: NonAttribute<any[]>
}

const load = (sequelize: Sequelize) => {
    return OrderReplacementClaimItemModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            OrderReplacementClaimId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            OrderItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            claimQty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            approvedQty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            displayOrder: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            reasonCode: {
                type: DataTypes.STRING(40),
                allowNull: true,
            },
            reason: {
                type: DataTypes.STRING(500),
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
            tableName: 'tb_order_replacement_claim_item',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    OrderReplacementClaimItemModel.belongsTo(models.OrderReplacementClaim, {
        foreignKey: 'OrderReplacementClaimId',
        as: 'Claim',
    })
    OrderReplacementClaimItemModel.belongsTo(models.OrderItem, {
        foreignKey: 'OrderItemId',
        as: 'OrderItem',
    })
    OrderReplacementClaimItemModel.hasMany(models.OrderReplacementClaimItemPhoto, {
        foreignKey: 'OrderReplacementClaimItemId',
        as: 'Photos',
    })
}

export { OrderReplacementClaimItemModel }

export default {
    load,
    associates,
}

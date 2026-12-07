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
import { OrderReplacementClaimItemModel } from './OrderReplacementClaimItemModel'
import { UploadModel } from './UploadModel'

class OrderReplacementClaimItemPhotoModel extends Model<
    InferAttributes<OrderReplacementClaimItemPhotoModel>,
    InferCreationAttributes<OrderReplacementClaimItemPhotoModel>
> {
    declare id: string
    declare OrderReplacementClaimItemId: string
    declare UploadId: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare ClaimItem?: NonAttribute<OrderReplacementClaimItemModel>
    declare Upload?: NonAttribute<UploadModel>
}

const load = (sequelize: Sequelize) => {
    return OrderReplacementClaimItemPhotoModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            OrderReplacementClaimItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            UploadId: {
                type: DataTypes.CHAR(36),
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
            tableName: 'tb_order_replacement_claim_item_photo',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    OrderReplacementClaimItemPhotoModel.belongsTo(models.OrderReplacementClaimItem, {
        foreignKey: 'OrderReplacementClaimItemId',
        as: 'ClaimItem',
    })
    OrderReplacementClaimItemPhotoModel.belongsTo(models.Upload, {
        foreignKey: 'UploadId',
        as: 'Upload',
    })
}

export { OrderReplacementClaimItemPhotoModel }

export default {
    load,
    associates,
}

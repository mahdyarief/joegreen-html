import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ProductMasterModel } from './ProductMasterModel'
import type { RepackingResultBatchModel } from './RepackingResultBatchModel'

class ItemModel extends Model<
    InferAttributes<ItemModel>,
    InferCreationAttributes<ItemModel>
> {
    declare id: string
    declare ProductMasterId: ForeignKey<ProductMasterModel['id']>
    declare itemCode: string
    declare externalKey: string | null
    declare lengthMm: number | null
    declare stockPcs: number
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations
    declare ProductMaster?: ProductMasterModel
    declare RepackingResultBatches?: RepackingResultBatchModel[]
}

const load = (sequelize: Sequelize) => {
    return ItemModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            itemCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
                unique: true,
            },
            externalKey: {
                type: DataTypes.STRING(191),
                allowNull: true,
                unique: true,
            },
            lengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            stockPcs: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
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
            tableName: 'tb_item',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    ItemModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
    })

    ItemModel.hasMany(models.QrBatch, {
        foreignKey: 'ItemId',
        as: 'Batches',
    })

    ItemModel.hasMany(models.StockMovement, {
        foreignKey: 'ItemId',
        as: 'StockMovements',
    })

    ItemModel.hasMany(models.RepackingResultBatch, {
        foreignKey: 'ItemId',
        as: 'RepackingResultBatches',
    })
}

export { ItemModel }

export default {
    load,
    associates,
}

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
import { RepackingModel } from './RepackingModel'
import { ProductMasterModel } from './ProductMasterModel'
import { ItemModel } from './ItemModel'
import type { RepackingSourceBundleModel } from './RepackingSourceBundleModel'
import type { RepackingResultBatchModel } from './RepackingResultBatchModel'

class RepackingGroupModel extends Model<
    InferAttributes<RepackingGroupModel>,
    InferCreationAttributes<RepackingGroupModel>
> {
    declare id: CreationOptional<number>
    declare RepackingId: ForeignKey<RepackingModel['id']>
    declare groupNo: number
    declare ProductMasterId: ForeignKey<ProductMasterModel['id']>
    declare SourceItemId: ForeignKey<ItemModel['id']>
    declare sourceItemCode: string
    declare sourceLengthMm: number
    declare snapItemName: string
    declare snapDisplaySpecification: string | null
    declare sourceTotalBundles: number
    declare sourceTotalPieces: number
    declare sourceTotalLengthMm: number
    declare resultTotalBundles: number
    declare resultTotalPieces: number
    declare resultUsedLengthMm: number
    declare offcutLengthMm: number
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare Repacking?: RepackingModel
    declare ProductMaster?: ProductMasterModel
    declare SourceItem?: ItemModel
    declare SourceBundles?: RepackingSourceBundleModel[]
    declare ResultBatches?: RepackingResultBatchModel[]
}

const load = (sequelize: Sequelize) => {
    return RepackingGroupModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            RepackingId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            groupNo: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            SourceItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            sourceItemCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
            },
            sourceLengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            snapItemName: {
                type: DataTypes.STRING(150),
                allowNull: false,
            },
            snapDisplaySpecification: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            sourceTotalBundles: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            sourceTotalPieces: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            sourceTotalLengthMm: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            resultTotalBundles: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            resultTotalPieces: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            resultUsedLengthMm: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            offcutLengthMm: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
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
            tableName: 'tb_repacking_group',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['RepackingId', 'groupNo'],
                    name: 'idx_repacking_group_repacking_group_no',
                },
                {
                    fields: ['sourceItemCode', 'RepackingId'],
                    name: 'idx_repacking_group_source_item_code_repacking',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    RepackingGroupModel.belongsTo(models.Repacking, {
        foreignKey: 'RepackingId',
        as: 'Repacking',
    })

    RepackingGroupModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
    })

    RepackingGroupModel.belongsTo(models.Item, {
        foreignKey: 'SourceItemId',
        as: 'SourceItem',
    })

    RepackingGroupModel.hasMany(models.RepackingSourceBundle, {
        foreignKey: 'RepackingGroupId',
        as: 'SourceBundles',
    })

    RepackingGroupModel.hasMany(models.RepackingResultBatch, {
        foreignKey: 'RepackingGroupId',
        as: 'ResultBatches',
    })
}

export { RepackingGroupModel }

export default {
    load,
    associates,
}

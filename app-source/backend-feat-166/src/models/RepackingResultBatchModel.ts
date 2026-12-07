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
import { RepackingResultClassificationType } from '../constants/AppConstants'
import { ItemModel } from './ItemModel'
import { QrBatchModel } from './QrBatchModel'
import { RepackingModel } from './RepackingModel'
import { RepackingGroupModel } from './RepackingGroupModel'

class RepackingResultBatchModel extends Model<
    InferAttributes<RepackingResultBatchModel>,
    InferCreationAttributes<RepackingResultBatchModel>
> {
    declare id: CreationOptional<number>
    declare RepackingId: ForeignKey<RepackingModel['id']>
    declare RepackingGroupId: ForeignKey<RepackingGroupModel['id']> | null
    declare ItemId: ForeignKey<ItemModel['id']>
    declare classification: RepackingResultClassificationType
    declare QrBatchId: ForeignKey<QrBatchModel['id']>
    //
    declare snapItemCode: string
    declare snapLengthMm: number | null
    declare snapBatchCode: string
    declare snapTotalBundles: number
    declare snapTotalPieces: number
    //
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare Repacking?: RepackingModel
    declare Group?: RepackingGroupModel
    declare Item?: ItemModel
    declare QrBatch?: QrBatchModel
}

const load = (sequelize: Sequelize) => {
    return RepackingResultBatchModel.init(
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
            RepackingGroupId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            classification: {
                type: DataTypes.ENUM('REPACKING', 'RECUTTING'),
                allowNull: false,
            },
            QrBatchId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            snapItemCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
            },
            snapLengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            snapBatchCode: {
                type: DataTypes.STRING(30),
                allowNull: false,
            },
            snapTotalBundles: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            snapTotalPieces: {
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
            tableName: 'tb_repacking_result_batch',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['QrBatchId'],
                    name: 'idx_repacking_result_batch_qr_batch_unique',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    RepackingResultBatchModel.belongsTo(models.Repacking, {
        foreignKey: 'RepackingId',
        as: 'Repacking',
    })

    RepackingResultBatchModel.belongsTo(models.RepackingGroup, {
        foreignKey: 'RepackingGroupId',
        as: 'Group',
    })

    RepackingResultBatchModel.belongsTo(models.Item, {
        foreignKey: 'ItemId',
        as: 'Item',
    })

    RepackingResultBatchModel.belongsTo(models.QrBatch, {
        foreignKey: 'QrBatchId',
        as: 'QrBatch',
    })
}

export { RepackingResultBatchModel }

export default {
    load,
    associates,
}

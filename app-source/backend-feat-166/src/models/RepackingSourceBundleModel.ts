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
import { QrBundleModel } from './QrBundleModel'
import { RepackingModel } from './RepackingModel'
import { RepackingGroupModel } from './RepackingGroupModel'

class RepackingSourceBundleModel extends Model<
    InferAttributes<RepackingSourceBundleModel>,
    InferCreationAttributes<RepackingSourceBundleModel>
> {
    declare id: CreationOptional<number>
    declare RepackingId: ForeignKey<RepackingModel['id']>
    declare RepackingGroupId: ForeignKey<RepackingGroupModel['id']> | null
    declare QrBundleId: ForeignKey<QrBundleModel['id']>
    declare previousStatus: 'QR_GENERATED' | 'IN_STOCK'
    declare isStockDeducted: boolean
    //
    declare snapBundleCode: string
    declare snapPiecesCount: number
    declare snapBatchCode: string
    //
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare Repacking?: RepackingModel
    declare Group?: RepackingGroupModel
    declare QrBundle?: QrBundleModel
}

const load = (sequelize: Sequelize) => {
    return RepackingSourceBundleModel.init(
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
            QrBundleId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            previousStatus: {
                type: DataTypes.ENUM('QR_GENERATED', 'IN_STOCK'),
                allowNull: false,
            },
            isStockDeducted: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            snapBundleCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
            },
            snapPiecesCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            snapBatchCode: {
                type: DataTypes.STRING(30),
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
            tableName: 'tb_repacking_source_bundle',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['RepackingId', 'QrBundleId'],
                    name: 'idx_repacking_source_bundle_unique',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    RepackingSourceBundleModel.belongsTo(models.Repacking, {
        foreignKey: 'RepackingId',
        as: 'Repacking',
    })

    RepackingSourceBundleModel.belongsTo(models.RepackingGroup, {
        foreignKey: 'RepackingGroupId',
        as: 'Group',
    })

    RepackingSourceBundleModel.belongsTo(models.QrBundle, {
        foreignKey: 'QrBundleId',
        as: 'QrBundle',
    })
}

export { RepackingSourceBundleModel }

export default {
    load,
    associates,
}

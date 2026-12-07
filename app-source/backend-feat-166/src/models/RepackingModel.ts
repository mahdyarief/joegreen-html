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
import { AccountModel } from './AccountModel'
import type { RepackingGroupModel } from './RepackingGroupModel'
import type { RepackingResultBatchModel } from './RepackingResultBatchModel'
import type { RepackingSourceBundleModel } from './RepackingSourceBundleModel'

class RepackingModel extends Model<
    InferAttributes<RepackingModel>,
    InferCreationAttributes<RepackingModel>
> {
    declare id: string
    declare code: string
    declare CreatedByAccountId: ForeignKey<AccountModel['id']>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare CreatedByAccount?: AccountModel
    declare Groups?: RepackingGroupModel[]
    declare SourceBundles?: RepackingSourceBundleModel[]
    declare ResultBatches?: RepackingResultBatchModel[]
}

const load = (sequelize: Sequelize) => {
    return RepackingModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING(30),
                allowNull: false,
                unique: true,
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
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
            tableName: 'tb_repacking',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    RepackingModel.belongsTo(models.Account, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedByAccount',
    })

    RepackingModel.hasMany(models.RepackingSourceBundle, {
        foreignKey: 'RepackingId',
        as: 'SourceBundles',
    })

    RepackingModel.hasMany(models.RepackingGroup, {
        foreignKey: 'RepackingId',
        as: 'Groups',
    })

    RepackingModel.hasMany(models.RepackingResultBatch, {
        foreignKey: 'RepackingId',
        as: 'ResultBatches',
    })
}

export { RepackingModel }

export default {
    load,
    associates,
}

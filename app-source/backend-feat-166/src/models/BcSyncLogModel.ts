import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'
import {
    BcSyncEntityType,
    BcSyncStatusType,
} from '../constants/AppConstants'

class BcSyncLogModel extends Model<
    InferAttributes<BcSyncLogModel>,
    InferCreationAttributes<BcSyncLogModel>
> {
    declare id: CreationOptional<number>
    declare entityType: BcSyncEntityType
    declare externalKey: string
    declare externalNo: string | null
    declare status: BcSyncStatusType
    declare reasonCode: string | null
    declare message: string | null
    declare localEntityId: string | null
    declare BcIntegrationRunId: CreationOptional<number | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcSyncLogModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            entityType: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            externalKey: {
                type: DataTypes.STRING(191),
                allowNull: false,
            },
            externalNo: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            status: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            reasonCode: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            message: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            localEntityId: {
                type: DataTypes.STRING(64),
                allowNull: true,
            },
            BcIntegrationRunId: {
                type: DataTypes.BIGINT.UNSIGNED,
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
            tableName: 'tb_bc_sync_logs',
            timestamps: true,
        }
    )
}

const associates = (_models: TModels) => {
    // Generic sync log intentionally avoids FK constraints across entity types.
}

export { BcSyncLogModel }

export default {
    load,
    associates,
}

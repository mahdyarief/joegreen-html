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
    BC_INTEGRATION_RUN,
    BcIntegrationRunActionType,
    BcIntegrationRunDirectionType,
    BcIntegrationRunDomainType,
    BcIntegrationRunStatusType,
    BcIntegrationRunTriggerType,
} from '../constants/AppConstants'

/**
 * Run-level integration header used by Settings > BC Integration Logs.
 *
 * Domain-specific detail rows stay in their own tables; this model stores the
 * small searchable summary needed by admins.
 */
class BcIntegrationRunModel extends Model<
    InferAttributes<BcIntegrationRunModel>,
    InferCreationAttributes<BcIntegrationRunModel>
> {
    declare id: CreationOptional<number>
    declare direction: BcIntegrationRunDirectionType
    declare domain: BcIntegrationRunDomainType
    declare action: BcIntegrationRunActionType
    declare triggerType: BcIntegrationRunTriggerType
    declare status: CreationOptional<BcIntegrationRunStatusType>
    declare sourceType: CreationOptional<string | null>
    declare sourceId: CreationOptional<string | null>
    declare referenceType: CreationOptional<string | null>
    declare referenceId: CreationOptional<string | null>
    declare queueName: CreationOptional<string | null>
    declare queueJobId: CreationOptional<string | null>
    declare startedAt: CreationOptional<Date | null>
    declare finishedAt: CreationOptional<Date | null>
    declare totalCount: CreationOptional<number>
    declare successCount: CreationOptional<number>
    declare failedCount: CreationOptional<number>
    declare skippedCount: CreationOptional<number>
    declare retryable: CreationOptional<boolean>
    declare retryCount: CreationOptional<number>
    declare lastErrorCode: CreationOptional<string | null>
    declare lastErrorMessage: CreationOptional<string | null>
    declare context: CreationOptional<Record<string, unknown> | null>
    declare createdBy: CreationOptional<string | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcIntegrationRunModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            direction: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            domain: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            action: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            triggerType: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            status: {
                type: DataTypes.STRING(20),
                allowNull: false,
                defaultValue: BC_INTEGRATION_RUN.STATUS.PENDING,
            },
            sourceType: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            sourceId: {
                type: DataTypes.STRING(64),
                allowNull: true,
            },
            referenceType: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            referenceId: {
                type: DataTypes.STRING(64),
                allowNull: true,
            },
            queueName: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            queueJobId: {
                type: DataTypes.STRING(191),
                allowNull: true,
            },
            startedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            finishedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            totalCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            successCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            failedCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            skippedCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            retryable: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            retryCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            lastErrorCode: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            lastErrorMessage: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            context: {
                type: DataTypes.JSON,
                allowNull: true,
            },
            createdBy: {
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
            tableName: 'tb_bc_integration_runs',
            timestamps: true,
        }
    )
}

const associates = (_models: TModels) => {
    // Run rows intentionally avoid hard FK constraints across pull/push domains.
}

export { BcIntegrationRunModel }

export default {
    load,
    associates,
}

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
    BC_INTEGRATION_OUTBOX,
    BcIntegrationOutboxFlowType,
    BcIntegrationOutboxSourceType,
    BcIntegrationOutboxStatusType,
} from '../constants/AppConstants'

class BcIntegrationOutboxModel extends Model<
    InferAttributes<BcIntegrationOutboxModel>,
    InferCreationAttributes<BcIntegrationOutboxModel>
> {
    declare id: CreationOptional<number>
    declare flowType: BcIntegrationOutboxFlowType
    declare sourceType: BcIntegrationOutboxSourceType
    declare sourceId: string
    declare idempotencyKey: string
    declare requestPayload: Record<string, unknown>
    declare responsePayload: CreationOptional<Record<string, unknown> | null>
    declare status: CreationOptional<BcIntegrationOutboxStatusType>
    declare attemptCount: CreationOptional<number>
    declare nextRetryAt: CreationOptional<Date | null>
    declare lastErrorCode: CreationOptional<string | null>
    declare lastErrorMessage: CreationOptional<string | null>
    declare bcDocumentNo: CreationOptional<string | null>
    declare bcEntryNo: CreationOptional<string | null>
    declare processedAt: CreationOptional<Date | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcIntegrationOutboxModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            flowType: {
                type: DataTypes.ENUM(...Object.values(BC_INTEGRATION_OUTBOX.FLOW_TYPE)),
                allowNull: false,
            },
            sourceType: {
                type: DataTypes.ENUM(...Object.values(BC_INTEGRATION_OUTBOX.SOURCE_TYPE)),
                allowNull: false,
            },
            sourceId: {
                type: DataTypes.STRING(64),
                allowNull: false,
            },
            idempotencyKey: {
                type: DataTypes.STRING(191),
                allowNull: false,
            },
            requestPayload: {
                type: DataTypes.JSON,
                allowNull: false,
            },
            responsePayload: {
                type: DataTypes.JSON,
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM(...Object.values(BC_INTEGRATION_OUTBOX.STATUS)),
                allowNull: false,
                defaultValue: BC_INTEGRATION_OUTBOX.STATUS.PENDING,
            },
            attemptCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            nextRetryAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            lastErrorCode: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            lastErrorMessage: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            bcDocumentNo: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            bcEntryNo: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            processedAt: {
                type: DataTypes.DATE,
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
            tableName: 'tb_bc_integration_outbox',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    // Outbox intentionally has no FK constraints; sourceType/sourceId supports multiple local entities.
}

export { BcIntegrationOutboxModel }

export default {
    load,
    associates,
}

import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
    NonAttribute,
} from 'sequelize'
import { TModels } from '../types/TModels'
import {
    BC_SO_STAGING_ENTRY_LOG,
    BcSoStagingEntryLogStatusType,
} from '../constants/AppConstants'
import { BcIntegrationOutboxModel } from './BcIntegrationOutboxModel'
import { OrderModel } from './OrderModel'
import { OrderItemModel } from './OrderItemModel'

/**
 * Item-level BC SO staging status.
 *
 * One row tracks one local order item under an order-level BC outbox. This gives
 * internal users a reliable per-item sync flag while keeping the write queue
 * idempotent at order level.
 */
class BcSoStagingEntryLogModel extends Model<
    InferAttributes<BcSoStagingEntryLogModel>,
    InferCreationAttributes<BcSoStagingEntryLogModel>
> {
    declare id: CreationOptional<number>
    declare BcIntegrationOutboxId: ForeignKey<BcIntegrationOutboxModel['id']>
    declare OrderId: ForeignKey<OrderModel['id']>
    declare OrderItemId: ForeignKey<OrderItemModel['id']>
    declare externalDocumentNo: string
    declare blanketOrderNo: string
    declare blanketOrderLineNo: number
    declare entryNo: CreationOptional<number | null>
    declare bcStagingId: CreationOptional<string | null>
    declare status: CreationOptional<BcSoStagingEntryLogStatusType>
    declare attemptCount: CreationOptional<number>
    declare lastErrorCode: CreationOptional<string | null>
    declare lastErrorMessage: CreationOptional<string | null>
    declare postedAt: CreationOptional<Date | null>
    declare processedAt: CreationOptional<Date | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare BcIntegrationOutbox?: NonAttribute<BcIntegrationOutboxModel>
    declare Order?: NonAttribute<OrderModel>
    declare OrderItem?: NonAttribute<OrderItemModel>
}

const load = (sequelize: Sequelize) => {
    return BcSoStagingEntryLogModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            BcIntegrationOutboxId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            OrderId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            OrderItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            externalDocumentNo: {
                type: DataTypes.STRING(35),
                allowNull: false,
            },
            blanketOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            blanketOrderLineNo: {
                type: DataTypes.INTEGER,
                allowNull: false,
            },
            entryNo: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
            },
            bcStagingId: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM(...Object.values(BC_SO_STAGING_ENTRY_LOG.STATUS)),
                allowNull: false,
                defaultValue: BC_SO_STAGING_ENTRY_LOG.STATUS.PENDING,
            },
            attemptCount: {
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
            postedAt: {
                type: DataTypes.DATE,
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
            tableName: 'tb_bc_so_staging_entry_logs',
            timestamps: true,
            indexes: [
                {
                    unique: false,
                    fields: ['BcIntegrationOutboxId', 'OrderItemId'],
                    name: 'idx_bc_so_staging_log_outbox_order_item',
                },
                {
                    unique: true,
                    fields: ['entryNo'],
                    name: 'idx_bc_so_staging_entry_logs_entry_no_unique',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    BcSoStagingEntryLogModel.belongsTo(models.BcIntegrationOutbox, {
        foreignKey: 'BcIntegrationOutboxId',
        as: 'BcIntegrationOutbox',
    })
    BcSoStagingEntryLogModel.belongsTo(models.Order, {
        foreignKey: 'OrderId',
        as: 'Order',
    })
    BcSoStagingEntryLogModel.belongsTo(models.OrderItem, {
        foreignKey: 'OrderItemId',
        as: 'OrderItem',
    })
}

export { BcSoStagingEntryLogModel }

export default {
    load,
    associates,
}

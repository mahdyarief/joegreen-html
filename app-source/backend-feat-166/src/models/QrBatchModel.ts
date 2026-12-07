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
import { ItemModel } from './ItemModel'
import { UploadModel } from './UploadModel'
import {
    BC_PRODUCTION_ORDER_CREATE_STATUS,
    BcProductionOrderCreateStatusType,
    QR_BATCH_EXPORT_STATUS,
    QrBatchExportStatusType,
} from '../constants/AppConstants'
import { AccountModel } from './AccountModel'
import type { RepackingResultBatchModel } from './RepackingResultBatchModel'
import type { BcReleasedProdOrderLineModel } from './BcReleasedProdOrderLineModel'

class QrBatchModel extends Model<
    InferAttributes<QrBatchModel>,
    InferCreationAttributes<QrBatchModel>
> {
    declare id: string
    declare batchCode: string
    declare ItemId: ForeignKey<ItemModel['id']>
    // Optional legacy Project reference; current BC BSO status guards do not use QR Batch scope.
    declare ProjectId: string | null
    declare ExportUploadId: ForeignKey<UploadModel['id']> | null
    declare CreatedByAccountId: ForeignKey<AccountModel['id']> | null
    declare BcReleasedProdOrderLineId: ForeignKey<BcReleasedProdOrderLineModel['id']> | null
    declare exportStatus: QrBatchExportStatusType
    declare totalBundles: number
    declare totalPieces: number
    declare bcProdOrderNo: string | null
    declare bcProdOrderLineNo: number | null
    declare bcItemNo: string | null
    declare bcItemDescription: string | null
    declare bcUom: string | null
    declare bcUom2nd: string | null
    declare bcActualResourceCode: string | null
    declare bcActualResourceName: string | null
    // Generate QR -> BC Create Production Order state mirrored for list/detail screens.
    declare bcProductionOrderCreateStatus: BcProductionOrderCreateStatusType | null
    declare bcProdOrderEntryNo: number | null
    declare bcProdOrderDueDate: string | null
    declare bcProdOrderLocationCode: string | null
    declare bcProductionOrderCreateError: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations
    declare Item?: ItemModel
    declare CreatedByAccount?: AccountModel | null
    declare BcReleasedProdOrderLine?: BcReleasedProdOrderLineModel
    declare RepackingResultBatch?: RepackingResultBatchModel
}

const load = (sequelize: Sequelize) => {
    return QrBatchModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            batchCode: {
                type: DataTypes.STRING(30),
                allowNull: false,
                unique: true,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            // Kept for backward-compatible QR Batch filtering/reference, not for BSO transaction guards.
            ProjectId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            ExportUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            BcReleasedProdOrderLineId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            exportStatus: {
                type: DataTypes.ENUM(...Object.values(QR_BATCH_EXPORT_STATUS)),
                allowNull: false,
                defaultValue: QR_BATCH_EXPORT_STATUS.PENDING,
            },
            totalBundles: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            totalPieces: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            bcProdOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            bcProdOrderLineNo: {
                type: DataTypes.INTEGER,
                allowNull: true,
            },
            bcItemNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            bcItemDescription: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            bcUom: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            bcUom2nd: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            bcActualResourceCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            bcActualResourceName: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            // Nullable for legacy QR batches and passive BC modes where no create request is queued.
            bcProductionOrderCreateStatus: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
                validate: {
                    isIn: [Object.values(BC_PRODUCTION_ORDER_CREATE_STATUS)],
                },
            },
            bcProdOrderEntryNo: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
            },
            bcProdOrderDueDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
            },
            bcProdOrderLocationCode: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            bcProductionOrderCreateError: {
                type: DataTypes.TEXT,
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
            tableName: 'tb_qr_batch',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    QrBatchModel.belongsTo(models.Item, {
        foreignKey: 'ItemId',
        as: 'Item',
    })

    QrBatchModel.belongsTo(models.Project, {
        foreignKey: 'ProjectId',
        as: 'Project',
    })

    QrBatchModel.belongsTo(models.BcReleasedProdOrderLine, {
        foreignKey: 'BcReleasedProdOrderLineId',
        as: 'BcReleasedProdOrderLine',
        constraints: false,
    })

    QrBatchModel.belongsTo(models.Upload, {
        foreignKey: 'ExportUploadId',
        as: 'ExportFile',
    })

    QrBatchModel.belongsTo(models.Account, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedByAccount',
    })

    QrBatchModel.hasMany(models.QrBundle, {
        foreignKey: 'QrBatchId',
        as: 'Bundles',
    })

    QrBatchModel.hasOne(models.RepackingResultBatch, {
        foreignKey: 'QrBatchId',
        as: 'RepackingResultBatch',
    })
}

export { QrBatchModel }

export default {
    load,
    associates,
}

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
import { QR_BUNDLE, QrBundleStatusType } from '../constants/AppConstants'
import { QrBatchModel } from './QrBatchModel'
import type { UploadModel } from './UploadModel'

class QrBundleModel extends Model<
    InferAttributes<QrBundleModel>,
    InferCreationAttributes<QrBundleModel>
> {
    declare id: string
    declare bundleCode: string
    declare QrBatchId: ForeignKey<QrBatchModel['id']>
    declare FileId: string | null
    declare piecesCount: number
    declare status: QrBundleStatusType
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations
    declare QrBatch?: QrBatchModel
    declare File?: UploadModel | null
}

const load = (sequelize: Sequelize) => {
    return QrBundleModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            bundleCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
                unique: true,
            },
            QrBatchId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            FileId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            piecesCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            status: {
                type: DataTypes.ENUM(...Object.values(QR_BUNDLE.STATUS)),
                allowNull: false,
                defaultValue: QR_BUNDLE.STATUS.QR_GENERATED,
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
            tableName: 'tb_qr_bundle',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    QrBundleModel.belongsTo(models.QrBatch, {
        foreignKey: 'QrBatchId',
        as: 'QrBatch',
    })

    QrBundleModel.belongsTo(models.Upload, {
        foreignKey: 'FileId',
        as: 'File',
    })

    QrBundleModel.hasMany(models.StockMovementBundle, {
        foreignKey: 'BundleId',
        as: 'StockMovementBundles',
    })
}

export { QrBundleModel }

export default {
    load,
    associates,
}

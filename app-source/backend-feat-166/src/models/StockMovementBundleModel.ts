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
import { StockMovementModel } from './StockMovementModel'
import { QrBundleModel } from './QrBundleModel'

class StockMovementBundleModel extends Model<
    InferAttributes<StockMovementBundleModel>,
    InferCreationAttributes<StockMovementBundleModel>
> {
    declare id: CreationOptional<number>
    declare StockMovementId: ForeignKey<StockMovementModel['id']>
    declare BundleId: ForeignKey<QrBundleModel['id']>
    declare piecesCount: number
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations
    declare StockMovement?: StockMovementModel
    declare Bundle?: QrBundleModel
}

const load = (sequelize: Sequelize) => {
    return StockMovementBundleModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            StockMovementId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            BundleId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            piecesCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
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
            tableName: 'tb_stock_movement_bundle',
            timestamps: true,
            indexes: [
                { name: 'idx_stock_movement_bundle_bundle_movement', fields: ['BundleId', 'StockMovementId'] },
            ],
        }
    )
}

const associates = (models: TModels) => {
    StockMovementBundleModel.belongsTo(models.StockMovement, {
        foreignKey: 'StockMovementId',
        as: 'StockMovement',
    })
    StockMovementBundleModel.belongsTo(models.QrBundle, {
        foreignKey: 'BundleId',
        as: 'Bundle',
    })
}

export { StockMovementBundleModel }

export default {
    load,
    associates,
}

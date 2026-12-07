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
import { ProductMasterModel } from './ProductMasterModel'
import { BC_SYNC, BcSyncLocalMatchStatusType } from '../constants/AppConstants'

export type BcReleasedProdOrderLineLocalMatchStatus = BcSyncLocalMatchStatusType

class BcReleasedProdOrderLineModel extends Model<
    InferAttributes<BcReleasedProdOrderLineModel>,
    InferCreationAttributes<BcReleasedProdOrderLineModel>
> {
    declare id: string
    declare bcId: string | null
    declare prodOrderNo: string
    declare lineNo: number
    declare itemNo: string | null
    declare description: string | null
    declare description2: string | null
    declare quantity: number | null
    declare uom: string | null
    declare uom2nd: string | null
    declare quantity2nd: number | null
    declare finishedQuantity: number | null
    declare remainingQuantity: number | null
    declare locationCode: string | null
    declare thickness: number | null
    declare hollow: number | null
    declare diameter: number | null
    declare width: number | null
    declare length: number | null
    declare wiredNonWired: string | null
    declare panel: string | null
    declare ItemId: CreationOptional<ForeignKey<ItemModel['id']> | null>
    declare ProductMasterId: CreationOptional<ForeignKey<ProductMasterModel['id']> | null>
    declare localMatchStatus: CreationOptional<BcReleasedProdOrderLineLocalMatchStatus | null>
    declare localMatchReason: CreationOptional<string | null>
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare isActiveFromBc: CreationOptional<boolean>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcReleasedProdOrderLineModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            bcId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            prodOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            lineNo: {
                type: DataTypes.INTEGER,
                allowNull: false,
            },
            itemNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            description: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            description2: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            quantity: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            uom: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            uom2nd: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            quantity2nd: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            finishedQuantity: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            remainingQuantity: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            locationCode: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            thickness: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            hollow: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            diameter: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            width: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            length: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            wiredNonWired: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            panel: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            localMatchStatus: {
                type: DataTypes.ENUM(
                    BC_SYNC.LOCAL_MATCH_STATUS.MATCHED,
                    BC_SYNC.LOCAL_MATCH_STATUS.UNMATCHED
                ),
                allowNull: true,
            },
            localMatchReason: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            rawPayload: {
                type: DataTypes.JSON,
                allowNull: false,
            },
            lastSyncedAt: {
                type: DataTypes.DATE,
                allowNull: false,
            },
            isActiveFromBc: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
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
            tableName: 'tb_bc_released_prod_order_lines',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['prodOrderNo', 'lineNo'],
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    BcReleasedProdOrderLineModel.belongsTo(models.BcReleasedProdOrder, {
        foreignKey: 'prodOrderNo',
        targetKey: 'no',
        as: 'Header',
        constraints: false,
    })

    BcReleasedProdOrderLineModel.belongsTo(models.Item, {
        foreignKey: 'ItemId',
        as: 'Item',
        constraints: false,
    })

    BcReleasedProdOrderLineModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
        constraints: false,
    })
}

export { BcReleasedProdOrderLineModel }

export default {
    load,
    associates,
}

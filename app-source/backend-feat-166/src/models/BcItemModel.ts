import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'

class BcItemModel extends Model<
    InferAttributes<BcItemModel>,
    InferCreationAttributes<BcItemModel>
> {
    declare id: string
    declare no: string
    declare bcId: string | null
    declare description: string | null
    declare description2: string | null
    declare baseUOM: string | null
    declare uom2nd: string | null
    declare unitPrice: number | null
    declare thickness: number | null
    declare hollow: number | null
    declare diameter: number | null
    declare width: number | null
    declare length: number | null
    declare wiredNonWired: string | null
    declare kgPerM2: number | null
    declare panel: string | null
    declare remarks: string | null
    declare productionBOMNo: string | null
    declare routingNo: string | null
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

/**
 * Register the BC Item reference table model used by the worker sync snapshot.
 */
const load = (sequelize: Sequelize) => {
    return BcItemModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            no: {
                type: DataTypes.STRING(20),
                allowNull: false,
                unique: true,
            },
            bcId: {
                type: DataTypes.CHAR(36),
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
            baseUOM: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            uom2nd: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            unitPrice: {
                type: DataTypes.DECIMAL(18, 4),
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
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            kgPerM2: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            panel: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            remarks: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            productionBOMNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            routingNo: {
                type: DataTypes.STRING(20),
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
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
        },
        {
            sequelize,
            tableName: 'tb_bc_items',
            timestamps: true,
        }
    )
}

/**
 * Reference-only model; core ProductMaster/Item linkage is tracked via externalKey and logs.
 */
const associates = (_models: TModels) => {
    // Reference table only; domain linkage is handled by sync logic and logs.
}

export { BcItemModel }

export default {
    load,
    associates,
}

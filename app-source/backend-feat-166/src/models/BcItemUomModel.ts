import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'

class BcItemUomModel extends Model<
    InferAttributes<BcItemUomModel>,
    InferCreationAttributes<BcItemUomModel>
> {
    declare id: string
    declare itemNo: string
    declare code: string
    declare bcId: string | null
    declare qtyPerUOM: number | null
    declare uoM2nd: boolean | null
    declare cubage: number | null
    declare weight: number | null
    declare thickness: number | null
    declare width: number | null
    declare length: number | null
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcItemUomModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            itemNo: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            code: {
                type: DataTypes.STRING(10),
                allowNull: false,
            },
            bcId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            qtyPerUOM: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            uoM2nd: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            cubage: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            weight: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            thickness: {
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
            tableName: 'tb_bc_item_uoms',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['itemNo', 'code'],
                },
            ],
        }
    )
}

const associates = (_models: TModels) => {
    // Reference table only; domain linkage is handled by sync logic and logs.
}

export { BcItemUomModel }

export default {
    load,
    associates,
}

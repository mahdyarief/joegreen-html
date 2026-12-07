import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'

class BcReleasedProdOrderModel extends Model<
    InferAttributes<BcReleasedProdOrderModel>,
    InferCreationAttributes<BcReleasedProdOrderModel>
> {
    declare id: string
    declare bcId: string | null
    declare no: string
    declare description: string | null
    declare description2: string | null
    declare sourceNo: string | null
    declare sourceType: string | null
    declare quantity: number | null
    declare dueDate: string | null
    declare startingDate: string | null
    declare endingDate: string | null
    declare locationCode: string | null
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare isActiveFromBc: CreationOptional<boolean>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcReleasedProdOrderModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            bcId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            no: {
                type: DataTypes.STRING(20),
                allowNull: false,
                unique: true,
            },
            description: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            description2: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            sourceNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            sourceType: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            quantity: {
                type: DataTypes.DECIMAL(18, 6),
                allowNull: true,
            },
            dueDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
            },
            startingDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
            },
            endingDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
            },
            locationCode: {
                type: DataTypes.STRING(10),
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
            tableName: 'tb_bc_released_prod_orders',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    BcReleasedProdOrderModel.hasMany(models.BcReleasedProdOrderLine, {
        foreignKey: 'prodOrderNo',
        sourceKey: 'no',
        as: 'Lines',
        constraints: false,
    })
}

export { BcReleasedProdOrderModel }

export default {
    load,
    associates,
}

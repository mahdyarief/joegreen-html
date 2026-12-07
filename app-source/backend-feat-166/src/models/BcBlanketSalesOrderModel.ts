import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'

class BcBlanketSalesOrderModel extends Model<
    InferAttributes<BcBlanketSalesOrderModel>,
    InferCreationAttributes<BcBlanketSalesOrderModel>
> {
    declare id: string
    declare bcId: string | null
    declare no: string
    declare projectCode: CreationOptional<string | null>
    declare sellToCustomerNo: string | null
    declare status: string | null
    declare bsoStatus: CreationOptional<string | null>
    declare projectName: CreationOptional<string | null>
    declare shipToAddress: CreationOptional<string | null>
    declare shipToAddress2: CreationOptional<string | null>
    declare shipToContact: CreationOptional<string | null>
    declare shipToPostCode: CreationOptional<string | null>
    declare isActiveFromBc: CreationOptional<boolean>
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcBlanketSalesOrderModel.init(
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
            projectCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            sellToCustomerNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            status: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            bsoStatus: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            projectName: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            shipToAddress: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            shipToAddress2: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            shipToContact: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            shipToPostCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            isActiveFromBc: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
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
            tableName: 'tb_bc_blanket_sales_orders',
            timestamps: true,
        }
    )
}

const associates = (_models: TModels) => {
    // Reference table only; domain linkage is handled by sync logic and logs.
}

export { BcBlanketSalesOrderModel }

export default {
    load,
    associates,
}

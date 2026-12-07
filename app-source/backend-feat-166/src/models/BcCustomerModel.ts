import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

import { TModels } from '../types/TModels'

class BcCustomerModel extends Model<
    InferAttributes<BcCustomerModel>,
    InferCreationAttributes<BcCustomerModel>
> {
    declare id: string
    declare no: string
    declare bcId: string | null
    declare name: string | null
    declare address: string | null
    declare address2: string | null
    declare postCode: string | null
    declare phoneNo: string | null
    declare email: string | null
    declare rawPayload: Record<string, unknown>
    declare lastSyncedAt: Date
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return BcCustomerModel.init(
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
            name: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            address: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            address2: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            postCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            phoneNo: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            email: {
                type: DataTypes.STRING(80),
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
            tableName: 'tb_bc_customers',
            timestamps: true,
        }
    )
}

const associates = (_models: TModels) => {
    // Reference table only; domain linkage is handled by sync logic and logs.
}

export { BcCustomerModel }

export default {
    load,
    associates,
}

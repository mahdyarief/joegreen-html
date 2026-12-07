import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { StatusType } from '../constants/AppConstants'

class CustomerModel extends Model<
    InferAttributes<CustomerModel>,
    InferCreationAttributes<CustomerModel>
> {
    declare id: string
    declare registrationNumber: string
    declare businessRegistrationNumber: CreationOptional<string | null>
    declare company: string
    declare name: string
    declare email: string | null
    declare status: StatusType
    declare phone: string | null
    declare postalCode: string | null
    declare fullAddress: string | null
    declare otherDetails: string | null
    declare externalKey: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare Accounts?: any[]  // AccountModel[] (avoid circular import)
}

const load = (sequelize: Sequelize) => {
    return CustomerModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            registrationNumber: {
                type: DataTypes.STRING(20),
                allowNull: false,
                unique: true,
            },
            businessRegistrationNumber: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            company: {
                type: DataTypes.STRING(150),
                allowNull: false,
                unique: true,
            },
            name: {
                type: DataTypes.STRING(120),
                allowNull: false,
            },
            email: {
                type: DataTypes.STRING(254),
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            phone: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            postalCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            fullAddress: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            otherDetails: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            externalKey: {
                type: DataTypes.STRING(191),
                allowNull: true,
                unique: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
            deletedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
        },
        {
            sequelize,
            tableName: 'tb_customer',
            timestamps: true,
            paranoid: true,
        }
    )
}

const associates = (models: TModels) => {
    // Customer has many Accounts (1:N)
    CustomerModel.hasMany(models.Account, {
        foreignKey: 'CustomerId',
        as: 'Accounts',
    })

    // Customer has many Projects (1:N)
    CustomerModel.hasMany(models.Project, {
        foreignKey: 'CustomerId',
        as: 'Projects',
    })
}

export { CustomerModel }

export default {
    load,
    associates,
}

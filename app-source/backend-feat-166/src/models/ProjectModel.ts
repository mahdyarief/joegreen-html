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
import { CustomerModel } from './CustomerModel'
import { AccountModel } from './AccountModel'
import { PROJECT, ProjectBsoStatusType, StatusType } from '../constants/AppConstants'
import { BcBlanketSalesOrderModel } from './BcBlanketSalesOrderModel'

/**
 * Customer project. BC-owned projects use BC BSO projectcode as code and keep
 * the BC BSO no separately for SO staging.
 */
class ProjectModel extends Model<
    InferAttributes<ProjectModel>,
    InferCreationAttributes<ProjectModel>
> {
    declare id: string
    declare code: string
    declare externalKey: CreationOptional<string | null>
    declare bcBlanketOrderNo: CreationOptional<string | null>
    declare name: string
    declare CustomerId: ForeignKey<CustomerModel['id']>
    declare BcBlanketSalesOrderId: CreationOptional<ForeignKey<BcBlanketSalesOrderModel['id']> | null>
    declare status: StatusType
    declare bsoStatus: CreationOptional<ProjectBsoStatusType | string>
    declare siteAddress: string
    declare postalCode: string | null
    declare shipToContact: CreationOptional<string | null>
    declare notes: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare Customer?: CustomerModel
    declare BcBlanketSalesOrder?: BcBlanketSalesOrderModel
    declare Accounts?: AccountModel[]
    declare accountCount?: number
    declare allowedProductCount?: number
}

const load = (sequelize: Sequelize) => {
    return ProjectModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING(20),
                allowNull: false,
                unique: true,
            },
            externalKey: {
                type: DataTypes.STRING(191),
                allowNull: true,
                unique: true,
            },
            bcBlanketOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            name: {
                type: DataTypes.STRING(150),
                allowNull: false,
            },
            CustomerId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            // Nullable for legacy/manual rows; BC-owned projects link to the local BSO copy.
            BcBlanketSalesOrderId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            bsoStatus: {
                type: DataTypes.STRING(30),
                allowNull: false,
                defaultValue: PROJECT.BSO_STATUS.IN_PROGRESS,
            },
            siteAddress: {
                type: DataTypes.STRING(500),
                allowNull: false,
            },
            postalCode: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            shipToContact: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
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
            tableName: 'tb_project',
            timestamps: true,
            paranoid: true,
        }
    )
}

const associates = (models: TModels) => {
    // Project belongs to Customer
    ProjectModel.belongsTo(models.Customer, {
        foreignKey: 'CustomerId',
        as: 'Customer',
    })

    // Optional local BC BSO reference selected for this project.
    ProjectModel.belongsTo(models.BcBlanketSalesOrder, {
        foreignKey: 'BcBlanketSalesOrderId',
        as: 'BcBlanketSalesOrder',
    })

    // Project belongs to many Accounts (through junction table)
    ProjectModel.belongsToMany(models.Account, {
        through: models.ProjectAccount,
        foreignKey: 'ProjectId',
        otherKey: 'AccountId',
        as: 'Accounts',
    })

    // Project belongs to many ProductMasters (allowed products whitelist)
    ProjectModel.belongsToMany(models.ProductMaster, {
        through: models.ProjectAllowedProduct,
        foreignKey: 'ProjectId',
        otherKey: 'ProductMasterId',
        as: 'AllowedProducts',
    })

    // Frozen BSO line mappings generated from the selected project BSO.
    ProjectModel.hasMany(models.ProjectBsoLineProduct, {
        foreignKey: 'ProjectId',
        as: 'BsoLineProducts',
    })
}

export { ProjectModel }

export default {
    load,
    associates,
}

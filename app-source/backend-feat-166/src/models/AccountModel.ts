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
import { RoleModel } from './RoleModel'
import { StatusType } from '../constants/AppConstants'
import type { RepackingModel } from './RepackingModel'
import type { QrBatchModel } from './QrBatchModel'
import type { StockMovementModel } from './StockMovementModel'

class AccountModel extends Model<
    InferAttributes<AccountModel>,
    InferCreationAttributes<AccountModel>
> {
    declare id: string
    declare email: string
    declare password: string
    declare fullName: string
    declare status: StatusType
    declare RoleId: ForeignKey<RoleModel['id']>
    declare CustomerId: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare Role?: RoleModel
    declare Customer?: any  // CustomerModel (avoid circular import)
    declare CreatedReplacementClaims?: any[]
    declare ReviewedReplacementClaims?: any[]
    declare Repackings?: RepackingModel[]
    declare CreatedQrBatches?: QrBatchModel[]
    /** Stock ledger entries created by this account. */
    declare CreatedStockMovements?: StockMovementModel[]
    declare OrderChangeLogs?: any[]
}

const load = (sequelize: Sequelize) => {
    return AccountModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            email: {
                type: DataTypes.STRING(254),
                allowNull: false,
                unique: true,
            },
            password: {
                type: DataTypes.STRING(60),
                allowNull: false,
            },
            fullName: {
                type: DataTypes.STRING(120),
                allowNull: false,
            },
            status: {
                type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            RoleId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            CustomerId: {
                type: DataTypes.CHAR(36),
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
            tableName: 'tb_account',
            timestamps: true,
            paranoid: true,
            // Default scope: exclude password from queries
            defaultScope: {
                attributes: { exclude: ['password'] },
            },
            scopes: {
                // Use this scope when password is needed (e.g., login)
                withPassword: {
                    attributes: { include: ['password'] },
                },
            },
        }
    )
}

const associates = (models: TModels) => {
    // Account belongs to Role
    AccountModel.belongsTo(models.Role, {
        foreignKey: 'RoleId',
        as: 'Role',
    })

    // Account belongs to Customer (nullable, only for customer roles)
    AccountModel.belongsTo(models.Customer, {
        foreignKey: 'CustomerId',
        as: 'Customer',
    })

    // Account belongs to many Projects (through junction table)
    AccountModel.belongsToMany(models.Project, {
        through: models.ProjectAccount,
        foreignKey: 'AccountId',
        otherKey: 'ProjectId',
        as: 'Projects',
    })

    AccountModel.hasMany(models.OrderReplacementClaim, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedReplacementClaims',
    })
    AccountModel.hasMany(models.OrderReplacementClaim, {
        foreignKey: 'ReviewedByAccountId',
        as: 'ReviewedReplacementClaims',
    })

    AccountModel.hasMany(models.Repacking, {
        foreignKey: 'CreatedByAccountId',
        as: 'Repackings',
    })

    AccountModel.hasMany(models.QrBatch, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedQrBatches',
    })

    AccountModel.hasMany(models.StockMovement, {
        foreignKey: 'CreatedByAccountId',
        as: 'CreatedStockMovements',
    })

    AccountModel.hasMany(models.OrderChangeLog, {
        foreignKey: 'ActionByAccountId',
        as: 'OrderChangeLogs',
    })
}

export { AccountModel }

export default {
    load,
    associates,
}

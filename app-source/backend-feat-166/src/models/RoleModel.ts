import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    NonAttribute,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ACCOUNT, AccountType } from '../constants/AppConstants'
import { PermissionModel } from './PermissionModel'
import type { UserGuideModel } from './UserGuideModel'

class RoleModel extends Model<
    InferAttributes<RoleModel>,
    InferCreationAttributes<RoleModel>
> {
    declare id: string
    declare name: string
    declare roleType: AccountType
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare Permissions?: NonAttribute<PermissionModel[]>
    declare VisibleUserGuides?: NonAttribute<UserGuideModel[]>
}

const load = (sequelize: Sequelize) => {
    return RoleModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING(50),
                allowNull: false,
                unique: true,
            },
            roleType: {
                type: DataTypes.ENUM(...Object.values(ACCOUNT.TYPE)),
                allowNull: false,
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
            tableName: 'tb_role',
            timestamps: true,
            paranoid: true,
        }
    )
}

const associates = (models: TModels) => {
    // Role has many Accounts
    // Association defined in AccountModel
    RoleModel.belongsToMany(models.Permission, {
        through: models.RolePermission,
        foreignKey: 'RoleId',
        otherKey: 'PermissionId',
        as: 'Permissions',
    })
    RoleModel.belongsToMany(models.UserGuide, {
        through: models.UserGuideRole,
        foreignKey: 'RoleId',
        otherKey: 'UserGuideId',
        as: 'VisibleUserGuides',
    })
}

export { RoleModel }

export default {
    load,
    associates,
}

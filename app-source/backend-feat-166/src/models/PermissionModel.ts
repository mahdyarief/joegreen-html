import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { PERMISSION, PermissionAudienceType } from '../constants/AppConstants'

class PermissionModel extends Model<
    InferAttributes<PermissionModel>,
    InferCreationAttributes<PermissionModel>
> {
    declare id: string
    declare code: string
    declare name: string
    declare description: string | null
    declare audience: PermissionAudienceType
    declare path: string[]
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return PermissionModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING(120),
                allowNull: false,
                unique: true,
            },
            name: {
                type: DataTypes.STRING(120),
                allowNull: false,
            },
            description: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            audience: {
                type: DataTypes.ENUM(...Object.values(PERMISSION.AUDIENCE)),
                allowNull: false,
            },
            path: {
                type: DataTypes.JSON,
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
            tableName: 'tb_permission',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    PermissionModel.belongsToMany(models.Role, {
        through: models.RolePermission,
        foreignKey: 'PermissionId',
        otherKey: 'RoleId',
        as: 'Roles',
    })
}

export { PermissionModel }

export default {
    load,
    associates,
}

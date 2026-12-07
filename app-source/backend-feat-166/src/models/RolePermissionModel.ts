import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'

class RolePermissionModel extends Model<
    InferAttributes<RolePermissionModel>,
    InferCreationAttributes<RolePermissionModel>
> {
    declare RoleId: string
    declare PermissionId: string
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return RolePermissionModel.init(
        {
            RoleId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
            },
            PermissionId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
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
            tableName: 'tb_role_permission',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    RolePermissionModel.belongsTo(models.Role, {
        foreignKey: 'RoleId',
        as: 'Role',
    })
    RolePermissionModel.belongsTo(models.Permission, {
        foreignKey: 'PermissionId',
        as: 'Permission',
    })
}

export { RolePermissionModel }

export default {
    load,
    associates,
}


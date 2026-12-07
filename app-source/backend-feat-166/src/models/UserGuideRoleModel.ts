import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    ForeignKey,
    NonAttribute,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import type { RoleModel } from './RoleModel'
import type { UserGuideModel } from './UserGuideModel'

class UserGuideRoleModel extends Model<
    InferAttributes<UserGuideRoleModel>,
    InferCreationAttributes<UserGuideRoleModel>
> {
    declare UserGuideId: ForeignKey<UserGuideModel['id']>
    declare RoleId: ForeignKey<RoleModel['id']>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare UserGuide?: NonAttribute<UserGuideModel>
    declare Role?: NonAttribute<RoleModel>
}

const load = (sequelize: Sequelize) => {
    return UserGuideRoleModel.init(
        {
            UserGuideId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
            },
            RoleId: {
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
            tableName: 'tb_user_guide_role',
            timestamps: true,
            indexes: [
                {
                    fields: ['RoleId', 'UserGuideId'],
                    name: 'idx_user_guide_role_role_guide',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    UserGuideRoleModel.belongsTo(models.UserGuide, {
        foreignKey: 'UserGuideId',
        as: 'UserGuide',
    })
    UserGuideRoleModel.belongsTo(models.Role, {
        foreignKey: 'RoleId',
        as: 'Role',
    })
}

export { UserGuideRoleModel }

export default {
    load,
    associates,
}

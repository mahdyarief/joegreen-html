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
import { UploadModel } from './UploadModel'
import type { RoleModel } from './RoleModel'
import type { UserGuideRoleModel } from './UserGuideRoleModel'

class UserGuideModel extends Model<
    InferAttributes<UserGuideModel>,
    InferCreationAttributes<UserGuideModel>
> {
    declare id: string
    declare title: string
    declare description: string
    declare PdfUploadId: ForeignKey<UploadModel['id']> | null
    declare VideoUploadId: ForeignKey<UploadModel['id']> | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    declare PdfUpload?: NonAttribute<UploadModel>
    declare VideoUpload?: NonAttribute<UploadModel>
    declare VisibleToRoles?: NonAttribute<RoleModel[]>
    declare VisibilityMappings?: NonAttribute<UserGuideRoleModel[]>
}

const load = (sequelize: Sequelize) => {
    return UserGuideModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            title: {
                type: DataTypes.STRING(150),
                allowNull: false,
            },
            description: {
                type: DataTypes.STRING(500),
                allowNull: false,
            },
            PdfUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            VideoUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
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
            tableName: 'tb_user_guide',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['PdfUploadId'],
                    name: 'idx_user_guide_pdf_upload_unique',
                },
                {
                    unique: true,
                    fields: ['VideoUploadId'],
                    name: 'idx_user_guide_video_upload_unique',
                },
                {
                    fields: ['updatedAt', 'id'],
                    name: 'idx_user_guide_updated_id',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    UserGuideModel.belongsTo(models.Upload, {
        foreignKey: 'PdfUploadId',
        as: 'PdfUpload',
    })
    UserGuideModel.belongsTo(models.Upload, {
        foreignKey: 'VideoUploadId',
        as: 'VideoUpload',
    })
    UserGuideModel.belongsToMany(models.Role, {
        through: models.UserGuideRole,
        foreignKey: 'UserGuideId',
        otherKey: 'RoleId',
        as: 'VisibleToRoles',
    })
    UserGuideModel.hasMany(models.UserGuideRole, {
        foreignKey: 'UserGuideId',
        as: 'VisibilityMappings',
    })
}

export { UserGuideModel }

export default {
    load,
    associates,
}

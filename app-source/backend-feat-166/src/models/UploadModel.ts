/**
 * UploadModel - Track file uploads with presigned URL pattern
 */
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { buildUploadUrl } from '../helpers/UploadHelper'
import { UploadStatusType } from '../constants/AppConstants'

class UploadModel extends Model<
    InferAttributes<UploadModel, { omit: 'url' }>,
    InferCreationAttributes<UploadModel, { omit: 'url' }>
> {
    declare id: string
    declare objectKey: string
    declare originalName: string
    declare bucket: string
    declare contentType: string
    declare isPublic: boolean
    declare status: UploadStatusType
    declare AccountId: string
    declare context: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Virtual getter for URL
    get url(): string {
        return buildUploadUrl({
            id: this.id,
            objectKey: this.objectKey,
            isPublic: this.isPublic,
        })
    }
}

const load = (sequelize: Sequelize) => {
    return UploadModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            objectKey: {
                type: DataTypes.STRING(255),
                allowNull: false,
            },
            originalName: {
                type: DataTypes.STRING(255),
                allowNull: false,
            },
            bucket: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            contentType: {
                type: DataTypes.STRING(127),
                allowNull: false,
            },
            context: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            isPublic: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            status: {
                type: DataTypes.ENUM('PENDING', 'CONFIRMED', 'DELETED'),
                allowNull: false,
                defaultValue: 'PENDING',
            },
            AccountId: {
                type: DataTypes.CHAR(36),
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
            tableName: 'tb_upload',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    // Note: AccountId intentionally has no FK constraint for flexibility
}

export { UploadModel }

export default {
    load,
    associates,
}

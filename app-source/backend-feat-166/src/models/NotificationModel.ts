import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'

class NotificationModel extends Model<
    InferAttributes<NotificationModel>,
    InferCreationAttributes<NotificationModel>
> {
    declare id: CreationOptional<number>
    declare title: string
    declare message: string
    declare UserId: string
    declare ProjectId: string | null
    declare type: string
    declare ref: string
    declare RefId: string
    declare isRead: boolean
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return NotificationModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            title: {
                type: DataTypes.STRING(255),
                allowNull: false,
            },
            message: {
                type: DataTypes.STRING(500),
                allowNull: false,
            },
            UserId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            ProjectId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            type: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            ref: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            RefId: {
                type: DataTypes.STRING(50),
                allowNull: false,
            },
            isRead: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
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
            tableName: 'tb_notification',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    NotificationModel.belongsTo(models.Account, {
        foreignKey: 'UserId',
        as: 'User',
    })
    NotificationModel.belongsTo(models.Project, {
        foreignKey: 'ProjectId',
        as: 'Project',
    })
}

export { NotificationModel }

export default {
    load,
    associates,
}

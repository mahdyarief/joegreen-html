import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { StatusType, SystemSettingValueType } from '../constants/AppConstants'

class SystemSettingModel extends Model<
    InferAttributes<SystemSettingModel>,
    InferCreationAttributes<SystemSettingModel>
> {
    declare id: CreationOptional<number>
    declare key: string
    declare value: string
    declare valueType: SystemSettingValueType
    declare status: StatusType
    declare description: string | null
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return SystemSettingModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            key: {
                type: DataTypes.STRING(100),
                allowNull: false,
                unique: true,
            },
            value: {
                type: DataTypes.STRING(255),
                allowNull: false,
            },
            valueType: {
                type: DataTypes.ENUM('INT', 'BOOL', 'STRING'),
                allowNull: false,
            },
            status: {
                type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
            },
            description: {
                type: DataTypes.STRING(255),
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
            tableName: 'tb_system_setting',
            timestamps: true,
        }
    )
}

const associates = (_models: TModels) => {
    // No associations
}

export { SystemSettingModel }

export default {
    load,
    associates,
}

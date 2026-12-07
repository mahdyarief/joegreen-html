import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { DeliveryBlackoutType, StatusType } from '../constants/AppConstants'

class DeliveryBlackoutModel extends Model<
    InferAttributes<DeliveryBlackoutModel>,
    InferCreationAttributes<DeliveryBlackoutModel>
> {
    declare id: CreationOptional<number>
    declare type: DeliveryBlackoutType
    declare startDate: string
    declare endDate: string
    declare reason: string | null
    declare status: StatusType
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return DeliveryBlackoutModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            type: {
                type: DataTypes.ENUM('HOLIDAY', 'OPERATIONAL'),
                allowNull: false,
            },
            startDate: {
                type: DataTypes.DATEONLY,
                allowNull: false,
            },
            endDate: {
                type: DataTypes.DATEONLY,
                allowNull: false,
            },
            reason: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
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
            tableName: 'tb_delivery_blackout',
            timestamps: true,
            indexes: [
                {
                    fields: ['status', 'startDate', 'endDate'],
                    name: 'idx_delivery_blackout_status_dates',
                },
            ],
        }
    )
}

const associates = (_models: TModels) => {
    // No associations
}

export { DeliveryBlackoutModel }

export default {
    load,
    associates,
}

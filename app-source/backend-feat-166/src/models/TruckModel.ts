/**
 * TruckModel - Sequelize model for tb_truck
 */
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
} from 'sequelize'
import { TruckSizeType, StatusType } from '../constants/AppConstants'
import { TModels } from '../types/TModels'
import { UploadModel } from './UploadModel'

class TruckModel extends Model<
    InferAttributes<TruckModel>,
    InferCreationAttributes<TruckModel>
> {
    declare id: string
    declare ImageUploadId: ForeignKey<UploadModel['id']>
    declare size: TruckSizeType
    declare maxLoadTon: number
    declare belowToleranceTon: number
    declare aboveToleranceTon: number
    declare status: StatusType
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare ImageUpload?: UploadModel
}

const load = (sequelize: Sequelize) => {
    return TruckModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            ImageUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            size: {
                type: DataTypes.ENUM('STANDARD', 'MEDIUM', 'LARGE'),
                allowNull: false,
            },
            maxLoadTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: false,
            },
            belowToleranceTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: false,
                defaultValue: 0,
            },
            aboveToleranceTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: false,
                defaultValue: 0,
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
            deletedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
        },
        {
            sequelize,
            tableName: 'tb_truck',
            timestamps: true,
            paranoid: true,
        }
    )
}

const associates = (models: TModels) => {
    TruckModel.belongsTo(models.Upload, {
        foreignKey: 'ImageUploadId',
        as: 'ImageUpload',
    })
}

export { TruckModel }

export default {
    load,
    associates,
}

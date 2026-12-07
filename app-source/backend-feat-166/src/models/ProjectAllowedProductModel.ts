import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ProjectModel } from './ProjectModel'
import { ProductMasterModel } from './ProductMasterModel'

/**
 * Project product whitelist entry.
 */
class ProjectAllowedProductModel extends Model<
    InferAttributes<ProjectAllowedProductModel>,
    InferCreationAttributes<ProjectAllowedProductModel>
> {
    declare id: CreationOptional<number>
    declare ProjectId: ForeignKey<ProjectModel['id']>
    declare ProductMasterId: ForeignKey<ProductMasterModel['id']>
    declare selfCollectionEnabled: CreationOptional<boolean>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date | null>

    // Associations (for eager loading)
    declare Project?: ProjectModel
    declare ProductMaster?: ProductMasterModel
}

const load = (sequelize: Sequelize) => {
    return ProjectAllowedProductModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            ProjectId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            selfCollectionEnabled: {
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
            tableName: 'tb_project_allowed_product',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['ProjectId', 'ProductMasterId'],
                    name: 'idx_pap_project_product_unique',
                },
            ],
        }
    )
}

const associates = (models: TModels) => {
    ProjectAllowedProductModel.belongsTo(models.Project, {
        foreignKey: 'ProjectId',
        as: 'Project',
    })
    ProjectAllowedProductModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
    })
    // BSO-generated rows can have one or more source BSO line snapshots.
    ProjectAllowedProductModel.hasMany(models.ProjectBsoLineProduct, {
        foreignKey: 'ProjectAllowedProductId',
        as: 'BsoLineProducts',
    })
}

export { ProjectAllowedProductModel }

export default {
    load,
    associates,
}

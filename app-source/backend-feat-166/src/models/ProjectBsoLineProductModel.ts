import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
    NonAttribute,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ProjectModel } from './ProjectModel'
import { ProjectAllowedProductModel } from './ProjectAllowedProductModel'
import { BcBlanketSalesOrderModel } from './BcBlanketSalesOrderModel'
import { BcBlanketSalesOrderLineModel } from './BcBlanketSalesOrderLineModel'
import { ProductMasterModel } from './ProductMasterModel'
import { ItemModel } from './ItemModel'

/**
 * Frozen mapping between a project allowed product and its source BC BSO line.
 */
class ProjectBsoLineProductModel extends Model<
    InferAttributes<ProjectBsoLineProductModel>,
    InferCreationAttributes<ProjectBsoLineProductModel>
> {
    declare id: CreationOptional<number>
    declare ProjectId: ForeignKey<ProjectModel['id']>
    declare ProjectAllowedProductId: ForeignKey<ProjectAllowedProductModel['id']>
    declare BcBlanketSalesOrderId: ForeignKey<BcBlanketSalesOrderModel['id']>
    declare BcBlanketSalesOrderLineId: ForeignKey<BcBlanketSalesOrderLineModel['id']>
    declare ProductMasterId: ForeignKey<ProductMasterModel['id']>
    declare ItemId: ForeignKey<ItemModel['id']> | null
    declare bcBlanketOrderNo: string
    declare bcBlanketOrderLineNo: number
    declare bcBlanketOrderLineItemNo: string | null
    declare lengthMm: number | null
    declare isActiveFromBc: CreationOptional<boolean>
    declare lastSyncedAt: CreationOptional<Date | null>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date | null>

    declare Project?: NonAttribute<ProjectModel>
    declare ProjectAllowedProduct?: NonAttribute<ProjectAllowedProductModel>
    declare BcBlanketSalesOrder?: NonAttribute<BcBlanketSalesOrderModel>
    declare BcBlanketSalesOrderLine?: NonAttribute<BcBlanketSalesOrderLineModel>
    declare ProductMaster?: NonAttribute<ProductMasterModel>
    declare Item?: NonAttribute<ItemModel>
}

/**
 * Registers the project-BSO line mapping table.
 */
const load = (sequelize: Sequelize) => {
    return ProjectBsoLineProductModel.init(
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
            ProjectAllowedProductId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            BcBlanketSalesOrderId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            BcBlanketSalesOrderLineId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            bcBlanketOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: false,
            },
            bcBlanketOrderLineNo: {
                type: DataTypes.INTEGER,
                allowNull: false,
            },
            bcBlanketOrderLineItemNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            lengthMm: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
            },
            isActiveFromBc: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },
            lastSyncedAt: {
                type: DataTypes.DATE,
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
            tableName: 'tb_project_bso_line_product',
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ['ProjectId', 'BcBlanketSalesOrderLineId'],
                    name: 'idx_project_bso_line_unique',
                },
                {
                    fields: ['ProjectId', 'ProductMasterId', 'lengthMm', 'bcBlanketOrderLineNo'],
                    name: 'idx_project_bso_line_project_product_length_line',
                },
            ],
        }
    )
}

/**
 * Wires project, BSO, product, and item associations for read-side joins.
 */
const associates = (models: TModels) => {
    ProjectBsoLineProductModel.belongsTo(models.Project, {
        foreignKey: 'ProjectId',
        as: 'Project',
    })
    ProjectBsoLineProductModel.belongsTo(models.ProjectAllowedProduct, {
        foreignKey: 'ProjectAllowedProductId',
        as: 'ProjectAllowedProduct',
    })
    ProjectBsoLineProductModel.belongsTo(models.BcBlanketSalesOrder, {
        foreignKey: 'BcBlanketSalesOrderId',
        as: 'BcBlanketSalesOrder',
    })
    ProjectBsoLineProductModel.belongsTo(models.BcBlanketSalesOrderLine, {
        foreignKey: 'BcBlanketSalesOrderLineId',
        as: 'BcBlanketSalesOrderLine',
    })
    ProjectBsoLineProductModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
    })
    ProjectBsoLineProductModel.belongsTo(models.Item, {
        foreignKey: 'ItemId',
        as: 'Item',
    })
}

export { ProjectBsoLineProductModel }

export default {
    load,
    associates,
}

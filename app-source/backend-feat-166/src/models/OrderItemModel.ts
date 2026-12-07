/**
 * OrderItemModel - Sequelize model for tb_order_item
 */
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    NonAttribute,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ProductMasterCategoryType, OrderItemStatusType } from '../constants/AppConstants'
import { OrderModel } from './OrderModel'
import { ProductMasterModel } from './ProductMasterModel'

class OrderItemModel extends Model<
    InferAttributes<OrderItemModel>,
    InferCreationAttributes<OrderItemModel>
> {
    // Primary key
    declare id: string

    // Relation
    declare OrderId: number

    // Reference
    declare ProductMasterId: string

    // Business Central BSO reference (optional MVP mapping)
    declare BcBlanketSalesOrderLineId: string | null
    declare bcBlanketOrderNo: string | null
    declare bcBlanketOrderLineNo: number | null
    declare bcBlanketOrderLineItemNo: string | null

    // Item hash for uniqueness
    declare itemHash: string

    // Snapshot: product identity
    declare snapProductCode: string
    declare snapProductName: string
    declare snapDescription: string | null
    declare snapDisplaySpecification: string | null

    // Category
    declare category: ProductMasterCategoryType

    // Panel-specific
    declare snapWidthMm: number | null
    declare snapDryWeightPerM2: number | null
    declare lengthMm: number | null

    // Accessory-specific
    declare snapUnitOfMeasure: string | null
    declare snapUnitWeightKg: number | null

    // Quantity & Weight
    declare displayOrder: number
    declare quantity: number
    /** Server-owned committed PANEL planning quantity, not actual produced quantity. */
    declare qtyProductionPlanned: CreationOptional<number>
    declare totalWeightKg: number
    declare qtyOut: number
    declare fulfillmentStatus: OrderItemStatusType

    /**
     * NOTE (2026-02-05 client change):
     * Stock out is being decoupled from orders and treated as manual stock logs.
     * This means qtyOut/fulfillmentStatus may no longer be updated by stock-out
     * flow and should not be treated as the source of truth for stock.
     */

    // Future item
    declare ItemId: string | null
    declare itemCode: string | null

    // Timestamps
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations
    declare Order?: NonAttribute<OrderModel>
    declare ProductMaster?: NonAttribute<ProductMasterModel>
    declare ReplacementClaimItems?: NonAttribute<any[]>
}

const load = (sequelize: Sequelize) => {
    return OrderItemModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            OrderId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            BcBlanketSalesOrderLineId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            bcBlanketOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            bcBlanketOrderLineNo: {
                type: DataTypes.INTEGER,
                allowNull: true,
            },
            bcBlanketOrderLineItemNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            itemHash: {
                type: DataTypes.CHAR(32),
                allowNull: false,
            },
            snapProductCode: {
                type: DataTypes.STRING(40),
                allowNull: false,
            },
            snapProductName: {
                type: DataTypes.STRING(150),
                allowNull: false,
            },
            snapDescription: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            snapDisplaySpecification: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            category: {
                type: DataTypes.ENUM('PANEL', 'ACCESSORY'),
                allowNull: false,
            },
            snapWidthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            snapDryWeightPerM2: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
            },
            lengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            snapUnitOfMeasure: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            snapUnitWeightKg: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
            },
            quantity: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            qtyProductionPlanned: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: 'Committed PANEL planning quantity in PCS, including produced commitments; not actual production',
            },
            displayOrder: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
            },
            totalWeightKg: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
            },
            qtyOut: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
            },
            fulfillmentStatus: {
                type: DataTypes.ENUM('PENDING', 'FULFILLED'),
                allowNull: false,
                defaultValue: 'PENDING',
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            itemCode: {
                type: DataTypes.STRING(40),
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
            tableName: 'tb_order_item',
            timestamps: true,
            defaultScope: {
                attributes: { exclude: ['itemHash'] },
            },
            scopes: {
                withItemHash: {
                    attributes: { include: ['itemHash'] },
                },
            },
        }
    )
}

const associates = (models: TModels) => {
    OrderItemModel.belongsTo(models.Order, {
        foreignKey: 'OrderId',
        as: 'Order',
    })
    OrderItemModel.belongsTo(models.ProductMaster, {
        foreignKey: 'ProductMasterId',
        as: 'ProductMaster',
    })
    OrderItemModel.hasMany(models.OrderReplacementClaimItem, {
        foreignKey: 'OrderItemId',
        as: 'ReplacementClaimItems',
    })
}

export { OrderItemModel }

export default {
    load,
    associates,
}

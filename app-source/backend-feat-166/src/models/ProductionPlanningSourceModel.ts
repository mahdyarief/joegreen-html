import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

/** Saved local planning facts; no operational QR/stock/BC side effects. */
class ProductionPlanningSourceModel extends Model<
    InferAttributes<ProductionPlanningSourceModel>,
    InferCreationAttributes<ProductionPlanningSourceModel>
> {
    declare id: string;
    declare ProductionPlanningId: string;
    declare sourceType: "SO" | "WITHOUT_SO" | "EXTRA";
    declare OrderId: number | null;
    declare OrderItemId: string | null;
    declare ProductMasterId: string;
    declare productCodeSnapshot: string;
    declare itemCodeSnapshot: string;
    declare productNameSnapshot: string;
    declare lengthMm: number;
    declare plannedQty: number;
    declare thicknessMm: number;
    declare diameterMm: number;
    declare minPcsPerBundle: number | null;
    declare maxPcsPerBundle: number | null;
    declare widthMm: number | null;
    declare dryWeightPerM2: string | null;
    declare densityUsedKgPerM3: number;
    declare isDensityEstimated: boolean;
    declare concreteVolumeM3: string | null;
    declare ItemId: CreationOptional<string | null>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register demand ownership and technical snapshots without materializing operational Items. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningSourceModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_production_planning",
            },
            sourceType: {
                type: DataTypes.ENUM("SO", "WITHOUT_SO", "EXTRA"),
                allowNull: false,
                comment: "Demand ownership",
            },
            OrderId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "FK to tb_order",
            },
            OrderItemId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                defaultValue: null,
                comment: "FK to tb_order_item",
            },
            ProductMasterId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_product_master",
            },
            productCodeSnapshot: {
                type: DataTypes.STRING(40),
                allowNull: false,
                comment: "Saved product code",
            },
            itemCodeSnapshot: {
                type: DataTypes.STRING(40),
                allowNull: false,
                comment: "Saved nonblank item code",
            },
            productNameSnapshot: {
                type: DataTypes.STRING(150),
                allowNull: false,
                comment: "Saved product label",
            },
            lengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Panel length in integer mm",
            },
            plannedQty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Selected source PCS in this plan",
            },
            thicknessMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved regular grouping thickness",
            },
            diameterMm: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: false,
                comment: "Saved grouping diameter; zero valid",
            },
            minPcsPerBundle: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Regular target minimum; null for Extra",
            },
            maxPcsPerBundle: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Regular PCS limit; null for Extra",
            },
            widthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Saved volume input width",
            },
            dryWeightPerM2: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
                defaultValue: null,
                comment: "Exact saved dry-weight input per square meter",
            },
            densityUsedKgPerM3: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Confirmed density or labeled estimate",
            },
            isDensityEstimated: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                comment: "True only when using estimated density",
            },
            concreteVolumeM3: {
                type: DataTypes.DECIMAL(16, 6),
                allowNull: true,
                defaultValue: null,
                comment: "Source volume normalized HALF_UP to six decimals",
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                comment:
                    "Canonical Item identity bound at Process; null in Draft",
                defaultValue: null,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                comment: "UTC creation timestamp",
            },
            updatedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                defaultValue: null,
                comment: "UTC last update timestamp",
            },
        },
        {
            sequelize,
            tableName: "tb_production_planning_source",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_source_order_item_unique",
                    fields: ["ProductionPlanningId", "OrderItemId"],
                },
            ],
        },
    );

/** Retain SO/Product provenance and planning ownership through explicit restricted relationships. */
const associates = (models: TModels) => {
    ProductionPlanningSourceModel.belongsTo(models.Item, {
        foreignKey: "ItemId",
        as: "Item",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });

    ProductionPlanningSourceModel.belongsTo(models.ProductionPlanning, {
        foreignKey: "ProductionPlanningId",
        as: "ProductionPlanning",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningSourceModel.belongsTo(models.Order, {
        foreignKey: "OrderId",
        as: "Order",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningSourceModel.belongsTo(models.OrderItem, {
        foreignKey: "OrderItemId",
        as: "OrderItem",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningSourceModel.belongsTo(models.ProductMaster, {
        foreignKey: "ProductMasterId",
        as: "ProductMaster",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningSourceModel.hasMany(models.ProductionPlanningPoLine, {
        foreignKey: "ProductionPlanningSourceId",
        as: "PoLines",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningSourceModel };
export default { load, associates };

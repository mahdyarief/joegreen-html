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
class ProductionPlanningPoLineModel extends Model<
    InferAttributes<ProductionPlanningPoLineModel>,
    InferCreationAttributes<ProductionPlanningPoLineModel>
> {
    declare id: string;
    declare ProductionPlanningPoId: string;
    declare ProductionPlanningSourceId: string;
    declare ProductionPlanningLaneId: string;
    declare allocatedQty: number;
    declare plannedBundles: CreationOptional<number>;
    declare stockInBundles: CreationOptional<number>;
    declare stockInPcs: CreationOptional<number>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register allocated source PCS and physical Lane ownership, including Extra origins. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningPoLineModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningPoId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_production_planning_po",
            },
            ProductionPlanningSourceId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_production_planning_source",
            },
            ProductionPlanningLaneId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_production_planning_lane",
            },
            allocatedQty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Positive source PCS allocated to PO/physical Lane",
            },
            plannedBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment:
                    "Original whole bundle count for this Source and physical Lane",
                defaultValue: 0,
            },
            stockInBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique allocation bundles that have reached Stock In",
                defaultValue: 0,
            },
            stockInPcs: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "PCS of allocation bundles that have reached Stock In",
                defaultValue: 0,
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
            tableName: "tb_production_planning_po_line",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_po_line_source_unique",
                    fields: [
                        "ProductionPlanningPoId",
                        "ProductionPlanningSourceId",
                    ],
                },
            ],
        },
    );

/** Connect each allocation to its PO, source, Lane and whole physical bundles. */
const associates = (models: TModels) => {
    ProductionPlanningPoLineModel.belongsTo(models.ProductionPlanningPo, {
        foreignKey: "ProductionPlanningPoId",
        as: "ProductionPlanningPo",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningPoLineModel.belongsTo(models.ProductionPlanningSource, {
        foreignKey: "ProductionPlanningSourceId",
        as: "ProductionPlanningSource",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningPoLineModel.belongsTo(models.ProductionPlanningLane, {
        foreignKey: "ProductionPlanningLaneId",
        as: "ProductionPlanningLane",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningPoLineModel.hasMany(models.ProductionPlanningBundle, {
        foreignKey: "ProductionPlanningPoLineId",
        as: "Bundles",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningPoLineModel };
export default { load, associates };

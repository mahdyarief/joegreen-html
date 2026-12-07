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
class ProductionPlanningPoModel extends Model<
    InferAttributes<ProductionPlanningPoModel>,
    InferCreationAttributes<ProductionPlanningPoModel>
> {
    declare id: string;
    declare ProductionPlanningId: string;
    declare ProductionPlanningLaneId: string | null;
    declare poType: "REGULAR" | "EXTRA";
    declare bcProdOrderNo: string | null;
    declare bcProductionOrderCreateStatus: number | null;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register local Regular/Extra PO grouping; nullable BC fields do not initiate integration. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningPoModel.init(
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
            ProductionPlanningLaneId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                defaultValue: null,
                comment: "FK to tb_production_planning_lane",
            },
            poType: {
                type: DataTypes.ENUM("REGULAR", "EXTRA"),
                allowNull: false,
                comment: "Local PO grouping; not a BC document",
            },
            bcProdOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
                defaultValue: null,
                comment: "BC-assigned document number; initially null",
            },
            bcProductionOrderCreateStatus: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "Existing BC create state; null until integration",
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
            tableName: "tb_production_planning_po",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_po_lane_unique",
                    fields: [
                        "ProductionPlanningId",
                        "ProductionPlanningLaneId",
                    ],
                },
            ],
        },
    );

/** Link PO ownership and its optional Regular Lane, retaining explicit child-first deletion. */
const associates = (models: TModels) => {
    ProductionPlanningPoModel.belongsTo(models.ProductionPlanning, {
        foreignKey: "ProductionPlanningId",
        as: "ProductionPlanning",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningPoModel.belongsTo(models.ProductionPlanningLane, {
        foreignKey: "ProductionPlanningLaneId",
        as: "ProductionPlanningLane",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningPoModel.hasMany(models.ProductionPlanningPoLine, {
        foreignKey: "ProductionPlanningPoId",
        as: "PoLines",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningPoModel };
export default { load, associates };

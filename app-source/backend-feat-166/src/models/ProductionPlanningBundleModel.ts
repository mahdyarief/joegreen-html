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
class ProductionPlanningBundleModel extends Model<
    InferAttributes<ProductionPlanningBundleModel>,
    InferCreationAttributes<ProductionPlanningBundleModel>
> {
    declare id: string;
    declare ProductionPlanningPoLineId: string;
    declare bundleCode: string | null;
    declare piecesCount: number;
    declare status: CreationOptional<
        "QR_GENERATED" | "IN_STOCK" | "STOCK_OUT" | "INVALID" | null
    >;
    declare FileId: CreationOptional<string | null>;
    declare stockInGapAt: CreationOptional<Date | null>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register one physical bundle; its planning code remains null until Process. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningBundleModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            ProductionPlanningPoLineId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_production_planning_po_line",
            },
            bundleCode: {
                type: DataTypes.STRING(52),
                allowNull: true,
                defaultValue: null,
                comment: "Issued planning bundle code; null in Draft",
            },
            piecesCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "PCS of one whole physical bundle",
            },
            status: {
                type: DataTypes.ENUM(
                    "QR_GENERATED",
                    "IN_STOCK",
                    "STOCK_OUT",
                    "INVALID",
                ),
                allowNull: true,
                comment:
                    "Operational eligibility; QR_GENERATED does not prove image generation",
                defaultValue: null,
            },
            FileId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                comment: "Future bundle QR image artifact",
                defaultValue: null,
            },
            stockInGapAt: {
                type: DataTypes.DATE,
                allowNull: true,
                comment:
                    "UTC committed Validate gap timestamp; not set for previously stocked bundles",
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
            tableName: "tb_production_planning_bundle",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_bundle_code_unique",
                    fields: ["bundleCode"],
                },
            ],
        },
    );

/** Retain allocation ownership without linking to operational QR or stock records. */
const associates = (models: TModels) => {
    ProductionPlanningBundleModel.belongsTo(models.Upload, {
        foreignKey: "FileId",
        as: "File",
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
    });

    ProductionPlanningBundleModel.belongsTo(models.ProductionPlanningPoLine, {
        foreignKey: "ProductionPlanningPoLineId",
        as: "ProductionPlanningPoLine",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningBundleModel };
export default { load, associates };

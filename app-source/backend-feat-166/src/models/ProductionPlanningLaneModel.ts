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
class ProductionPlanningLaneModel extends Model<
    InferAttributes<ProductionPlanningLaneModel>,
    InferCreationAttributes<ProductionPlanningLaneModel>
> {
    declare id: string;
    declare ProductionPlanningId: string;
    declare BcResourceId: string;
    declare laneCodeSnapshot: string;
    declare capacityMm: number;
    declare plannedBundles: CreationOptional<number>;
    declare plannedPcs: CreationOptional<string | number>;
    declare stockInBundles: CreationOptional<number>;
    declare stockInPcs: CreationOptional<string | number>;
    declare reportStatus: CreationOptional<
        "ON_CHECKING" | "COMPLETED" | "NOT_COMPLETED" | null
    >;
    declare stockInValidatedAt: CreationOptional<Date | null>;
    declare StockInValidatedByAccountId: CreationOptional<string | null>;
    declare stockInValidationNote: CreationOptional<string | null>;
    declare validatedGapBundles: CreationOptional<number | null>;
    declare validatedGapPcs: CreationOptional<string | number | null>;
    declare exportStatus: CreationOptional<
        "PENDING" | "PROCESSING" | "READY" | "FAILED" | null
    >;
    declare ExportUploadId: CreationOptional<string | null>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register the saved Resource identity, Lane code and capacity used by this planning revision. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningLaneModel.init(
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
            BcResourceId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_bc_resources",
            },
            laneCodeSnapshot: {
                type: DataTypes.STRING(20),
                allowNull: false,
                comment: "Saved physical Lane code",
            },
            capacityMm: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Accepted individual capacity in integer mm",
            },
            plannedBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Original planned bundles across all Source types",
                defaultValue: 0,
            },
            plannedPcs: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Original planned PCS across all Source types",
                defaultValue: 0,
            },
            stockInBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique bundles that have reached Stock In",
                defaultValue: 0,
            },
            stockInPcs: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "PCS of unique bundles that have reached Stock In",
                defaultValue: 0,
            },
            reportStatus: {
                type: DataTypes.ENUM(
                    "ON_CHECKING",
                    "COMPLETED",
                    "NOT_COMPLETED",
                ),
                allowNull: true,
                comment: "Lane closure status; null in Draft",
                defaultValue: null,
            },
            stockInValidatedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                comment: "UTC irreversible Lane validation timestamp",
                defaultValue: null,
            },
            StockInValidatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                comment: "Authenticated Lane validator",
                defaultValue: null,
            },
            stockInValidationNote: {
                type: DataTypes.STRING(1000),
                allowNull: true,
                comment: "Trimmed validation note; required at Validate",
                defaultValue: null,
            },
            validatedGapBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                comment: "Frozen unfulfilled bundle count at Validate",
                defaultValue: null,
            },
            validatedGapPcs: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
                comment: "Frozen unfulfilled PCS including non-SO gaps",
                defaultValue: null,
            },
            exportStatus: {
                type: DataTypes.ENUM(
                    "PENDING",
                    "PROCESSING",
                    "READY",
                    "FAILED",
                ),
                allowNull: true,
                comment:
                    "Lane PDF state; null in Draft; Process sets PENDING without enqueue",
                defaultValue: null,
            },
            ExportUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                comment: "Future Lane PDF artifact",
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
            tableName: "tb_production_planning_lane",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_lane_resource_unique",
                    fields: ["ProductionPlanningId", "BcResourceId"],
                },
            ],
        },
    );

/** Link physical Lane provenance and owned allocations without introducing a Lane booking. */
const associates = (models: TModels) => {
    ProductionPlanningLaneModel.belongsTo(models.Account, {
        foreignKey: "StockInValidatedByAccountId",
        as: "StockInValidatedByAccount",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningLaneModel.belongsTo(models.Upload, {
        foreignKey: "ExportUploadId",
        as: "ExportUpload",
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
    });

    ProductionPlanningLaneModel.belongsTo(models.ProductionPlanning, {
        foreignKey: "ProductionPlanningId",
        as: "ProductionPlanning",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningLaneModel.belongsTo(models.BcResource, {
        foreignKey: "BcResourceId",
        as: "BcResource",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningLaneModel.hasMany(models.ProductionPlanningPo, {
        foreignKey: "ProductionPlanningLaneId",
        as: "Pos",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningLaneModel.hasMany(models.ProductionPlanningPoLine, {
        foreignKey: "ProductionPlanningLaneId",
        as: "PoLines",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningLaneModel };
export default { load, associates };

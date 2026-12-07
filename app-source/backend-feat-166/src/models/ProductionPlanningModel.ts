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
class ProductionPlanningModel extends Model<
    InferAttributes<ProductionPlanningModel>,
    InferCreationAttributes<ProductionPlanningModel>
> {
    declare id: string;
    declare code: string;
    declare status: CreationOptional<"DRAFT" | "PROCESSED">;
    declare productionDueDate: string;
    declare YardConfigurationId: string;
    declare yardCodeSnapshot: string;
    declare sourceCategory:
        | "SALES_ORDER_ONLY"
        | "SALES_ORDER_CUSTOM"
        | "WITHOUT_SALES_ORDER";
    declare salesOrderCount: number;
    declare laneCount: number;
    declare totalPcs: string | number;
    declare totalBundles: number;
    declare totalLengthMm: string | number;
    declare concreteVolumeM3: string | null;
    declare volumeState: "COMPLETE" | "PARTIAL";
    declare version: CreationOptional<number>;
    declare CreatedByAccountId: string;
    declare ProcessedByAccountId: string | null;
    declare processedAt: Date | null;
    declare processIdempotencyKey: string | null;
    declare processRequestHash: string | null;
    declare stockInBundles: CreationOptional<number>;
    declare stockInPcs: CreationOptional<string | number>;
    declare completedLaneCount: CreationOptional<number>;
    declare notCompletedLaneCount: CreationOptional<number>;
    declare reportStatus: CreationOptional<
        "ON_CHECKING" | "FULL_STOCK_IN" | "PARTIAL_STOCK_IN" | null
    >;
    declare stockOutBundles: CreationOptional<number>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: Date | null;
}

/** Register the planning header and atomic summary/Process identity fields with the shared loader. */
const load = (sequelize: Sequelize) =>
    ProductionPlanningModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            code: {
                type: DataTypes.STRING(20),
                allowNull: false,
                comment: "Unique monthly planning code",
            },
            status: {
                type: DataTypes.ENUM("DRAFT", "PROCESSED"),
                allowNull: false,
                defaultValue: "DRAFT",
                comment: "Local planning lifecycle",
            },
            productionDueDate: {
                type: DataTypes.DATEONLY,
                allowNull: false,
                comment: "Production date without timezone",
            },
            YardConfigurationId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_yard_configuration",
            },
            yardCodeSnapshot: {
                type: DataTypes.STRING(20),
                allowNull: false,
                comment: "Yard code captured on Save/Process",
            },
            sourceCategory: {
                type: DataTypes.ENUM(
                    "SALES_ORDER_ONLY",
                    "SALES_ORDER_CUSTOM",
                    "WITHOUT_SALES_ORDER",
                ),
                allowNull: false,
                comment: "Server-derived source classification",
            },
            salesOrderCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Distinct referenced SO count",
            },
            laneCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Allocated physical Lane count",
            },
            totalPcs: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Total regular and Extra PCS",
            },
            totalBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Total physical bundles",
            },
            totalLengthMm: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Combined panel length in integer mm",
            },
            concreteVolumeM3: {
                type: DataTypes.DECIMAL(16, 6),
                allowNull: true,
                defaultValue: null,
                comment: "Normalized source volume subtotal in cubic meters",
            },
            volumeState: {
                type: DataTypes.ENUM("COMPLETE", "PARTIAL"),
                allowNull: false,
                comment: "Availability and estimate classification",
            },
            version: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Optimistic Draft revision",
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to tb_account",
            },
            ProcessedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                defaultValue: null,
                comment: "FK to tb_account",
            },
            processedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                defaultValue: null,
                comment: "UTC Process timestamp; null in Draft",
            },
            processIdempotencyKey: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                defaultValue: null,
                comment: "Committed Process UUID; null in Draft",
            },
            processRequestHash: {
                type: DataTypes.CHAR(64),
                allowNull: true,
                defaultValue: null,
                comment: "Normalized Process SHA-256 hex digest",
            },
            stockInBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique planning bundles that have reached Stock In",
                defaultValue: 0,
            },
            stockInPcs: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment:
                    "PCS of unique planning bundles that have reached Stock In",
                defaultValue: 0,
            },
            completedLaneCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved Lanes closed by complete first Stock In",
                defaultValue: 0,
            },
            notCompletedLaneCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Saved Lanes closed by irreversible gap Validate",
                defaultValue: 0,
            },
            reportStatus: {
                type: DataTypes.ENUM(
                    "ON_CHECKING",
                    "FULL_STOCK_IN",
                    "PARTIAL_STOCK_IN",
                ),
                allowNull: true,
                comment: "Planning report closure status; null in Draft",
                defaultValue: null,
            },
            stockOutBundles: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Unique planning bundles that have reached Stock Out",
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
            tableName: "tb_production_planning",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "idx_planning_code_unique",
                    fields: ["code"],
                },
                {
                    unique: true,
                    name: "idx_planning_processIdempotencyKey_unique",
                    fields: ["processIdempotencyKey"],
                },
            ],
        },
    );

/** Link actors, Yard and owned collections while preserving RESTRICT deletion semantics. */
const associates = (models: TModels) => {
    ProductionPlanningModel.belongsTo(models.YardConfiguration, {
        foreignKey: "YardConfigurationId",
        as: "YardConfiguration",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningModel.belongsTo(models.Account, {
        foreignKey: "CreatedByAccountId",
        as: "CreatedByAccount",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningModel.belongsTo(models.Account, {
        foreignKey: "ProcessedByAccountId",
        as: "ProcessedByAccount",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningModel.hasMany(models.ProductionPlanningSource, {
        foreignKey: "ProductionPlanningId",
        as: "Sources",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningModel.hasMany(models.ProductionPlanningLane, {
        foreignKey: "ProductionPlanningId",
        as: "Lanes",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    ProductionPlanningModel.hasMany(models.ProductionPlanningPo, {
        foreignKey: "ProductionPlanningId",
        as: "Pos",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { ProductionPlanningModel };
export default { load, associates };

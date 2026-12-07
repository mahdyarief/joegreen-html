import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

/** Append-only local inventory evidence; no legacy QR/BC writer coupling. */
class InventoryMovementBundleModel extends Model<
    InferAttributes<InventoryMovementBundleModel>,
    InferCreationAttributes<InventoryMovementBundleModel>
> {
    declare id: CreationOptional<string | number>;
    declare InventoryMovementId: string | number;
    declare ProductionPlanningBundleId: string;
    declare piecesCount: number;
    declare laneCodeSnapshot: string;
    declare createdAt: Date;
    declare updatedAt: CreationOptional<Date | null>;
}

const load = (sequelize: Sequelize) =>
    InventoryMovementBundleModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Auto-increment movement detail identity",
                autoIncrement: true,
                primaryKey: true,
            },
            InventoryMovementId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Owning inventory event",
            },
            ProductionPlanningBundleId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "Physical Planning Bundle identity",
            },
            piecesCount: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: false,
                comment: "Positive whole PCS snapshot at movement time",
            },
            laneCodeSnapshot: {
                type: DataTypes.STRING(20),
                allowNull: false,
                comment: "Saved production Lane origin, not warehouse location",
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                comment: "UTC detail event timestamp",
            },
            updatedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                comment: "UTC last update timestamp",
                defaultValue: null,
            },
        },
        {
            sequelize,
            tableName: "tb_inventory_movement_bundle",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    name: "uq_inventory_movement_bundle",
                    fields: [
                        "InventoryMovementId",
                        "ProductionPlanningBundleId",
                    ],
                },
            ],
        },
    );

const associates = (models: TModels) => {
    InventoryMovementBundleModel.belongsTo(models.InventoryMovement, {
        foreignKey: "InventoryMovementId",
        as: "InventoryMovement",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    InventoryMovementBundleModel.belongsTo(models.ProductionPlanningBundle, {
        foreignKey: "ProductionPlanningBundleId",
        as: "ProductionPlanningBundle",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { InventoryMovementBundleModel };
export default { load, associates };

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
class InventoryMovementModel extends Model<
    InferAttributes<InventoryMovementModel>,
    InferCreationAttributes<InventoryMovementModel>
> {
    declare id: CreationOptional<string | number>;
    declare movementCode: string;
    declare ItemId: string;
    declare CreatedByAccountId: string;
    declare movementType: "IN" | "OUT";
    declare qty: number;
    declare qtyBefore: number;
    declare qtyAfter: number;
    declare refType: "PRODUCTION_PLANNING" | "ADJUSTMENT";
    declare refId: string;
    declare refCode: string;
    declare UndoOfInventoryMovementId: CreationOptional<string | number | null>;
    declare undoReasonCode: CreationOptional<string | null>;
    declare undoNote: CreationOptional<string | null>;
    declare createdAt: Date;
    declare updatedAt: CreationOptional<Date | null>;
}

const load = (sequelize: Sequelize) =>
    InventoryMovementModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: false,
                comment: "Auto-increment inventory movement identity",
                autoIncrement: true,
                primaryKey: true,
            },
            movementCode: {
                type: DataTypes.STRING(30),
                allowNull: false,
                comment: "Monthly MV movement code",
                unique: true,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "Item whose physical balance changed",
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "Authenticated movement actor",
            },
            movementType: {
                type: DataTypes.ENUM("IN", "OUT"),
                allowNull: false,
                comment: "Physical movement direction",
            },
            qty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Positive whole PCS moved; equals detail PCS sum",
            },
            qtyBefore: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Item balance before this event",
            },
            qtyAfter: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Item balance after this event",
            },
            refType: {
                type: DataTypes.ENUM("PRODUCTION_PLANNING", "ADJUSTMENT"),
                allowNull: false,
                comment: "Reference type; Adjustment writer deferred",
            },
            refId: {
                type: DataTypes.STRING(36),
                allowNull: false,
                comment: "Server-validated polymorphic reference identity",
            },
            refCode: {
                type: DataTypes.STRING(50),
                allowNull: false,
                comment: "Immutable source code snapshot",
            },
            UndoOfInventoryMovementId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
                comment: "Future one-compensation link; normal movement null",
                defaultValue: null,
                unique: true,
            },
            undoReasonCode: {
                type: DataTypes.STRING(32),
                allowNull: true,
                comment: "Future Undo reason; writer deferred",
                defaultValue: null,
            },
            undoNote: {
                type: DataTypes.STRING(255),
                allowNull: true,
                comment: "Future Undo note; writer deferred",
                defaultValue: null,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                comment: "UTC movement event timestamp",
            },
            updatedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                comment: "UTC last update timestamp",
                defaultValue: null,
            },
        },
        { sequelize, tableName: "tb_inventory_movement", timestamps: true },
    );

const associates = (models: TModels) => {
    InventoryMovementModel.belongsTo(models.Item, {
        foreignKey: "ItemId",
        as: "Item",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    InventoryMovementModel.belongsTo(models.Account, {
        foreignKey: "CreatedByAccountId",
        as: "CreatedByAccount",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
    InventoryMovementModel.belongsTo(models.InventoryMovement, {
        foreignKey: "UndoOfInventoryMovementId",
        as: "UndoOfInventoryMovement",
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
    });
    InventoryMovementModel.hasMany(models.InventoryMovementBundle, {
        foreignKey: "InventoryMovementId",
        as: "Bundles",
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
    });
};

export { InventoryMovementModel };
export default { load, associates };

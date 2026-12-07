import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
    NonAttribute,
} from "sequelize";
import { TModels } from "../types/TModels";
import { ItemModel } from "./ItemModel";
import type { AccountModel } from "./AccountModel";
import {
    STOCK_MOVEMENT,
    StockMovementRefType,
    StockMovementType,
    StockMovementUndoReasonType,
} from "../constants/AppConstants";

class StockMovementModel extends Model<
    InferAttributes<StockMovementModel>,
    InferCreationAttributes<StockMovementModel>
> {
    declare id: CreationOptional<number>;
    declare movementCode: string | null;
    declare UndoOfStockMovementId: ForeignKey<number> | null;
    declare undoReasonCode: StockMovementUndoReasonType | null;
    declare undoNote: string | null;
    declare ItemId: ForeignKey<ItemModel["id"]>;
    /** Authenticated account that created this ledger entry; null for legacy rows. */
    declare CreatedByAccountId: ForeignKey<AccountModel["id"]> | null;
    declare movementType: StockMovementType;
    declare qty: number;
    declare qtyBefore: number;
    declare qtyAfter: number;
    /**
     * Reference type for stock movement.
     *
     * NOTE (2026-02-05 client change):
     * - Active flows now use BATCH reference for stock-in and stock-out-manual.
     * - ORDER_ITEM remains for legacy order-linked stock-out data.
     * - MANUAL is kept for backward compatibility with historical records.
     */
    declare refType: StockMovementRefType;
    /**
     * Reference ID for refType.
     *
     * NOTE (2026-02-05 client change):
     * - BATCH → refId = tb_qr_batch.id
     * - ORDER_ITEM → refId = tb_order_item.id (legacy)
     * - MANUAL → refId = STOCK_MOVEMENT.MANUAL_REF_ID (00000000-0000-0000-0000-000000000000)
     */
    declare refId: string;
    declare refCode: string;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;

    // Associations
    declare Item?: ItemModel;
    /** Minimal creator details loaded by read use cases when needed. */
    declare CreatedByAccount?: AccountModel | null;
    declare UndoOf?: NonAttribute<StockMovementModel | null>;
    declare UndoneBy?: NonAttribute<StockMovementModel | null>;
}

const load = (sequelize: Sequelize) => {
    return StockMovementModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            movementCode: {
                type: DataTypes.STRING(
                    STOCK_MOVEMENT.FIELD_MAX_LENGTH.MOVEMENT_CODE,
                ),
                allowNull: true,
            },
            UndoOfStockMovementId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
            },
            undoReasonCode: {
                type: DataTypes.STRING(
                    STOCK_MOVEMENT.FIELD_MAX_LENGTH.UNDO_REASON_CODE,
                ),
                allowNull: true,
            },
            undoNote: {
                type: DataTypes.STRING(
                    STOCK_MOVEMENT.FIELD_MAX_LENGTH.UNDO_NOTE,
                ),
                allowNull: true,
            },
            ItemId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            movementType: {
                type: DataTypes.ENUM(...Object.values(STOCK_MOVEMENT.TYPE)),
                allowNull: false,
            },
            qty: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            qtyBefore: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            qtyAfter: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
            },
            refType: {
                type: DataTypes.ENUM(...Object.values(STOCK_MOVEMENT.REF_TYPE)),
                allowNull: false,
            },
            refId: {
                type: DataTypes.STRING(36),
                allowNull: false,
            },
            refCode: {
                type: DataTypes.STRING(50),
                allowNull: false,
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
            tableName: "tb_stock_movement",
            timestamps: true,
            indexes: [
                {
                    name: "idx_stock_movement_code_unique",
                    unique: true,
                    fields: ["movementCode"],
                },
                {
                    name: "idx_stock_movement_undo_of_unique",
                    unique: true,
                    fields: ["UndoOfStockMovementId"],
                },
                {
                    name: "idx_stock_movement_item_created_id",
                    fields: ["ItemId", "createdAt", "id"],
                },
            ],
        },
    );
};

const associates = (models: TModels) => {
    StockMovementModel.belongsTo(models.Item, {
        foreignKey: "ItemId",
        as: "Item",
    });
    // Keep creator lookup optional because historical movements have no author.
    StockMovementModel.belongsTo(models.Account, {
        foreignKey: "CreatedByAccountId",
        as: "CreatedByAccount",
    });
    StockMovementModel.hasMany(models.StockMovementBundle, {
        foreignKey: "StockMovementId",
        as: "Bundles",
    });
    StockMovementModel.belongsTo(models.StockMovement, {
        foreignKey: "UndoOfStockMovementId",
        as: "UndoOf",
    });
    StockMovementModel.hasOne(models.StockMovement, {
        foreignKey: "UndoOfStockMovementId",
        as: "UndoneBy",
    });
};

export { StockMovementModel };

export default {
    load,
    associates,
};

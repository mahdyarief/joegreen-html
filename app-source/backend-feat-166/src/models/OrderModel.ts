/**
 * OrderModel - Sequelize model for tb_order
 */
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    NonAttribute,
} from "sequelize";
import { TModels } from "../types/TModels";
import {
    ORDER,
    OrderStatusType,
    TruckSizeType,
    OrderFulfillmentMethodType,
    OrderCreationModeType,
    OrderDeliveryPeriodType,
} from "../constants/AppConstants";
import { ProjectModel } from "./ProjectModel";
import { TruckModel } from "./TruckModel";
import { AccountModel } from "./AccountModel";
import { UploadModel } from "./UploadModel";

class OrderModel extends Model<
    InferAttributes<OrderModel>,
    InferCreationAttributes<OrderModel>
> {
    // Primary key
    declare id: CreationOptional<number>;

    // Business code
    declare orderCode: string;

    // Fulfillment
    declare fulfillmentMethod: OrderFulfillmentMethodType;

    // Descriptive metadata; legacy orders and self collection may have no selection.
    declare orderCreationMode: OrderCreationModeType | null;
    declare deliveryPeriod: OrderDeliveryPeriodType | null;

    // Relations (FK)
    declare ProjectId: string;
    declare TruckId: string | null;
    declare CreatedByAccountId: string;

    // Number of trucks allocated to this individual order.
    declare truckCount: number | null;

    // Status
    declare status: OrderStatusType;
    /** First successful local confirmation instant; legacy remains null. */
    declare firstConfirmedAt: Date | null;

    // Truck snapshot
    declare truckSize: TruckSizeType | null;
    declare truckMaxLoadTon: number | null;
    declare truckBelowToleranceTon: number | null;
    declare truckAboveToleranceTon: number | null;

    // Delivery option
    declare lorryCrane: boolean | null;

    // Weight
    declare totalWeightKg: number;

    // Delivery period
    declare deliveryStartDate: string;
    declare deliveryEndDate: string;

    // Shipping address
    declare shippingName: string | null;
    declare shippingCompany: string | null;
    /**
     * @deprecated Kept only for backward compatibility with existing order
     * snapshots and API payloads. New shipping contact display and PDF output
     * use shippingName, sourced from Project.shipToContact.
     */
    declare shippingPhone: string | null;
    declare shippingAddress: string | null;
    declare postalCode: string | null;
    declare shippingOtherDetails: string | null;

    // Customer reference
    /** Editable normalized reference; legacy rows are not backfilled automatically. */
    declare customerPoBase: string | null;
    /** Immutable allocated identity, also stored for blank bases; null is retained for legacy rows. */
    declare customerPoSuffix: string | null;
    /** Persisted final reference used by readers; never copied from a client-supplied final PO. */
    declare customerPoNumber: string | null;

    // Business Central BSO reference (optional MVP mapping)
    declare BcBlanketSalesOrderId: string | null;
    declare bcBlanketOrderNo: string | null;

    // Rejection note
    declare rejectNote: string | null;
    declare isCustomerEditAllowed: boolean;
    declare customerEditAllowedByAccountId: string | null;

    // Delivery documents
    declare deliveryOrderFileId: string | null;
    declare proofOfDeliveryFileId: string | null;

    // Delivery metadata (legacy flow)
    declare proofOfDeliveryDate: Date | null;
    declare actualDeliveryDate: Date | null;
    // Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)
    // Purpose: True when all PANEL items are fulfilled
    declare isFulfilled: boolean;
    /**
     * NOTE (2026-02-05 client change):
     * Order fulfillment is managed outside this backend. Keep this flag for
     * existing readers, but do not treat it as real stock/delivery state.
     * Stock out is being decoupled from orders (manual stock-out).
     */

    // Timestamps
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;

    // Associations (for typing)
    declare Project?: NonAttribute<ProjectModel>;
    declare Truck?: NonAttribute<TruckModel>;
    declare CreatedByAccount?: NonAttribute<AccountModel>;
    declare CustomerEditAllowedByAccount?: NonAttribute<AccountModel>;
    declare DeliveryOrderFile?: NonAttribute<UploadModel>;
    declare ProofOfDeliveryFile?: NonAttribute<UploadModel>;
    declare ReplacementClaims?: NonAttribute<any[]>;
    declare ChangeLogs?: NonAttribute<any[]>;
}

const load = (sequelize: Sequelize) => {
    return OrderModel.init(
        {
            id: {
                type: DataTypes.BIGINT.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            orderCode: {
                type: DataTypes.STRING(35),
                allowNull: false,
                unique: true,
            },
            firstConfirmedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                defaultValue: null,
                comment:
                    "UTC first successful local confirmation; no legacy backfill",
            },
            fulfillmentMethod: {
                type: DataTypes.ENUM("DELIVERY", "SELF_COLLECTION"),
                allowNull: false,
                defaultValue: "DELIVERY",
            },
            orderCreationMode: {
                type: DataTypes.ENUM(...Object.values(ORDER.CREATION_MODE)),
                allowNull: true,
                defaultValue: null,
                comment:
                    "Delivery creation mode; null for legacy/self collection, cleared on switch to self collection; never replayed on edit",
            },
            deliveryPeriod: {
                type: DataTypes.ENUM(...Object.values(ORDER.DELIVERY_PERIOD)),
                allowNull: true,
                defaultValue: null,
                comment:
                    "Selected delivery period; null for legacy/self collection or when edited dates no longer match the selection",
            },
            ProjectId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            TruckId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
            },
            truckCount: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
                defaultValue: 1,
            },
            status: {
                type: DataTypes.ENUM(
                    "order_created",
                    "order_rejected_by_customer",
                    "order_sent",
                    "order_rejected_by_admin",
                    "order_confirmed",
                    "order_cancelled",
                    "on_delivery",
                    "delivered",
                ),
                allowNull: false,
                defaultValue: "order_created",
            },
            truckSize: {
                type: DataTypes.ENUM("STANDARD", "MEDIUM", "LARGE"),
                allowNull: true,
            },
            truckMaxLoadTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: true,
            },
            truckBelowToleranceTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: true,
            },
            truckAboveToleranceTon: {
                type: DataTypes.DECIMAL(5, 2),
                allowNull: true,
            },
            lorryCrane: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                defaultValue: false,
            },
            totalWeightKg: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
            },
            deliveryStartDate: {
                type: DataTypes.DATEONLY,
                allowNull: false,
            },
            deliveryEndDate: {
                type: DataTypes.DATEONLY,
                allowNull: false,
            },
            shippingName: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            shippingCompany: {
                type: DataTypes.STRING(150),
                allowNull: true,
            },
            // Deprecated compatibility snapshot. Do not use for new display/PDF behavior.
            shippingPhone: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            shippingAddress: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            postalCode: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            shippingOtherDetails: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            customerPoBase: {
                type: DataTypes.STRING(ORDER.CUSTOMER_PO.MAX_BASE_LENGTH),
                allowNull: true,
            },
            customerPoSuffix: {
                type: DataTypes.CHAR(ORDER.CUSTOMER_PO.SUFFIX_LENGTH),
                allowNull: true,
            },
            customerPoNumber: {
                type: DataTypes.STRING(ORDER.CUSTOMER_PO.MAX_NUMBER_LENGTH),
                allowNull: true,
            },
            BcBlanketSalesOrderId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            bcBlanketOrderNo: {
                type: DataTypes.STRING(20),
                allowNull: true,
            },
            rejectNote: {
                type: DataTypes.STRING(1000),
                allowNull: true,
            },
            isCustomerEditAllowed: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            customerEditAllowedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            deliveryOrderFileId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            proofOfDeliveryFileId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            proofOfDeliveryDate: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            actualDeliveryDate: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            isFulfilled: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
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
            tableName: "tb_order",
            timestamps: true,
            // Multiple NULL legacy suffixes are allowed; generated non-null identities must be unique.
            indexes: [
                {
                    name: "idx_order_customer_po_suffix_unique",
                    unique: true,
                    fields: ["customerPoSuffix"],
                },
            ],
        },
    );
};

const associates = (models: TModels) => {
    OrderModel.belongsTo(models.Project, {
        foreignKey: "ProjectId",
        as: "Project",
    });
    OrderModel.belongsTo(models.Truck, {
        foreignKey: "TruckId",
        as: "Truck",
    });
    OrderModel.belongsTo(models.Account, {
        foreignKey: "CreatedByAccountId",
        as: "CreatedByAccount",
    });
    OrderModel.belongsTo(models.Account, {
        foreignKey: "customerEditAllowedByAccountId",
        as: "CustomerEditAllowedByAccount",
    });
    OrderModel.hasMany(models.OrderItem, {
        foreignKey: "OrderId",
        as: "Items",
    });
    OrderModel.hasMany(models.OrderStatusLog, {
        foreignKey: "OrderId",
        as: "StatusLogs",
    });
    OrderModel.hasMany(models.OrderReplacementClaim, {
        foreignKey: "OrderId",
        as: "ReplacementClaims",
    });
    OrderModel.hasMany(models.OrderChangeLog, {
        foreignKey: "OrderId",
        as: "ChangeLogs",
    });
    // Upload file associations
    OrderModel.belongsTo(models.Upload, {
        foreignKey: "deliveryOrderFileId",
        as: "DeliveryOrderFile",
    });
    OrderModel.belongsTo(models.Upload, {
        foreignKey: "proofOfDeliveryFileId",
        as: "ProofOfDeliveryFile",
    });
};

export { OrderModel };

export default {
    load,
    associates,
};

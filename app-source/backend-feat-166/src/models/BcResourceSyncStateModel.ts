import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

class BcResourceSyncStateModel extends Model<
    InferAttributes<BcResourceSyncStateModel>,
    InferCreationAttributes<BcResourceSyncStateModel>
> {
    declare id: string;
    declare tenantId: string;
    declare environment: string;
    declare companyId: string;
    declare snapshotVersion: CreationOptional<number>;
    declare LastPublishedRunId: CreationOptional<number | null>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

const load = (sequelize: Sequelize) =>
    BcResourceSyncStateModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            tenantId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "Server-configured BC tenant UUID",
            },
            environment: {
                type: DataTypes.STRING(100),
                allowNull: false,
                comment: "Server-configured BC environment",
            },
            companyId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "Server-configured BC Production company UUID",
            },
            snapshotVersion: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: "Successfully published Resource snapshot version",
            },
            LastPublishedRunId: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
                defaultValue: null,
                comment: "FK to last successfully published integration run",
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                comment: "UTC creation timestamp",
            },
            updatedAt: DataTypes.DATE,
        },
        {
            sequelize,
            tableName: "tb_bc_resource_sync_state",
            timestamps: true,
        },
    );

const associates = (models: TModels) => {
    BcResourceSyncStateModel.belongsTo(models.BcIntegrationRun, {
        foreignKey: "LastPublishedRunId",
        as: "LastPublishedRun",
    });
};

export { BcResourceSyncStateModel };
export default { load, associates };

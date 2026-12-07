import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

class YardConfigurationModel extends Model<
    InferAttributes<YardConfigurationModel>,
    InferCreationAttributes<YardConfigurationModel>
> {
    declare id: string;
    declare YardCandidateId: string;
    declare name: string;
    declare status: CreationOptional<"ACTIVE" | "INACTIVE">;
    declare version: CreationOptional<number>;
    declare CreatedByAccountId: string;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

const load = (sequelize: Sequelize) =>
    YardConfigurationModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            YardCandidateId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                unique: true,
                comment: "FK to worker-owned Yard candidate",
            },
            name: {
                type: DataTypes.STRING(150),
                allowNull: false,
                comment: "Admin-owned Yard name",
            },
            status: {
                type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
                allowNull: false,
                defaultValue: "ACTIVE",
                comment: "Admin-owned local business status",
            },
            version: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Configuration Save conflict version",
            },
            CreatedByAccountId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to creator account",
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                comment: "UTC creation timestamp",
            },
            updatedAt: DataTypes.DATE,
        },
        { sequelize, tableName: "tb_yard_configuration", timestamps: true },
    );

const associates = (models: TModels) => {
    YardConfigurationModel.belongsTo(models.YardCandidate, {
        foreignKey: "YardCandidateId",
        as: "YardCandidate",
    });
    YardConfigurationModel.belongsTo(models.Account, {
        foreignKey: "CreatedByAccountId",
        as: "CreatedByAccount",
    });
    YardConfigurationModel.hasMany(models.YardLaneConfiguration, {
        foreignKey: "YardConfigurationId",
        as: "Lanes",
    });
};

export { YardConfigurationModel };
export default { load, associates };

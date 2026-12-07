import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

class YardCandidateModel extends Model<
    InferAttributes<YardCandidateModel>,
    InferCreationAttributes<YardCandidateModel>
> {
    declare id: string;
    declare code: string;
    declare suggestedName: string;
    declare availableLaneCount: CreationOptional<number>;
    declare membershipVersion: CreationOptional<number>;
    declare lastSyncedAt: Date;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

const load = (sequelize: Sequelize) =>
    YardCandidateModel.init(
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
                unique: true,
                comment: "Unique Yard candidate code",
            },
            suggestedName: {
                type: DataTypes.STRING(100),
                allowNull: false,
                comment: "BC representative label; fallback to Yard code",
            },
            availableLaneCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                comment: "Current available eligible Lane count",
            },
            membershipVersion: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
                comment: "Membership and availability conflict version",
            },
            lastSyncedAt: {
                type: DataTypes.DATE,
                allowNull: false,
                comment: "Last successfully published candidate refresh",
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                comment: "UTC creation timestamp",
            },
            updatedAt: DataTypes.DATE,
        },
        { sequelize, tableName: "tb_yard_candidate", timestamps: true },
    );

const associates = (models: TModels) => {
    YardCandidateModel.hasMany(models.BcResource, {
        foreignKey: "YardCandidateId",
        as: "Resources",
    });
    YardCandidateModel.hasOne(models.YardConfiguration, {
        foreignKey: "YardCandidateId",
        as: "Configuration",
    });
};

export { YardCandidateModel };
export default { load, associates };

import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";
import { TModels } from "../types/TModels";

class YardLaneConfigurationModel extends Model<
    InferAttributes<YardLaneConfigurationModel>,
    InferCreationAttributes<YardLaneConfigurationModel>
> {
    declare id: string;
    declare YardConfigurationId: string;
    declare BcResourceId: string;
    declare capacityMeters: CreationOptional<string | number | null>;
    declare resourceAvailabilityVersion: number;
    declare resourceNameSnapshot: string;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

const load = (sequelize: Sequelize) =>
    YardLaneConfigurationModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                primaryKey: true,
                comment: "Primary key (application-generated UUID v7)",
            },
            YardConfigurationId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to Yard configuration",
            },
            BcResourceId: {
                type: DataTypes.CHAR(36),
                allowNull: false,
                comment: "FK to retained BC Resource identity",
            },
            capacityMeters: {
                type: DataTypes.DECIMAL(7, 3),
                allowNull: true,
                defaultValue: null,
                comment: "Capacity in meters; null for Missing history",
            },
            resourceAvailabilityVersion: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                comment: "Resource availability version captured on Save",
            },
            resourceNameSnapshot: {
                type: DataTypes.STRING(100),
                allowNull: false,
                comment: "Saved Resource label for historical display",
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
            tableName: "tb_yard_lane_configuration",
            timestamps: true,
        },
    );

const associates = (models: TModels) => {
    YardLaneConfigurationModel.belongsTo(models.YardConfiguration, {
        foreignKey: "YardConfigurationId",
        as: "YardConfiguration",
    });
    YardLaneConfigurationModel.belongsTo(models.BcResource, {
        foreignKey: "BcResourceId",
        as: "BcResource",
    });
};

export { YardLaneConfigurationModel };
export default { load, associates };

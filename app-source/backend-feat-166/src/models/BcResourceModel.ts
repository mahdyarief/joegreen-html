import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from "sequelize";

import { TModels } from "../types/TModels";

class BcResourceModel extends Model<
    InferAttributes<BcResourceModel>,
    InferCreationAttributes<BcResourceModel>
> {
    declare id: string;
    declare bcId: string | null;
    declare no: string;
    declare name: string | null;
    declare name2: string | null;
    declare rawPayload: Record<string, unknown>;
    declare lastSyncedAt: Date;
    declare isActiveFromBc: CreationOptional<boolean>;
    declare YardCandidateId: CreationOptional<string | null>;
    declare availabilityVersion: CreationOptional<number>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

const load = (sequelize: Sequelize) => {
    return BcResourceModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            bcId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            no: {
                type: DataTypes.STRING(20),
                allowNull: false,
                unique: true,
            },
            name: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            name2: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            rawPayload: {
                type: DataTypes.JSON,
                allowNull: false,
            },
            lastSyncedAt: {
                type: DataTypes.DATE,
                allowNull: false,
            },
            isActiveFromBc: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
            YardCandidateId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
                defaultValue: null,
            },
            availabilityVersion: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 1,
            },
        },
        {
            sequelize,
            tableName: "tb_bc_resources",
            timestamps: true,
        },
    );
};

const associates = (models: TModels) => {
    BcResourceModel.belongsTo(models.YardCandidate, {
        foreignKey: "YardCandidateId",
        as: "YardCandidate",
    });
};

export { BcResourceModel };

export default {
    load,
    associates,
};

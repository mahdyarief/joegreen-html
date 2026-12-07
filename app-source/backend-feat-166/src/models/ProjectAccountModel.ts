import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
    ForeignKey,
} from 'sequelize'
import { TModels } from '../types/TModels'
import { ProjectModel } from './ProjectModel'
import { AccountModel } from './AccountModel'

class ProjectAccountModel extends Model<
    InferAttributes<ProjectAccountModel>,
    InferCreationAttributes<ProjectAccountModel>
> {
    declare ProjectId: ForeignKey<ProjectModel['id']>
    declare AccountId: ForeignKey<AccountModel['id']>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>

    // Associations (for eager loading)
    declare Project?: ProjectModel
    declare Account?: AccountModel
}

const load = (sequelize: Sequelize) => {
    return ProjectAccountModel.init(
        {
            ProjectId: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
                allowNull: false,
            },
            AccountId: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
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
            tableName: 'tb_project_account',
            timestamps: true,
        }
    )
}

const associates = (models: TModels) => {
    ProjectAccountModel.belongsTo(models.Project, {
        foreignKey: 'ProjectId',
        as: 'Project',
    })
    ProjectAccountModel.belongsTo(models.Account, {
        foreignKey: 'AccountId',
        as: 'Account',
    })
}

export { ProjectAccountModel }

export default {
    load,
    associates,
}


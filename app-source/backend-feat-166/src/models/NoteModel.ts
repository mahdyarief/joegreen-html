import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

class NoteModel extends Model<
    InferAttributes<NoteModel>,
    InferCreationAttributes<NoteModel>
> {
    declare id: string
    declare title: string
    declare content: CreationOptional<string | null>
    declare archived: CreationOptional<boolean>
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return NoteModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            title: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true,
            },
            content: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            archived: {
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
            tableName: 'tb_note',
            timestamps: true,
            createdAt: true,
            updatedAt: true,
        }
    )
}

const associates = () => {
    // No associations for this sample entity
}

export { NoteModel }

export default {
    load,
    associates,
}

import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'
import { TModels } from '../types/TModels'
import {
    ProductMasterCategoryType,
    ProductMasterStatusType,
    PanelTypeType,
    WireTypeType,
    WiredCodeType,
} from '../constants/AppConstants'
import { UploadModel } from './UploadModel'

class ProductMasterModel extends Model<
    InferAttributes<ProductMasterModel>,
    InferCreationAttributes<ProductMasterModel>
> {
    // Core identity
    declare id: string
    declare category: ProductMasterCategoryType
    declare code: string
    declare externalKey: string | null
    declare name: string
    declare description: string | null

    // Panel dimension components (null for ACCESSORY)
    declare panelType: PanelTypeType | null
    declare thicknessMm: number | null
    declare diameterMm: number | null
    declare hollowCount: number | null
    declare widthMm: number | null

    // Wiring (PANEL only)
    declare wireType: WireTypeType | null
    declare wiredCode: WiredCodeType | null

    // Panel configuration (PANEL only)
    declare dryWeightPerM2: number | null
    declare lengthStepMm: number | null
    declare minLengthMm: number | null
    declare maxLengthMm: number | null

    // Unified display
    declare displaySpecification: string | null

    // Unit & weight
    declare unitOfMeasure: string | null
    declare unitWeightKg: number | null

    // Lifecycle
    declare status: ProductMasterStatusType
    declare everPublished: boolean
    declare isImported: boolean
    declare notes: string | null
    declare ImageUploadId: string | null

    // Timestamps
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
    declare deletedAt: CreationOptional<Date | null>

    // Associations
    declare ImageUpload?: UploadModel
}

const load = (sequelize: Sequelize) => {
    return ProductMasterModel.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            category: {
                type: DataTypes.ENUM('PANEL', 'ACCESSORY'),
                allowNull: false,
            },
            code: {
                type: DataTypes.STRING(40),
                allowNull: false,
                unique: true,
            },
            externalKey: {
                type: DataTypes.STRING(191),
                allowNull: true,
                unique: true,
            },
            name: {
                type: DataTypes.STRING(150),
                allowNull: false,
            },
            description: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            panelType: {
                type: DataTypes.ENUM(
                    'XS',
                    'XS_WATERPROOF',
                    'XS_L_SHAPE',
                    'XS_T_SHAPE',
                    'X3',
                    'X3_WATERPROOF',
                    'X3_L_SHAPE',
                    'X3_T_SHAPE',
                    'X2',
                    'X2_WATERPROOF',
                    'X2_L_SHAPE',
                    'X2_T_SHAPE',
                    'X1',
                    'X1_WATERPROOF',
                    'X1_L_SHAPE',
                    'X1_T_SHAPE',
                    'UL',
                    'UL_WATERPROOF',
                    'UL_L_SHAPE',
                    'UL_T_SHAPE'
                ),
                allowNull: true,
            },
            thicknessMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            diameterMm: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
            },
            hollowCount: {
                type: DataTypes.TINYINT.UNSIGNED,
                allowNull: true,
            },
            widthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            wireType: {
                type: DataTypes.ENUM('WIRED', 'NON_WIRE', 'NON_WIRE_V', 'V_SHAPE', 'TWELVE', 'REAR', 'NON_WIRE_V_GROOVE'),
                allowNull: true,
            },
            wiredCode: {
                type: DataTypes.CHAR(2),
                allowNull: true,
            },
            dryWeightPerM2: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
            },
            lengthStepMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            minLengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            maxLengthMm: {
                type: DataTypes.SMALLINT.UNSIGNED,
                allowNull: true,
            },
            displaySpecification: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            unitOfMeasure: {
                type: DataTypes.STRING(10),
                allowNull: true,
            },
            unitWeightKg: {
                type: DataTypes.DECIMAL(6, 2),
                allowNull: true,
            },
            status: {
                type: DataTypes.ENUM('DRAFT', 'PUBLISHED', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'DRAFT',
            },
            everPublished: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            isImported: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: false,
            },
            notes: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            ImageUploadId: {
                type: DataTypes.CHAR(36),
                allowNull: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
            deletedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
        },
        {
            sequelize,
            tableName: 'tb_product_master',
            timestamps: true,
            paranoid: true,
        }
    )
}

const associates = (models: TModels) => {
    // ProductMaster belongs to many Projects (allowed in these projects)
    ProductMasterModel.belongsToMany(models.Project, {
        through: models.ProjectAllowedProduct,
        foreignKey: 'ProductMasterId',
        otherKey: 'ProjectId',
        as: 'AllowedProjects',
    })

    // Direct hasMany to junction table (for LEFT JOIN queries)
    ProductMasterModel.hasMany(models.ProjectAllowedProduct, {
        foreignKey: 'ProductMasterId',
        as: 'AllowedProductEntries',
    })

    ProductMasterModel.belongsTo(models.Upload, {
        foreignKey: 'ImageUploadId',
        as: 'ImageUpload',
    })
}

export { ProductMasterModel }

export default {
    load,
    associates,
}

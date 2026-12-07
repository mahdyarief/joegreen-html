/**
 * ListProductMastersDropdownUseCase - Get product masters for dropdown
 */
import { Op, Sequelize } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    DROPDOWN_CONTEXT,
    getProductionPlanningConcreteDensityKgPerM3,
    getQrBundleMaxPcsByThickness,
    getQrBundleMinPcsByThickness,
    PanelTypeType,
} from '../../constants/AppConstants'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { ProductMastersDropdownQuerySchema, ProductMastersDropdownQueryDto } from '../../schemas/DropdownSchema'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'
import { toNumberOrNull } from './helpers/DropdownNumberHelper'

export interface ProductMasterDropdownItem {
    id: string
    category: string
    code: string
    name: string
    displaySpecification: string | null
    minPcsPerBundle: number | null
    maxPcsPerBundle: number | null
    lengthStepMm: number | null
    minLengthMm: number | null
    maxLengthMm: number | null
    status: string
}

/** Planning-only current master values; missing inputs stay null rather than becoming zero. */
export interface ProductionPlanningProductMasterMetadata {
    thicknessMm: number | null
    /** Zero is a valid diameter; do not infer an unavailable value from display text. */
    diameterMm: number | null
    panelType: PanelTypeType | null
    widthMm: number | null
    dryWeightPerM2: number | null
    /** BE-configured density in kg/m3, not a persisted product column. */
    concreteDensityKgPerM3: number | null
}

/** Complete opt-in planning projection; every metadata field is present, including nulls. */
export type ProductionPlanningProductMasterDropdownItem = ProductMasterDropdownItem & ProductionPlanningProductMasterMetadata

export class ListProductMastersDropdownUseCase {
    /**
     * Read bounded master options with thickness-derived bundle guidance.
     * Minimum PCS is an automatic planning target; this projection adds no QR write validation.
     */
    async execute(query: unknown): Promise<Array<ProductMasterDropdownItem | ProductionPlanningProductMasterDropdownItem>> {
        const dto = validate(ProductMastersDropdownQuerySchema, query) as ProductMastersDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)
        const includePlanningMetadata = dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING

        const { ProductMaster } = DB_PRIMARY

        // Build where clause
        const where: any = {}

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Filter by category
        if (dto.category) {
            where.category = dto.category
        }

        // Narrow candidates before LIMIT; zero diameter/remaining space are explicit filter values.
        if (dto.thicknessMm !== undefined) where.thicknessMm = dto.thicknessMm
        if (dto.diameterMm !== undefined) where.diameterMm = dto.diameterMm
        if (dto.availableLengthMm !== undefined) {
            // A product may leave lane balance: only its minimum must fit, not its maximum.
            where.minLengthMm = { [Op.lte]: dto.availableLengthMm }
        }

        // Search by code, name, or displaySpecification
        if (dto.search) {
            where[Op.or] = [
                { code: { [Op.like]: `%${dto.search}%` } },
                { name: { [Op.like]: `%${dto.search}%` } },
                { displaySpecification: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const products: ProductMasterModel[] = await ProductMaster.findAll({
            where,
            attributes: [
                'id',
                'category',
                'code',
                'name',
                'displaySpecification',
                'thicknessMm',
                'lengthStepMm',
                'minLengthMm',
                'maxLengthMm',
                'status',
                ...(includePlanningMetadata ? ['diameterMm', 'panelType', 'widthMm', 'dryWeightPerM2'] : []),
            ],
            order: [
                [
                    Sequelize.literal(`
                        CASE panelType
                            WHEN 'XS' THEN 1
                            WHEN 'X3' THEN 2
                            WHEN 'X2' THEN 3
                            WHEN 'X1' THEN 4
                            WHEN 'UL' THEN 5
                            ELSE 99
                        END
                    `),
                    'ASC',
                ],
                ['code', 'DESC'],
            ],
            limit: pageSize,
        })

        return products.map((p) => {
            const option: ProductMasterDropdownItem = {
                id: p.id,
                category: p.category,
                code: p.code,
                name: p.name,
                displaySpecification: p.displaySpecification,
                minPcsPerBundle: getQrBundleMinPcsByThickness(p.thicknessMm),
                maxPcsPerBundle: getQrBundleMaxPcsByThickness(p.thicknessMm),
                lengthStepMm: p.lengthStepMm ? Number(p.lengthStepMm) : null,
                minLengthMm: p.minLengthMm ? Number(p.minLengthMm) : null,
                maxLengthMm: p.maxLengthMm ? Number(p.maxLengthMm) : null,
                status: p.status,
            }
            if (!includePlanningMetadata) return option

            // Product Without SO uses current master values; density is derived from BE configuration.
            const panelType = p.panelType ?? null
            return {
                ...option,
                thicknessMm: toNumberOrNull(p.thicknessMm),
                diameterMm: toNumberOrNull(p.diameterMm),
                panelType,
                widthMm: toNumberOrNull(p.widthMm),
                dryWeightPerM2: toNumberOrNull(p.dryWeightPerM2),
                concreteDensityKgPerM3: getProductionPlanningConcreteDensityKgPerM3(panelType),
            } satisfies ProductionPlanningProductMasterDropdownItem
        })
    }
}

export const listProductMastersDropdownUseCase = new ListProductMastersDropdownUseCase()

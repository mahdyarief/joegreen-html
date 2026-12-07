/**
 * GetProductMasterUseCase - Get a single Product Master by ID
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'
import { getProductionPlanningConcreteDensityKgPerM3, getQrBundleMaxPcsByThickness, getQrBundleMinPcsByThickness } from '../../constants/AppConstants'

type ProductMasterSource = 'BC' | 'E_ORDERING'

/** Detail-only production parameters derived from configuration; unavailable mappings remain null. */
export interface ProductMasterProductionParameters {
    concreteDensityKgPerM3: number | null
    minPcsPerBundle: number | null
    maxPcsPerBundle: number | null
}

interface GetProductMasterResult extends ProductMasterProductionParameters {
    id: string
    category: string
    code: string
    name: string
    description: string | null
    panelType: string | null
    thicknessMm: number | null
    diameterMm: number | null
    hollowCount: number | null
    widthMm: number | null
    wireType: string | null
    wiredCode: string | null
    dryWeightPerM2: number | null
    lengthStepMm: number | null
    minLengthMm: number | null
    maxLengthMm: number | null
    displaySpecification: string | null
    unitOfMeasure: string | null
    unitWeightKg: number | null
    status: string
    source: ProductMasterSource
    everPublished: boolean
    isImported: boolean
    notes: string | null
    ImageUploadId: string | null
    ImageUpload?: {
        id: string
        objectKey: string
        isPublic: boolean
        originalName: string
        url: string
    } | null
    createdAt: Date
    updatedAt: Date | null
    deletedAt: Date | null
}

export class GetProductMasterUseCase {
    /** Load one detail record and derive PANEL parameters from loaded attributes without extra DB reads. */
    async execute(id: string, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE): Promise<GetProductMasterResult> {
        const { ProductMaster, Upload } = DB_PRIMARY

        const product = await ProductMaster.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Upload,
                    as: 'ImageUpload',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                },
            ],
        })

        if (!product) {
            throw entityNotFound('ProductMaster')
        }

        if (deletedScope === DELETED_SCOPE.ACTIVE && product.deletedAt) {
            throw entityNotFound('ProductMaster')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !product.deletedAt) {
            throw entityNotFound('ProductMaster')
        }

        const json = product.toJSON() as GetProductMasterResult & { externalKey?: string | null }
        const { ImageUpload, externalKey, ...rest } = json as any
        const upload = product.ImageUpload
        const imageUpload = upload
            ? {
                id: upload.id,
                objectKey: upload.objectKey,
                isPublic: upload.isPublic,
                originalName: upload.originalName,
                url: upload.url,
            }
            : null
        return {
            ...rest,
            // Accessories have no panel configuration; unknown panel variants never inherit guessed values.
            concreteDensityKgPerM3: json.category === 'PANEL'
                ? getProductionPlanningConcreteDensityKgPerM3(json.panelType)
                : null,
            minPcsPerBundle: json.category === 'PANEL'
                ? getQrBundleMinPcsByThickness(json.thicknessMm)
                : null,
            maxPcsPerBundle: json.category === 'PANEL'
                ? getQrBundleMaxPcsByThickness(json.thicknessMm)
                : null,
            source: externalKey ? 'BC' : 'E_ORDERING',
            isImported: Boolean(json.isImported),
            dryWeightPerM2: json.dryWeightPerM2 ? Number(json.dryWeightPerM2) : null,
            unitWeightKg: json.unitWeightKg ? Number(json.unitWeightKg) : null,
            deletedAt: product.deletedAt,
            ImageUpload: imageUpload,
        }
    }
}

// Singleton export
export const getProductMasterUseCase = new GetProductMasterUseCase()

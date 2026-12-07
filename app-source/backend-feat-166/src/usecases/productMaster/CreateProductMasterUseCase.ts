/**
 * CreateProductMasterUseCase - Create a new Product Master (PANEL or ACCESSORY)
 */
import { v7 as uuidv7 } from 'uuid'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { CreateProductMasterSchema, CreateProductMasterDto } from '../../schemas/ProductMasterSchema'
import {
    generatePanelCode,
    generatePanelDisplaySpec,
    generateAccessoryCode,
    normalizePanelWiredCode,
} from './ProductMasterHelper'
import { confirmUploadUseCase } from '../upload/ConfirmUploadUseCase'
import { Transaction } from 'sequelize'

interface CreateProductMasterResult {
    id: string
    code: string
}

export class CreateProductMasterUseCase {
    /**
     * Create Product Master with optional image support.
     *
     * Behavior:
     * - If `ImageUploadId` is provided, confirm the upload in the same transaction.
     * - If `ImageUploadId` is omitted, create the product directly with `ImageUploadId = null`.
     */
    async execute(input: unknown): Promise<CreateProductMasterResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateProductMasterSchema, input) as CreateProductMasterDto

        // Only touch upload flow when caller explicitly provides an image.
        if (dto.ImageUploadId) {
            return confirmUploadUseCase.withTransaction(
                { data: { uploadId: dto.ImageUploadId }, expectedContext: 'product-master:image' },
                async (_upload, _permanentKey, transaction) => this.createProductMaster(dto, transaction)
            )
        }

        // Keep the no-image path minimal: no upload lookup, no storage work.
        return DB_PRIMARY.sequelize.transaction((transaction: Transaction) =>
            this.createProductMaster(dto, transaction)
        )
    }

    /**
     * Persist the product master inside an existing transaction.
     *
     * This helper is shared by both create paths so the business rules stay
     * centralized regardless of whether an image upload is present.
     */
    private async createProductMaster(
        dto: CreateProductMasterDto,
        transaction: Transaction
    ): Promise<CreateProductMasterResult> {
        const { ProductMaster } = DB_PRIMARY

        const productId = uuidv7()
        let code: string
        let displaySpecification: string | null = null

        if (dto.category === 'PANEL') {
            const normalizedWiredCode = normalizePanelWiredCode(dto.wireType, dto.wiredCode)

            // Generate PANEL code and displaySpec
            const panelData = { ...dto, wiredCode: normalizedWiredCode }
            code = generatePanelCode(panelData)
            displaySpecification = generatePanelDisplaySpec(panelData)

            await ProductMaster.create(
                {
                    id: productId,
                    category: dto.category,
                    code,
                    name: dto.name,
                    description: dto.description || null,
                    panelType: dto.panelType,
                    thicknessMm: dto.thicknessMm,
                    diameterMm: dto.diameterMm,
                    hollowCount: dto.hollowCount,
                    widthMm: dto.widthMm,
                    wireType: dto.wireType,
                    wiredCode: normalizedWiredCode,
                    dryWeightPerM2: dto.dryWeightPerM2,
                    lengthStepMm: dto.lengthStepMm,
                    minLengthMm: dto.minLengthMm,
                    maxLengthMm: dto.maxLengthMm,
                    displaySpecification,
                    unitOfMeasure: dto.unitOfMeasure,
                    // Optional image relation is stored as nullable FK.
                    ImageUploadId: dto.ImageUploadId ?? null,
                    status: dto.status,
                    everPublished: dto.status === PRODUCT_MASTER.STATUS.PUBLISHED,
                    notes: dto.notes || null,
                },
                { transaction }
            )
        } else {
            // Generate ACCESSORY code
            code = await generateAccessoryCode(transaction)

            await ProductMaster.create(
                {
                    id: productId,
                    category: dto.category,
                    code,
                    name: dto.name,
                    description: dto.description || null,
                    displaySpecification: dto.displaySpecification,
                    unitOfMeasure: dto.unitOfMeasure,
                    unitWeightKg: dto.unitWeightKg,
                    // Optional image relation is stored as nullable FK.
                    ImageUploadId: dto.ImageUploadId ?? null,
                    status: dto.status,
                    everPublished: dto.status === PRODUCT_MASTER.STATUS.PUBLISHED,
                    notes: dto.notes || null,
                },
                { transaction }
            )
        }

        return {
            id: productId,
            code,
        }
    }
}

// Singleton export
export const createProductMasterUseCase = new CreateProductMasterUseCase()

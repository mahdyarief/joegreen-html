/**
 * UpdateProductMasterUseCase - Update a Product Master
 * 
 * Rules:
 * - Category is immutable
 * - If everPublished = TRUE: dimension fields locked
 * - If status != DRAFT: limited fields editable
 * - When dimension editable: regenerate code + displaySpecification
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { entityNotFound, badRequest } from '../../helpers/ErrorHelper'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { Transaction } from 'sequelize'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import {
    UpdatePanelProductMasterSchema,
    UpdateAccessoryProductMasterSchema,
    UpdatePanelProductMasterDto,
    UpdateAccessoryProductMasterDto,
    CreatePanelProductMasterDto,
} from '../../schemas/ProductMasterSchema'
import {
    generatePanelCode,
    generatePanelDisplaySpec,
    normalizePanelWiredCode,
} from './ProductMasterHelper'
import { isPanelPatternWireType, PANEL_WIRE_THICKNESS_CODES } from '../../helpers/ProductWireHelper'
import { confirmUploadUseCase, markUploadDeletedUseCase } from '../upload'

// Dimension fields that are locked after publish
const DIMENSION_FIELDS = [
    'panelType', 'thicknessMm', 'diameterMm', 'hollowCount', 'widthMm',
    'wireType', 'wiredCode'
] as const

const BC_LINKED_PANEL_LOCKED_FIELDS = [
    'category',
    'code',
    'name',
    'description',
    'panelType',
    'thicknessMm',
    'diameterMm',
    'hollowCount',
    'widthMm',
    'wireType',
    'wiredCode',
    'dryWeightPerM2',
    'lengthStepMm',
    'minLengthMm',
    'maxLengthMm',
    'displaySpecification',
    'unitOfMeasure',
    'unitWeightKg',
] as const

const BC_LINKED_ACCESSORY_LOCKED_FIELDS = [
    'category',
    'code',
    'name',
    'description',
    'displaySpecification',
] as const

type PanelCodeInput = {
    category: 'PANEL'
    name: string
    description?: string
    panelType: NonNullable<UpdatePanelProductMasterDto['panelType']>
    thicknessMm: NonNullable<UpdatePanelProductMasterDto['thicknessMm']>
    diameterMm: NonNullable<UpdatePanelProductMasterDto['diameterMm']>
    hollowCount: NonNullable<UpdatePanelProductMasterDto['hollowCount']>
    widthMm: NonNullable<UpdatePanelProductMasterDto['widthMm']>
    wireType: NonNullable<UpdatePanelProductMasterDto['wireType']>
    wiredCode: UpdatePanelProductMasterDto['wiredCode']
    dryWeightPerM2: number
    lengthStepMm: number
    minLengthMm: number
    maxLengthMm: number
    unitOfMeasure: string
    status: CreatePanelProductMasterDto['status']
    notes?: string
}

function normalizeComparableValue(value: unknown): string {
    if (value === null || value === undefined) return ''
    if (typeof value === 'number') return String(value)
    if (typeof value === 'string') {
        const numericValue = Number(value)
        if (value.trim() !== '' && Number.isFinite(numericValue)) {
            return String(numericValue)
        }
        return value
    }
    return String(value)
}

function isSameFieldValue(currentValue: unknown, nextValue: unknown): boolean {
    return normalizeComparableValue(currentValue) === normalizeComparableValue(nextValue)
}

/**
 * Protect BC-linked Product Master source fields from manual edits.
 *
 * The guard runs against the raw request payload before updateData is built so
 * callers may still send unchanged values, but cannot overwrite fields owned
 * by BC mapping/import.
 */
function ensureBcLinkedProductMasterEditableFields(
    product: ProductMasterModel,
    input: unknown
) {
    if (!product.externalKey) {
        return
    }

    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return
    }

    const lockedFields =
        product.category === PRODUCT_MASTER.CATEGORY.PANEL
            ? BC_LINKED_PANEL_LOCKED_FIELDS
            : BC_LINKED_ACCESSORY_LOCKED_FIELDS

    const hasChangedLockedField = lockedFields.some((field) => {
        const nextValue = (input as Record<string, unknown>)[field]
        if (nextValue === undefined) return false

        return !isSameFieldValue((product as any)[field], nextValue)
    })

    if (hasChangedLockedField) {
        throw badRequest('BcLinkedProductMasterSourceFieldsLocked')
    }
}

export class UpdateProductMasterUseCase {
    /**
     * Update Product Master with three image modes:
     * - omitted: keep existing image relation
     * - uuid: replace existing image relation
     * - null: remove existing image relation
     */
    async execute(id: string, input: unknown): Promise<void> {
        const { ProductMaster } = DB_PRIMARY

        // 1. Find existing product
        const product = await ProductMaster.findByPk(id)
        if (!product) {
            throw entityNotFound('ProductMaster')
        }

        // 2. Validate based on category
        let dto: UpdatePanelProductMasterDto | UpdateAccessoryProductMasterDto

        if (product.category === 'PANEL') {
            const parsed = validateAllOrThrow(UpdatePanelProductMasterSchema, input) as UpdatePanelProductMasterDto
            parsed.wiredCode = normalizePanelWiredCode(parsed.wireType, parsed.wiredCode) as any
            dto = parsed
        } else {
            dto = validateAllOrThrow(UpdateAccessoryProductMasterSchema, input)
        }

        // 3. BC-linked rows can only change local-owned/admin fields.
        ensureBcLinkedProductMasterEditableFields(product, input)

        // 4. Check edit rules
        const isDimensionEditable = product.status === 'DRAFT' && !product.everPublished

        // 4a. Check if product is INACTIVE - only status can be updated
        if (product.status === PRODUCT_MASTER.STATUS.INACTIVE) {
            const providedFields = Object.keys(dto).filter(k => (dto as any)[k] !== undefined)
            const invalidFields = providedFields.filter(f => f !== 'status')

            if (invalidFields.length > 0) {
                throw badRequest('InactiveProductReadOnly')
            }
        }

        // 4b. Check if trying to edit dimension fields when locked
        // Allow payload to include dimension fields only if values are unchanged
        if (!isDimensionEditable && product.category === 'PANEL') {
            const panelDto = dto as UpdatePanelProductMasterDto
            for (const field of DIMENSION_FIELDS) {
                const nextValue = panelDto[field]
                if (nextValue === undefined) continue

                const currentValue = (product as any)[field]
                if (nextValue !== currentValue) {
                    throw badRequest('DimensionFieldsLocked')
                }
            }
        }

        // 5. Build update data
        const updateData: any = {}

        // Copy all provided fields
        Object.entries(dto).forEach(([key, value]) => {
            if (value !== undefined) {
                updateData[key] = value
            }
        })

        // 6. Handle status change to PUBLISHED
        if (dto.status === PRODUCT_MASTER.STATUS.PUBLISHED && !product.everPublished) {
            updateData.everPublished = true
        }

        // 7. Regenerate code and displaySpec if dimension fields changed (PANEL only)
        if (product.category === 'PANEL' && isDimensionEditable) {
            const panelDto = dto as UpdatePanelProductMasterDto
            const hasDimensionChange = DIMENSION_FIELDS.some(field => panelDto[field] !== undefined)

            if (hasDimensionChange) {
                // Build complete dimension data (merge existing + new)
                const mergedData: PanelCodeInput = {
                    category: 'PANEL',
                    name: product.name,
                    description: product.description ?? undefined,
                    panelType: panelDto.panelType ?? product.panelType!,
                    thicknessMm: panelDto.thicknessMm ?? product.thicknessMm!,
                    diameterMm: panelDto.diameterMm ?? product.diameterMm!,
                    hollowCount: panelDto.hollowCount ?? product.hollowCount!,
                    widthMm: panelDto.widthMm ?? product.widthMm!,
                    wireType: panelDto.wireType ?? product.wireType!,
                    wiredCode: panelDto.wiredCode ?? (product.wiredCode as any),
                    dryWeightPerM2: product.dryWeightPerM2 as number,
                    lengthStepMm: product.lengthStepMm!,
                    minLengthMm: product.minLengthMm!,
                    maxLengthMm: product.maxLengthMm!,
                    unitOfMeasure: product.unitOfMeasure!,
                    status: product.status as CreatePanelProductMasterDto['status'],
                    notes: product.notes ?? undefined,
                }

                // Normalize and validate wireType/wiredCode consistency
                mergedData.wiredCode = normalizePanelWiredCode(mergedData.wireType, mergedData.wiredCode) as any
                if (isPanelPatternWireType(mergedData.wireType) && mergedData.wiredCode == null) {
                    throw badRequest('WiredCodeMismatch')
                }
                if (
                    isPanelPatternWireType(mergedData.wireType) &&
                    !(PANEL_WIRE_THICKNESS_CODES as readonly string[]).includes(mergedData.wiredCode || '')
                ) {
                    throw badRequest('WiredCodeMismatch')
                }
                if (!isPanelPatternWireType(mergedData.wireType) && mergedData.wiredCode !== '00') {
                    throw badRequest('WiredCodeMismatch')
                }

                // Regenerate code and displaySpec
                updateData.code = generatePanelCode(mergedData)
                updateData.displaySpecification = generatePanelDisplaySpec(mergedData)
            }
        }

        // 8. Update image relation only when caller explicitly sends ImageUploadId.
        // This keeps the default update path free from unnecessary upload queries.
        const hasImageUploadIdField = Object.prototype.hasOwnProperty.call(dto, 'ImageUploadId')
        const newImageUploadId = (dto as any).ImageUploadId as string | null | undefined
        const oldImageUploadId = product.ImageUploadId

        if (!hasImageUploadIdField || newImageUploadId === oldImageUploadId) {
            await product.update(updateData)
            return
        }

        // Explicit null means detach current image and soft-delete the old upload record.
        if (newImageUploadId === null) {
            await DB_PRIMARY.sequelize.transaction(async (t: Transaction) => {
                await product.update(
                    {
                        ...updateData,
                        ImageUploadId: null,
                    },
                    { transaction: t }
                )

                if (oldImageUploadId) {
                    await markUploadDeletedUseCase.execute({
                        data: { uploadId: oldImageUploadId },
                        transaction: t,
                    })
                }
            })
            return
        }

        // Non-null UUID means confirm the new upload, then swap relation atomically.
        await confirmUploadUseCase.withTransaction(
            { data: { uploadId: newImageUploadId }, expectedContext: 'product-master:image' },
            async (_upload, _permanentKey, t) => {
                await product.update(
                    {
                        ...updateData,
                        ImageUploadId: newImageUploadId,
                    },
                    { transaction: t }
                )

                if (oldImageUploadId && oldImageUploadId !== newImageUploadId) {
                    await markUploadDeletedUseCase.execute({
                        data: { uploadId: oldImageUploadId },
                        transaction: t,
                    })
                }
            }
        )
    }
}

// Singleton export
export const updateProductMasterUseCase = new UpdateProductMasterUseCase()

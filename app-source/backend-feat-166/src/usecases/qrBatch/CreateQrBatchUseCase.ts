/**
 * CreateQrBatchUseCase - Create QR batch and bundles, and ensure item exists
 */
import { v7 as uuidv7 } from 'uuid'
import { Transaction } from 'sequelize'
import config from '../../config/AllConfig'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import {
    BC_PRODUCTION_ORDER_CREATE_STATUS,
    BC_SYNC,
    PRODUCT_MASTER,
    QR_BUNDLE,
    getBcProductionOrderCreateStatusLabel,
    getQrBundleMaxPcsByThickness,
} from '../../constants/AppConstants'
import { CreateQrBatchSchema, CreateQrBatchDto } from '../../schemas/QrBatchSchema'
import { badRequest, badRequestWithParams, entityNotFound, notFound } from '../../helpers/ErrorHelper'
import { nextSequenceRange, nextSequenceValue } from '../../helpers/SequenceHelper'
import { createItemUseCase } from '../item'
import { validateProject } from '../order/helpers/OrderValidationHelper'
import {
    buildBatchCode,
    buildBundleCode,
    buildBundleSequenceName,
    ensureBundleSequenceCapacity,
    validateUniqueBundleIndex,
} from '../../helpers/QrBatchHelper'
import QueueManager from '../../queues/QueueManager'
import {
    QUEUE_NAMES,
} from '../../config/BullMQConfig'
import { buildQrBatchExportDeduplicationId } from '../../queues/QueueDeduplication'
import { nowSg } from '../../helpers/TimeHelper'
import { ensureQrBatchBcProductionOrderCreateOutbox } from './helpers/QrBatchBcProductionOrderCreateOutboxHelper'

interface CreateQrBatchResult {
    id: string
    batchCode: string
    ItemId: string
    totalBundles: number
    totalPieces: number
    BcReleasedProdOrderLineId: string | null
    bcProdOrderNo: string | null
    bcProdOrderLineNo: number | null
    bcItemNo: string | null
    bcItemDescription: string | null
    bcUom: string | null
    bcUom2nd: string | null
    bcActualResourceCode: string | null
    bcActualResourceName: string | null
    bcProductionOrderCreateStatus: number | null
    bcProductionOrderCreateStatusLabel: string | null
}

type ResolvedQrBatchItem = {
    id: string
    itemCode: string
}

type ResolvedBcProductionOutputMapping = {
    BcReleasedProdOrderLineId: string
    bcProdOrderNo: string
    bcProdOrderLineNo: number
    bcItemNo: string
    bcItemDescription: string | null
    bcUom: string | null
    bcUom2nd: string | null
    bcActualResourceCode: string
    bcActualResourceName: string | null
}

type ResolvedActualResource = {
    code: string
    name: string | null
}

type ResolvedQrBatchCreation = {
    item: ResolvedQrBatchItem
    bcMapping: ResolvedBcProductionOutputMapping | null
    actualResource: ResolvedActualResource | null
}

/**
 * Use case for creating QR batches, including BC Production Output mapping when provided.
 */
export class CreateQrBatchUseCase {
    /**
     * Create a QR Batch and its bundle rows.
     *
     * BC Production Output batches must be created from a synced BC Production Order line
     * and selected Actual Resource; legacy non-BC creation still resolves Item locally.
     *
     * @param input - Raw request payload.
     * @returns Created QR Batch summary.
     */
    async execute(
        input: unknown,
        CreatedByAccountId?: string
    ): Promise<CreateQrBatchResult> {
        // Step 1: validate request payload.
        const dto = validateAllOrThrow(CreateQrBatchSchema, input) as CreateQrBatchDto

        // Step 2: validate optional Project reference.
        if (dto.ProjectId) {
            await validateProject(dto.ProjectId)
        }

        // Step 3: validate bundle indexes before sequence allocation.
        validateUniqueBundleIndex(dto.bundles)

        // Step 4: calculate QR Batch totals.
        const totalBundles = dto.bundles.length
        const totalPieces = dto.bundles.reduce((sum, b) => sum + b.qty, 0)

        // Step 5: resolve Item and optional BC Production Output mapping.
        const { item, bcMapping, actualResource } = await this.resolveQrBatchCreation(dto)
        const shouldCreateBcProductionOrder =
            config.env.BC_CREATE_PROD_ORDER_FROM_QR_ENABLED && !bcMapping
        if (shouldCreateBcProductionOrder && !dto.bcProdOrderDueDate) {
            throw badRequest('BcProdOrderDueDateRequired')
        }
        if (shouldCreateBcProductionOrder && !actualResource) {
            throw badRequest('BcActualResourceRequired')
        }

        const { QrBatch, QrBundle, sequelize } = DB_PRIMARY

        // Step 6: create QR Batch and bundles in a single transaction.
        return sequelize.transaction(async (transaction: Transaction) => {
            // Match adjustment's Item-before-sequence order, including implicit QR Batch FK locks.
            const lockedItem = await DB_PRIMARY.Item.findByPk(item.id, {
                attributes: ['id'],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            if (!lockedItem) throw entityNotFound('Item')
            const now = nowSg()
            const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
            const sequence = await nextSequenceValue(
                QR_BUNDLE.BATCH_SEQUENCE_NAME,
                period,
                transaction
            )
            const batchCode = buildBatchCode(now, sequence)
            const bundleSequences = await nextSequenceRange(
                buildBundleSequenceName(item.id),
                '0',
                dto.bundles.length,
                transaction
            )
            ensureBundleSequenceCapacity(item.itemCode, bundleSequences)

            const batch = await QrBatch.create(
                {
                    id: uuidv7(),
                    batchCode,
                    ItemId: item.id,
                    ProjectId: dto.ProjectId ?? null,
                    CreatedByAccountId: CreatedByAccountId ?? null,
                    BcReleasedProdOrderLineId: bcMapping?.BcReleasedProdOrderLineId ?? null,
                    bcProdOrderNo: bcMapping?.bcProdOrderNo ?? null,
                    bcProdOrderLineNo: bcMapping?.bcProdOrderLineNo ?? null,
                    bcItemNo: bcMapping?.bcItemNo ?? null,
                    bcItemDescription: bcMapping?.bcItemDescription ?? null,
                    bcUom: bcMapping?.bcUom ?? null,
                    bcUom2nd: bcMapping?.bcUom2nd ?? null,
                    bcActualResourceCode: bcMapping?.bcActualResourceCode ?? actualResource?.code ?? null,
                    bcActualResourceName: bcMapping?.bcActualResourceName ?? actualResource?.name ?? null,
                    bcProductionOrderCreateStatus: shouldCreateBcProductionOrder
                        ? BC_PRODUCTION_ORDER_CREATE_STATUS.PENDING
                        : null,
                    bcProdOrderEntryNo: null,
                    bcProdOrderDueDate: shouldCreateBcProductionOrder ? dto.bcProdOrderDueDate! : null,
                    bcProdOrderLocationCode: shouldCreateBcProductionOrder
                        ? config.env.BC_CREATE_PROD_ORDER_LOCATION_CODE
                        : null,
                    bcProductionOrderCreateError: null,
                    totalBundles,
                    totalPieces,
                },
                { transaction }
            )

            const bundleRows = dto.bundles.map((bundle, idx) => ({
                id: uuidv7(),
                bundleCode: buildBundleCode(item.itemCode, bundleSequences[idx]),
                QrBatchId: batch.id,
                piecesCount: bundle.qty,
            }))

            await QrBundle.bulkCreate(bundleRows, { transaction })

            // Step 7: optionally create Create Production Order outbox for the new QR Batch.
            if (shouldCreateBcProductionOrder) {
                await ensureQrBatchBcProductionOrderCreateOutbox({
                    snapshot: {
                        qrBatchId: batch.id,
                        batchCode: batch.batchCode,
                        itemId: item.id,
                        totalPieces,
                        dueDate: dto.bcProdOrderDueDate!,
                        locationCode: config.env.BC_CREATE_PROD_ORDER_LOCATION_CODE,
                    },
                    transaction,
                })
            }

            // Step 8: enqueue QR PDF export only after the QR rows are committed.
            QueueManager.enqueueSilentlyAfterCommit(
                QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
                { QrBatchId: batch.id },
                { transaction },
                {
                    deduplication: {
                        id: buildQrBatchExportDeduplicationId(batch.id),
                    },
                }
            )

            return {
                id: batch.id,
                batchCode: batch.batchCode,
                ItemId: batch.ItemId,
                totalBundles: batch.totalBundles,
                totalPieces: batch.totalPieces,
                BcReleasedProdOrderLineId: batch.BcReleasedProdOrderLineId,
                bcProdOrderNo: batch.bcProdOrderNo,
                bcProdOrderLineNo: batch.bcProdOrderLineNo,
                bcItemNo: batch.bcItemNo,
                bcItemDescription: batch.bcItemDescription,
                bcUom: batch.bcUom,
                bcUom2nd: batch.bcUom2nd,
                bcActualResourceCode: batch.bcActualResourceCode,
                bcActualResourceName: batch.bcActualResourceName,
                bcProductionOrderCreateStatus: batch.bcProductionOrderCreateStatus,
                bcProductionOrderCreateStatusLabel: getBcProductionOrderCreateStatusLabel(
                    batch.bcProductionOrderCreateStatus
                ),
            }
        })
    }

    /**
     * Resolve the Item and BC mapping mode for QR Batch creation.
     *
     * @param dto - Validated Create QR Batch DTO.
     * @returns Local Item and optional BC snapshot to store on QR Batch.
     */
    private async resolveQrBatchCreation(dto: CreateQrBatchDto): Promise<ResolvedQrBatchCreation> {
        const hasBcLine = Boolean(dto.BcReleasedProdOrderLineId)
        const hasActualResource = Boolean(dto.actualResourceCode)

        if (hasBcLine) {
            if (!dto.actualResourceCode) {
                throw badRequest('BcProductionOutputMappingRequired')
            }

            return this.resolveBcProductionOutputCreation(dto)
        }

        if (config.env.BC_CREATE_PROD_ORDER_FROM_QR_ENABLED && !hasActualResource) {
            throw badRequest('BcActualResourceRequired')
        }

        if (!dto.ProductMasterId) {
            throw badRequest('ProductMasterRequired')
        }

        const actualResource = hasActualResource
            ? await this.resolveActualResource(dto.actualResourceCode!)
            : null

        const productMaster = await DB_PRIMARY.ProductMaster.findByPk(dto.ProductMasterId, {
            attributes: ['id', 'status', 'thicknessMm'],
        })
        if (!productMaster) {
            throw entityNotFound('ProductMaster')
        }
        if (productMaster.status !== PRODUCT_MASTER.STATUS.PUBLISHED) {
            throw badRequest('ProductNotPublished')
        }

        this.validateBundleQuantityLimit(dto.bundles, productMaster.thicknessMm, dto.lengthMm)

        const item = await createItemUseCase.execute({
            ProductMasterId: dto.ProductMasterId,
            lengthMm: dto.lengthMm ?? null,
        })

        return {
            item,
            bcMapping: null,
            actualResource,
        }
    }

    private validateBundleQuantityLimit(
        bundles: CreateQrBatchDto['bundles'],
        thicknessMm: number | null,
        lengthMm: number | null | undefined
    ): void {
        if (lengthMm != null && lengthMm < QR_BUNDLE.MIN_LENGTH_MM_FOR_THICKNESS_CAP) return

        const maxPcsPerBundle = getQrBundleMaxPcsByThickness(thicknessMm)
        if (maxPcsPerBundle == null) return

        for (const bundle of bundles) {
            if (bundle.qty > maxPcsPerBundle) {
                throw badRequestWithParams('QrBundleQtyExceedsThicknessLimit', {
                    index: String(bundle.index),
                    max: String(maxPcsPerBundle),
                    thickness: String(thicknessMm),
                })
            }
        }
    }

    /**
     * Resolve a user-selected BC Resource into a small QR Batch snapshot.
     *
     * This validates the code against synced BC Resources without trying to
     * enforce a location/resource matrix that BC has not confirmed yet.
     */
    private async resolveActualResource(actualResourceCode: string): Promise<ResolvedActualResource> {
        const resource = await DB_PRIMARY.BcResource.findOne({
            where: { no: actualResourceCode },
            attributes: ['id', 'no', 'name', 'name2'],
        })

        if (!resource) {
            throw notFound('BcResourceNotFound')
        }

        return {
            code: resource.no,
            name: resource.name ?? resource.name2 ?? null,
        }
    }

    /**
     * Resolve and validate BC Production Output mapping for QR Batch creation.
     *
     * @param dto - Validated Create QR Batch DTO containing BC line/resource IDs.
     * @returns Local matched Item and immutable BC snapshot fields for QR Batch.
     */
    private async resolveBcProductionOutputCreation(
        dto: CreateQrBatchDto
    ): Promise<ResolvedQrBatchCreation> {
        const {
            BcReleasedProdOrderLine,
            BcItemUom,
            Item,
            ProductMaster,
        } = DB_PRIMARY
        const prodOrderLineId = dto.BcReleasedProdOrderLineId!
        const actualResourceCode = dto.actualResourceCode!

        // Step 1: load selected BC Production Order line and Actual Resource in parallel.
        const [line, resource] = await Promise.all([
            BcReleasedProdOrderLine.findByPk(prodOrderLineId),
            this.resolveActualResource(actualResourceCode),
        ])

        if (!line) {
            throw notFound('BcProductionOrderLineNotFound')
        }

        if (line.localMatchStatus !== BC_SYNC.LOCAL_MATCH_STATUS.MATCHED) {
            throw badRequest('BcProductionOrderLineNotMatched')
        }

        if (!line.ItemId || !line.ProductMasterId) {
            throw badRequest('BcProductionOrderLineLocalMappingMissing')
        }

        if (!line.itemNo) {
            throw badRequest('BcProductionOrderLineItemNoMissing')
        }

        // Step 2: verify the synced local Item/Product mapping and PC conversion.
        const [item, productMaster, pcUom] = await Promise.all([
            Item.findByPk(line.ItemId, {
                attributes: ['id', 'itemCode', 'ProductMasterId', 'lengthMm'],
            }),
            ProductMaster.findByPk(line.ProductMasterId, {
                attributes: ['id', 'category', 'status', 'thicknessMm'],
            }),
            BcItemUom.findOne({
                where: {
                    itemNo: line.itemNo,
                    code: 'PC',
                },
                attributes: ['id', 'itemNo', 'code', 'qtyPerUOM'],
            }),
        ])

        if (!item || item.ProductMasterId !== line.ProductMasterId) {
            throw badRequest('BcProductionOrderLineLocalMappingMissing')
        }

        if (!productMaster || productMaster.category !== 'PANEL' || productMaster.status !== 'PUBLISHED') {
            throw badRequest('BcProductionOrderLineLocalMappingMissing')
        }

        if (!pcUom) {
            throw badRequest('BcItemPcUomConversionMissing')
        }

        this.validateBundleQuantityLimit(dto.bundles, productMaster.thicknessMm, item.lengthMm)

        // Step 3: return only snapshot fields needed by Stock In and FE detail views.
        return {
            item: {
                id: item.id,
                itemCode: item.itemCode,
            },
            bcMapping: {
                BcReleasedProdOrderLineId: line.id,
                bcProdOrderNo: line.prodOrderNo,
                bcProdOrderLineNo: line.lineNo,
                bcItemNo: line.itemNo,
                bcItemDescription: line.description ?? line.description2 ?? null,
                bcUom: line.uom ?? null,
                bcUom2nd: line.uom2nd ?? null,
                bcActualResourceCode: resource.code,
                bcActualResourceName: resource.name,
            },
            actualResource: resource,
        }
    }
}

export const createQrBatchUseCase = new CreateQrBatchUseCase()

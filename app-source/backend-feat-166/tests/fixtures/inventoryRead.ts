import { v7 as uuidv7 } from 'uuid'
import type { QrBundleStatusType, StockMovementRefType, StockMovementType } from '../../src/constants/AppConstants'

export interface InventoryReadBatch {
    id: string
    ItemId: string
    batchCode: string
    bundleIds: string[]
}

/** Small FK-backed read fixtures, without QR generation, storage, queues or BC writers. */
export async function createInventoryReadFixture(prefix: string, name: string) {
    const productId = uuidv7()
    const itemId = uuidv7()
    const batchIds: string[] = []
    const movementIds: number[] = []
    const compensationIds: number[] = []
    const repackingIds: string[] = []
    await DB_PRIMARY.ProductMaster.create({
        id: productId, category: 'PANEL', code: `${prefix}-${productId}`, name,
        externalKey: null, panelType: 'XS', thicknessMm: 80, diameterMm: 64, hollowCount: 7,
        widthMm: 600, wireType: 'NON_WIRE', wiredCode: '00', dryWeightPerM2: 44.2,
        lengthStepMm: 100, minLengthMm: 1000, maxLengthMm: 6000,
        displaySpecification: '80 x 64 x 7 x 600 mm (N)', unitOfMeasure: 'piece',
        status: 'PUBLISHED', everPublished: true, isImported: false,
    })
    await DB_PRIMARY.Item.create({
        id: itemId, ProductMasterId: productId, itemCode: `${prefix}-${itemId}`,
        externalKey: null, lengthMm: 3000, stockPcs: 0,
    })

    return {
        itemId,
        productId,
        async batch(statuses: QrBundleStatusType[], options: {
            createdAt?: string; bundleCreatedAt?: string; piecesCount?: number; CreatedByAccountId?: string; ProjectId?: string
        } = {}): Promise<InventoryReadBatch> {
            const id = uuidv7()
            const batchCode = `${prefix}-${id.replace(/-/g, '').slice(-24)}`
            const piecesCount = options.piecesCount ?? 5
            await DB_PRIMARY.QrBatch.create({
                id, ItemId: itemId, batchCode, totalBundles: statuses.length, totalPieces: statuses.length * piecesCount,
                exportStatus: 'PENDING', ProjectId: options.ProjectId ?? null,
                CreatedByAccountId: options.CreatedByAccountId ?? null,
                ...(options.createdAt ? { createdAt: new Date(options.createdAt) } : {}),
            })
            batchIds.push(id)
            const bundleIds = statuses.map(() => uuidv7())
            const bundleCreatedAt = options.bundleCreatedAt ?? options.createdAt
            if (bundleIds.length) await DB_PRIMARY.QrBundle.bulkCreate(bundleIds.map((bundleId, index) => ({
                id: bundleId, QrBatchId: id, bundleCode: `${prefix}-${bundleId}`, piecesCount, status: statuses[index],
                ...(bundleCreatedAt ? { createdAt: new Date(bundleCreatedAt) } : {}),
            })))
            return { id, ItemId: itemId, batchCode, bundleIds }
        },
        async movement(batch: Pick<InventoryReadBatch, 'id' | 'batchCode'>, ids: string[], options: {
            type?: StockMovementType; refType?: StockMovementRefType; undoOf?: number; refId?: string;
            createdAt?: string; actorId?: string | null; piecesCount?: number
        } = {}) {
            const piecesCount = options.piecesCount ?? 5
            const record = await DB_PRIMARY.StockMovement.create({
                ItemId: itemId, CreatedByAccountId: options.actorId ?? null, movementCode: null,
                UndoOfStockMovementId: options.undoOf ?? null, undoReasonCode: null, undoNote: null,
                movementType: options.type ?? 'IN', refType: options.refType ?? 'BATCH',
                refId: options.refId ?? batch.id, refCode: batch.batchCode,
                qty: ids.length * piecesCount, qtyBefore: 0, qtyAfter: ids.length * piecesCount,
                ...(options.createdAt ? { createdAt: new Date(options.createdAt) } : {}),
            })
            movementIds.push(Number(record.id))
            if (options.undoOf !== undefined) compensationIds.push(Number(record.id))
            await DB_PRIMARY.StockMovementBundle.bulkCreate(ids.map((BundleId) => ({
                StockMovementId: record.id, BundleId, piecesCount,
            })))
            return record
        },
        async invalidate(batch: Pick<InventoryReadBatch, 'batchCode'>, ids: string[], actorId: string, createdAt: string) {
            const sources = await DB_PRIMARY.QrBundle.findAll({
                where: { id: ids }, attributes: ['id', 'bundleCode', 'piecesCount', 'status'],
            })
            if (sources.length !== ids.length || sources.some((source) => !['QR_GENERATED', 'IN_STOCK'].includes(source.status))) {
                throw new Error('Invalid adjustment read fixture sources')
            }
            const id = uuidv7()
            await DB_PRIMARY.Repacking.create({
                id, code: `${prefix}-${id.replace(/-/g, '').slice(-24)}`, CreatedByAccountId: actorId, createdAt: new Date(createdAt),
            })
            repackingIds.push(id)
            await DB_PRIMARY.RepackingSourceBundle.bulkCreate(sources.map((source) => ({
                RepackingId: id, RepackingGroupId: null, QrBundleId: source.id,
                previousStatus: source.status as 'QR_GENERATED' | 'IN_STOCK',
                isStockDeducted: source.status === 'IN_STOCK', snapBundleCode: source.bundleCode, snapPiecesCount: source.piecesCount,
                snapBatchCode: batch.batchCode, createdAt: new Date(createdAt),
            })))
            await DB_PRIMARY.QrBundle.update({ status: 'INVALID' }, { where: { id: ids } })
        },
        async clear() {
            // Respect the self-referencing undo FK and delete only IDs created by this fixture.
            if (movementIds.length) await DB_PRIMARY.StockMovementBundle.destroy({ where: { StockMovementId: movementIds } })
            if (compensationIds.length) await DB_PRIMARY.StockMovement.destroy({ where: { id: compensationIds } })
            if (movementIds.length) await DB_PRIMARY.StockMovement.destroy({ where: { id: movementIds } })
            if (repackingIds.length) {
                await DB_PRIMARY.RepackingSourceBundle.destroy({ where: { RepackingId: repackingIds } })
                await DB_PRIMARY.Repacking.destroy({ where: { id: repackingIds } })
            }
            if (batchIds.length) {
                await DB_PRIMARY.QrBundle.destroy({ where: { QrBatchId: batchIds } })
                await DB_PRIMARY.QrBatch.destroy({ where: { id: batchIds } })
            }
            batchIds.length = movementIds.length = compensationIds.length = repackingIds.length = 0
        },
    }
}

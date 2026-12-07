/**
 * CreateAdjustment Integration Tests
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdjustmentUseCase } from '../../../../src/usecases/adjustment'
import { stockInUseCase as actualStockInUseCase } from '../../../../src/usecases/stockMovement'
import {
    QR_BUNDLE,
    REPACKING,
    ROLE_ID,
    STOCK_MOVEMENT,
} from '../../../../src/constants/AppConstants'
import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { cleanTablesAndReseed } from '../../../setup'
import { ITEM } from '../../../../src/constants/AppConstants'
import {
    createTestInternalAccount,
    createTestPanelProduct,
    createTestQrBatch,
} from '../../../fixtures'
import { mockQueueManager } from '../../../mocks/MockQueueManager'
import { generateItemCode } from '../../../../src/helpers/ItemHelper'
import { v7 as uuidv7 } from 'uuid'

const FAKE_UUID = '01999999-9999-7def-8abc-999999999999'
let creatorAccount: any

/** Stock source bundles in under the same actor used by the adjustment. */
const stockInUseCase = {
    execute: (data: unknown) => actualStockInUseCase.execute({
        data,
        CreatedByAccountId: creatorAccount.id,
    }),
}

async function createUniquePanelProduct(panelType: 'XS' | 'X1' | 'X3' | 'X2' | 'UL') {
    const start = 200 + Math.floor(Date.now() % 700)

    for (let i = 0; i < 700; i += 1) {
        const thicknessMm = 201 + ((start + i) % 699)

        try {
            return await createTestPanelProduct({ panelType, thicknessMm })
        } catch (err: any) {
            if (err?.name !== 'SequelizeUniqueConstraintError') {
                throw err
            }
        }
    }

    throw new Error(`Unable to create unique test panel product for ${panelType}`)
}

async function setupSourceBatch(params: {
    product: any
    lengthMm?: number
    stockIn?: boolean
    bundles?: Array<{ index: number; qty: number }>
}) {
    const batch = await createTestQrBatch({
        ProductMasterId: params.product.id,
        ProjectId: null,
        lengthMm: params.lengthMm ?? 2700,
        bundles: params.bundles || [
            { index: 1, qty: 5 },
            { index: 2, qty: 5 },
        ],
    })

    const { Item, QrBundle } = (global as any).DB_PRIMARY
    const bundles = await QrBundle.findAll({
        where: { QrBatchId: batch.id },
        order: [['id', 'ASC']],
    })
    const bundleIds = bundles.map((bundle: any) => bundle.id)
    const item = await Item.findByPk(batch.ItemId)

    if (params.stockIn) {
        const stockInResult = await stockInUseCase.execute({ bundleIds })
        if (stockInResult.successCount !== bundleIds.length) {
            throw new Error('StockIn setup failed')
        }
    }

    return {
        batch,
        item,
        bundles,
        bundleIds,
        sourceLengthMm: Number(item.lengthMm),
    }
}

describe('CreateAdjustment', () => {
    let panelXSProduct: any
    let panelX1Product: any

    beforeAll(async () => {
        creatorAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
        })
        panelXSProduct = await createUniquePanelProduct('XS')
        panelX1Product = await createUniquePanelProduct('X1')
    })

    beforeEach(async () => {
        vi.clearAllMocks()

        await cleanTablesAndReseed(
            'tb_repacking_result_batch',
            'tb_repacking_source_bundle',
            'tb_repacking_group',
            'tb_repacking',
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_sequence'
        )
    }, 20000)

    it('should create crushing-only adjustment and invalidate source bundles without stock movement', async () => {
        const source = await setupSourceBatch({ product: panelXSProduct })

        const result = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: panelXSProduct.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        expect(result.id).toBeDefined()
        expect(result.code).toMatch(/^RPK-\d{4}-\d{4}$/)

        const { Repacking, RepackingGroup, RepackingSourceBundle, RepackingResultBatch, QrBundle, StockMovement } = (global as any).DB_PRIMARY
        const repacking = await Repacking.findByPk(result.id)
        expect(repacking).toBeTruthy()

        const groupRows = await RepackingGroup.findAll({ where: { RepackingId: result.id } })
        expect(groupRows).toHaveLength(1)
        expect(groupRows[0]).toMatchObject({
            ProductMasterId: panelXSProduct.id,
            SourceItemId: source.item.id,
            sourceItemCode: source.item.itemCode,
            sourceLengthMm: source.sourceLengthMm,
            sourceTotalBundles: 2,
            sourceTotalPieces: 10,
            sourceTotalLengthMm: 27000,
            resultTotalBundles: 0,
            resultTotalPieces: 0,
            resultUsedLengthMm: 0,
            offcutLengthMm: 27000,
        })

        const sourceRows = await RepackingSourceBundle.findAll({
            where: { RepackingId: result.id },
            order: [['id', 'ASC']],
        })
        expect(sourceRows).toHaveLength(2)
        expect(sourceRows.every((row: any) => row.RepackingGroupId === groupRows[0].id)).toBe(true)
        expect(sourceRows.every((row: any) => row.previousStatus === QR_BUNDLE.STATUS.QR_GENERATED)).toBe(true)
        expect(sourceRows.every((row: any) => row.isStockDeducted === false)).toBe(true)

        const resultBatchCount = await RepackingResultBatch.count({
            where: { RepackingId: result.id },
        })
        expect(resultBatchCount).toBe(0)

        const updatedBundles = await QrBundle.findAll({ where: { id: source.bundleIds } })
        expect(updatedBundles.every((bundle: any) => bundle.status === QR_BUNDLE.STATUS.INVALID)).toBe(true)

        const stockMovementCount = await StockMovement.count({
            where: { refType: STOCK_MOVEMENT.REF_TYPE.REPACKING, refId: result.id },
        })
        expect(stockMovementCount).toBe(0)
    })

    it('should create same-length repacking result batch and enqueue QR export', async () => {
        const addBulkJobsSpy = vi.spyOn(mockQueueManager, 'addBulkJobs')
        const source = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 10 }],
        })

        const result = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: panelXSProduct.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [
                            {
                                lengthMm: 2700,
                                bundles: [
                                    { qty: 2, piecesCount: 4 },
                                    { qty: 1, piecesCount: 2 },
                                ],
                            },
                        ],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        await Promise.resolve()
        await Promise.resolve()

        const { RepackingGroup, RepackingResultBatch, QrBatch, QrBundle } = (global as any).DB_PRIMARY
        const group = await RepackingGroup.findOne({ where: { RepackingId: result.id } })
        expect(group).toMatchObject({
            resultTotalBundles: 3,
            resultTotalPieces: 10,
            resultUsedLengthMm: 27000,
            offcutLengthMm: 0,
        })

        const resultRows = await RepackingResultBatch.findAll({
            where: { RepackingId: result.id },
        })
        expect(resultRows).toHaveLength(1)
        expect(resultRows[0]).toMatchObject({
            RepackingGroupId: group.id,
            ItemId: source.item.id,
            classification: REPACKING.RESULT_CLASSIFICATION.REPACKING,
            snapItemCode: source.item.itemCode,
            snapLengthMm: 2700,
            snapTotalBundles: 3,
            snapTotalPieces: 10,
        })

        const createdBatch = await QrBatch.findByPk(resultRows[0].QrBatchId)
        expect(createdBatch.ItemId).toBe(source.item.id)
        expect(createdBatch.CreatedByAccountId).toBe(creatorAccount.id)

        const generatedBundles = await QrBundle.findAll({
            where: { QrBatchId: createdBatch.id },
            order: [['bundleCode', 'ASC']],
        })
        expect(generatedBundles).toHaveLength(3)
        expect(generatedBundles.map((bundle: any) => Number(bundle.piecesCount)).sort((a, b) => b - a)).toEqual([4, 4, 2])
        expect(generatedBundles.every((bundle: any) => bundle.status === QR_BUNDLE.STATUS.QR_GENERATED)).toBe(true)
        expect(addBulkJobsSpy).toHaveBeenCalledWith(
            QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
            expect.arrayContaining([
                expect.objectContaining({
                    name: QUEUE_NAMES.QR_BATCH_EXPORT_PDF,
                    data: expect.objectContaining({ QrBatchId: createdBatch.id }),
                }),
            ])
        )
    })

    it('should create recutting item by product master and result length when item does not exist yet', async () => {
        const source = await setupSourceBatch({
            product: panelX1Product,
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 10 }],
        })

        const result = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: panelX1Product.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [
                            {
                                lengthMm: 1000,
                                bundles: [{ qty: 1, piecesCount: 2 }],
                            },
                        ],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const { Item, RepackingResultBatch } = (global as any).DB_PRIMARY
        const resultRows = await RepackingResultBatch.findAll({
            where: { RepackingId: result.id },
        })
        expect(resultRows).toHaveLength(1)
        expect(resultRows[0].classification).toBe(REPACKING.RESULT_CLASSIFICATION.RECUTTING)
        expect(resultRows[0].snapLengthMm).toBe(1000)
        expect(resultRows[0].ItemId).not.toBe(source.item.id)

        const createdItem = await Item.findByPk(resultRows[0].ItemId)
        expect(createdItem.ProductMasterId).toBe(panelX1Product.id)
        expect(Number(createdItem.lengthMm)).toBe(1000)
    })

    it('locks an output Item created after preload before reserving shared sequences', async () => {
        const source = await setupSourceBatch({ product: panelX1Product })
        const { Item, ProductMaster, RepackingResultBatch, sequelize } = DB_PRIMARY
        // The create fixture returns identity only; code generation needs persisted panel dimensions.
        const outputProduct = await ProductMaster.findByPk(panelX1Product.id)
        expect(outputProduct).not.toBeNull()
        const outputItemCode = generateItemCode(outputProduct!, 1000)
        const originalFindAll = Item.findAll.bind(Item)
        let lateItem: { id: string; itemCode: string } | undefined
        const preloadSpy = vi.spyOn(Item, 'findAll').mockImplementation((async (options: any) => {
            const rows = await originalFindAll(options)
            // Commit the competing creation at the exact preload boundary, without timing sleeps.
            if (!options.transaction && options.attributes?.join(',') === 'id,itemCode' && !lateItem) {
                lateItem = await Item.create({
                    id: uuidv7(), ProductMasterId: panelX1Product.id,
                    itemCode: outputItemCode, lengthMm: 1000, stockPcs: 0,
                })
            }
            return rows
        }) as any)
        const lockSpy = vi.spyOn(Item, 'findByPk')
        const querySpy = vi.spyOn(sequelize, 'query')
        try {
            const result = await createAdjustmentUseCase.execute({
                data: { groups: [{
                    ProductMasterId: panelX1Product.id, sourceLengthMm: source.sourceLengthMm,
                    sourceBundleIds: source.bundleIds,
                    results: [{ lengthMm: 1000, bundles: [{ qty: 1, piecesCount: 2 }] }],
                }] },
                CreatedByAccountId: creatorAccount.id,
            })
            expect(lateItem).toBeDefined()
            const lockIndex = lockSpy.mock.calls.findIndex(([id, options]: any[]) =>
                id === lateItem!.id && options?.transaction && options?.lock === options.transaction.LOCK.UPDATE)
            const sequenceIndex = querySpy.mock.calls.findIndex(([, options]: any[]) =>
                options?.replacements?.name === REPACKING.SEQUENCE_NAME)
            expect(lockIndex).toBeGreaterThanOrEqual(0)
            expect(sequenceIndex).toBeGreaterThanOrEqual(0)
            expect(lockSpy.mock.invocationCallOrder[lockIndex]).toBeLessThan(querySpy.mock.invocationCallOrder[sequenceIndex])
            const outputs = await RepackingResultBatch.findAll({ where: { RepackingId: result.id } })
            expect(outputs).toHaveLength(1)
            expect(outputs[0].ItemId).toBe(lateItem!.id)
        } finally {
            preloadSpy.mockRestore()
            lockSpy.mockRestore()
            querySpy.mockRestore()
        }
    })

    it('keeps stock consistent when scan races adjustment of a QR_GENERATED source', async () => {
        const source = await setupSourceBatch({ product: panelXSProduct, bundles: [{ index: 1, qty: 5 }] })
        const [adjustment, scan] = await Promise.allSettled([
            createAdjustmentUseCase.execute({
                data: { groups: [{ ProductMasterId: panelXSProduct.id, sourceLengthMm: source.sourceLengthMm, sourceBundleIds: source.bundleIds, results: [] }] },
                CreatedByAccountId: creatorAccount.id,
            }),
            stockInUseCase.execute({ bundleIds: source.bundleIds }),
        ])
        expect(adjustment.status).toBe('fulfilled')
        expect(scan.status).toBe('fulfilled')
        if (scan.status === 'fulfilled') {
            expect(scan.value.results.every((result) => result.status === 'SUCCESS' || result.reason === 'INVALID_STATUS')).toBe(true)
        }
        const { Item, QrBundle, StockMovement } = (global as any).DB_PRIMARY
        expect(Number((await Item.findByPk(source.item.id)).stockPcs)).toBe(0)
        expect((await QrBundle.findByPk(source.bundleIds[0])).status).toBe(QR_BUNDLE.STATUS.INVALID)
        const rows = await StockMovement.findAll({ where: { ItemId: source.item.id } })
        const delta = rows.reduce((sum: number, row: any) => sum + (row.movementType === 'IN' ? Number(row.qty) : -Number(row.qty)), 0)
        expect(delta).toBe(0)
        expect(rows.every((row: any) => /^MOV-\d{4}-\d{5,}$/.test(row.movementCode))).toBe(true)
    })

    it('should deduct stock and write stock movement only for source bundles that were IN_STOCK', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            bundles: [
                { index: 1, qty: 5 },
                { index: 2, qty: 3 },
            ],
        })
        const stockInResult = await stockInUseCase.execute({
            bundleIds: [source.bundleIds[0]],
        })
        if (stockInResult.successCount !== 1) {
            throw new Error('StockIn partial setup failed')
        }

        const result = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: panelXSProduct.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const { Item, RepackingSourceBundle, StockMovement, StockMovementBundle } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(source.item.id)
        expect(Number(item.stockPcs)).toBe(0)

        const sourceRows = await RepackingSourceBundle.findAll({
            where: { RepackingId: result.id },
            order: [['id', 'ASC']],
        })
        expect(
            sourceRows.map((row: any) => ({
                previousStatus: row.previousStatus,
                isStockDeducted: row.isStockDeducted,
            }))
        ).toEqual([
            {
                previousStatus: QR_BUNDLE.STATUS.IN_STOCK,
                isStockDeducted: true,
            },
            {
                previousStatus: QR_BUNDLE.STATUS.QR_GENERATED,
                isStockDeducted: false,
            },
        ])

        const movements = await StockMovement.findAll({
            where: {
                ItemId: source.item.id,
                movementType: STOCK_MOVEMENT.TYPE.OUT,
                refType: STOCK_MOVEMENT.REF_TYPE.REPACKING,
                refId: result.id,
            },
        })
        expect(movements).toHaveLength(1)
        expect(movements[0].movementCode).toMatch(/^MOV-\d{4}-\d{5,}$/)
        expect(Number(movements[0].qty)).toBe(5)
        expect(Number(movements[0].qtyBefore)).toBe(5)
        expect(Number(movements[0].qtyAfter)).toBe(0)
        expect(movements[0].refCode).toBe(result.code)
        expect(movements[0].CreatedByAccountId).toBe(creatorAccount.id)

        const movementBundleCount = await StockMovementBundle.count({
            where: { StockMovementId: movements[0].id },
        })
        expect(movementBundleCount).toBe(1)
    })

    it('should reject duplicate source bundle ids before reading QR bundle rows', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            bundles: [{ index: 1, qty: 5 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: source.sourceLengthMm,
                            sourceBundleIds: [source.bundleIds[0], source.bundleIds[0]],
                            results: [],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 422 })
    })

    it('should reject mismatched product master guard value', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            bundles: [{ index: 1, qty: 5 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelX1Product.id,
                            sourceLengthMm: source.sourceLengthMm,
                            sourceBundleIds: source.bundleIds,
                            results: [],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 400 })
    })

    // A result length past the 4-digit item code slot would produce a malformed
    // code for the new bundles, so it is rejected before any work happens.
    it('should reject a result length above the item code ceiling', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 5 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: 2700,
                            sourceBundleIds: source.bundleIds,
                            results: [
                                {
                                    lengthMm: ITEM.MAX_PANEL_LENGTH_MM + 1,
                                    bundles: [{ qty: 1, piecesCount: 1 }],
                                },
                            ],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 422 })
    })

    it('should reject mismatched source length guard value', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 5 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: 2600,
                            sourceBundleIds: source.bundleIds,
                            results: [],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 400 })
    })

    it('should reject source bundles with different source items in one group', async () => {
        const firstSource = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 5 }],
        })
        const secondSource = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2600,
            bundles: [{ index: 1, qty: 5 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: firstSource.sourceLengthMm,
                            sourceBundleIds: [firstSource.bundleIds[0], secondSource.bundleIds[0]],
                            results: [],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 400 })
    })

    it('should reject invalid cutting allocation', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
            lengthMm: 2000,
            bundles: [{ index: 1, qty: 2 }],
        })

        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: source.sourceLengthMm,
                            sourceBundleIds: source.bundleIds,
                            results: [
                                {
                                    lengthMm: 2000,
                                    bundles: [{ qty: 3, piecesCount: 1 }],
                                },
                            ],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 400 })
    })

    it('should reject source bundle not found', async () => {
        await expect(
            createAdjustmentUseCase.execute({
                data: {
                    groups: [
                        {
                            ProductMasterId: panelXSProduct.id,
                            sourceLengthMm: 2700,
                            sourceBundleIds: [FAKE_UUID],
                            results: [],
                        },
                    ],
                },
                CreatedByAccountId: creatorAccount.id,
            })
        ).rejects.toMatchObject({ num: 404 })
    })
})

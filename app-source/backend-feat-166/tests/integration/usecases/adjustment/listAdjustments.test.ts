/**
 * ListAdjustments Integration Tests
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createAdjustmentUseCase, listAdjustmentsUseCase } from '../../../../src/usecases/adjustment'
import { ROLE_ID } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestInternalAccount,
    createTestPanelProduct,
    createTestQrBatch,
} from '../../../fixtures'

const CREATOR_FULL_NAME = 'Adjustment Creator'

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

async function setupSourceBatch(params?: {
    lengthMm?: number
    product?: any
    bundles?: Array<{ index: number; qty: number }>
    productOverrides?: Parameters<typeof createTestPanelProduct>[0]
}) {
    const product = params?.product || await createTestPanelProduct({ thicknessMm: 80, ...params?.productOverrides })
    const batch = await createTestQrBatch({
        ProductMasterId: product.id,
        ProjectId: null,
        lengthMm: params?.lengthMm ?? 3000,
        bundles: params?.bundles || [{ index: 1, qty: 10 }],
    })

    const { Item, QrBundle } = (global as any).DB_PRIMARY
    const bundles = await QrBundle.findAll({
        where: { QrBatchId: batch.id },
        order: [['id', 'ASC']],
    })
    const item = await Item.findByPk(batch.ItemId)

    return {
        product,
        batch,
        item,
        sourceLengthMm: Number(item.lengthMm),
        bundleIds: bundles.map((bundle: any) => bundle.id),
    }
}

async function getResultSnapshots(adjustmentId: string) {
    const { RepackingResultBatch } = (global as any).DB_PRIMARY
    return RepackingResultBatch.findAll({
        where: { RepackingId: adjustmentId },
        order: [['id', 'ASC']],
    })
}

describe('ListAdjustments', () => {
    let creatorAccount: any
    let panelXSProduct: any
    let panelX1Product: any
    let panelUlProduct: any

    beforeAll(async () => {
        creatorAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: CREATOR_FULL_NAME,
        })
        panelXSProduct = await createUniquePanelProduct('XS')
        panelX1Product = await createUniquePanelProduct('X1')
        panelUlProduct = await createUniquePanelProduct('UL')
    })

    beforeEach(async () => {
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

    it('should list adjustments ordered by id desc with paginated metadata', async () => {
        const firstSource = await setupSourceBatch({
            product: panelXSProduct,
        })
        const secondSource = await setupSourceBatch({
            product: panelX1Product,
        })

        const first = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: firstSource.product.id,
                        sourceLengthMm: firstSource.sourceLengthMm,
                        sourceBundleIds: firstSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })
        const second = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: secondSource.product.id,
                        sourceLengthMm: secondSource.sourceLengthMm,
                        sourceBundleIds: secondSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const result = await listAdjustmentsUseCase.execute({
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)
        expect(result.page).toBe(1)
        expect(result.pageSize).toBe(10)
        expect(result.pageNum).toBe(1)
        expect(result.records.map((record) => record.id)).toEqual([second.id, first.id])
        expect(result.records[0].CreatedByAccountId).toBe(creatorAccount.id)
        expect(result.records[0].CreatedByAccount).toEqual({
            id: creatorAccount.id,
            fullName: CREATOR_FULL_NAME,
        })
    })

    it('should filter by searchNewItemCode using prefix search', async () => {
        const source = await setupSourceBatch({
            lengthMm: 3000,
            product: panelXSProduct,
        })

        const matchingAdjustment = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: source.product.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [
                            {
                                lengthMm: 2500,
                                bundles: [{ qty: 1, piecesCount: 2 }],
                            },
                        ],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })
        const [matchingResultSnapshot] = await getResultSnapshots(matchingAdjustment.id)

        const nonMatchingSource = await setupSourceBatch({
            product: panelUlProduct,
        })
        await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: nonMatchingSource.product.id,
                        sourceLengthMm: nonMatchingSource.sourceLengthMm,
                        sourceBundleIds: nonMatchingSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const result = await listAdjustmentsUseCase.execute({
            searchNewItemCode: matchingResultSnapshot.snapItemCode.slice(0, 8),
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records).toHaveLength(1)
        expect(result.records[0].id).toBe(matchingAdjustment.id)
        expect(result.records[0].newItemCodes).toContain(matchingResultSnapshot.snapItemCode)
    })

    it('should filter by searchSourceItemCode using prefix search', async () => {
        const matchingSource = await setupSourceBatch({
            product: panelXSProduct,
        })
        const nonMatchingSource = await setupSourceBatch({
            product: panelX1Product,
        })

        const matchingAdjustment = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: matchingSource.product.id,
                        sourceLengthMm: matchingSource.sourceLengthMm,
                        sourceBundleIds: matchingSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })
        await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: nonMatchingSource.product.id,
                        sourceLengthMm: nonMatchingSource.sourceLengthMm,
                        sourceBundleIds: nonMatchingSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const result = await listAdjustmentsUseCase.execute({
            searchSourceItemCode: matchingSource.item.itemCode.slice(0, 8),
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records).toHaveLength(1)
        expect(result.records[0].id).toBe(matchingAdjustment.id)
        expect(result.records[0].sourceItemCodes).toContain(matchingSource.item.itemCode)
    })

    it('should return empty new item codes and new batch codes for crushing-only adjustment', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
        })

        await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: source.product.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const result = await listAdjustmentsUseCase.execute({
            page: 1,
            pageSize: 10,
        })

        expect(result.records).toHaveLength(1)
        expect(result.records[0].sourceItemCodes).toEqual([source.item.itemCode])
        expect(result.records[0].newItemCodes).toEqual([])
        expect(result.records[0].newBatchCodes).toEqual([])
    })

    it('should paginate adjustment records', async () => {
        const firstSource = await setupSourceBatch({
            product: panelXSProduct,
        })
        const secondSource = await setupSourceBatch({
            product: panelX1Product,
        })

        const first = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: firstSource.product.id,
                        sourceLengthMm: firstSource.sourceLengthMm,
                        sourceBundleIds: firstSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })
        const second = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: secondSource.product.id,
                        sourceLengthMm: secondSource.sourceLengthMm,
                        sourceBundleIds: secondSource.bundleIds,
                        results: [],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const page1 = await listAdjustmentsUseCase.execute({ page: 1, pageSize: 1 })
        const page2 = await listAdjustmentsUseCase.execute({ page: 2, pageSize: 1 })

        expect(page1.count).toBe(2)
        expect(page1.records).toHaveLength(1)
        expect(page1.pageNum).toBe(2)
        expect(page1.records[0].id).toBe(second.id)

        expect(page2.count).toBe(2)
        expect(page2.records).toHaveLength(1)
        expect(page2.pageNum).toBe(2)
        expect(page2.records[0].id).toBe(first.id)
    })
})

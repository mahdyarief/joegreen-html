/**
 * GetAdjustment Integration Tests
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createAdjustmentUseCase, getAdjustmentUseCase } from '../../../../src/usecases/adjustment'
import { QR_BUNDLE, REPACKING, ROLE_ID } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestInternalAccount,
    createTestPanelProduct,
    createTestQrBatch,
    createTestUpload,
} from '../../../fixtures'

const FAKE_UUID = '01999999-9999-7def-8abc-999999999999'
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
    const product = params?.product || await createTestPanelProduct(params?.productOverrides)
    const batch = await createTestQrBatch({
        ProductMasterId: product.id,
        ProjectId: null,
        lengthMm: params?.lengthMm ?? 2700,
        bundles: params?.bundles || [
            { index: 1, qty: 5 },
            { index: 2, qty: 5 },
        ],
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
        bundles,
        sourceLengthMm: Number(item.lengthMm),
        bundleIds: bundles.map((bundle: any) => bundle.id),
    }
}

describe('GetAdjustment', () => {
    let creatorAccount: any
    let panelXSProduct: any

    beforeAll(async () => {
        creatorAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: CREATOR_FULL_NAME,
        })
        panelXSProduct = await createUniquePanelProduct('XS')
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

    it('should get crushing-only adjustment detail with source group and empty result sections', async () => {
        const source = await setupSourceBatch({
            product: panelXSProduct,
        })

        const created = await createAdjustmentUseCase.execute({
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

        const result = await getAdjustmentUseCase.execute({ id: created.id })

        expect(result.id).toBe(created.id)
        expect(result.code).toBe(created.code)
        expect(result.CreatedByAccountId).toBe(creatorAccount.id)
        expect(result.CreatedByAccount).toEqual({
            id: creatorAccount.id,
            fullName: CREATOR_FULL_NAME,
        })
        expect(result.summary).toEqual({
            sourceBundleCount: 2,
            resultBundleCount: 0,
        })
        expect(result.generatedBundles).toEqual([])
        expect(result.groups).toHaveLength(1)

        const group = result.groups[0]
        expect(group.ProductMasterId).toBe(source.product.id)
        expect(group.sourceItem).toMatchObject({
            id: source.item.id,
            itemCode: source.item.itemCode,
            lengthMm: source.sourceLengthMm,
        })
        expect(group.sourceItem.name).toEqual(expect.any(String))
        expect(group.summary).toMatchObject({
            sourceBundleCount: 2,
            resultBundleCount: 0,
            sourceTotalPieces: 10,
            resultTotalPieces: 0,
            sourceTotalLengthMm: 27000,
            resultUsedLengthMm: 0,
            offcutLengthMm: 27000,
        })
        expect(group.sourceBundles).toHaveLength(2)
        expect(group.sourceBundles.every((bundle) => bundle.previousStatus === QR_BUNDLE.STATUS.QR_GENERATED)).toBe(true)
        expect(group.sourceBundles.every((bundle) => bundle.isStockDeducted === false)).toBe(true)
        expect(group.sourceBundles.map((bundle) => bundle.totalLengthMm)).toEqual([13500, 13500])
        expect(group.resultConfigs).toEqual([])
    })

    it('should get result configs split by bundle pieces count for the same output item', async () => {
        const source = await setupSourceBatch({
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 10 }],
            product: panelXSProduct,
        })

        const created = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: source.product.id,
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

        const result = await getAdjustmentUseCase.execute({ id: created.id })
        const group = result.groups[0]
        const configs = [...group.resultConfigs].sort((a, b) => b.piecesCount - a.piecesCount)

        expect(result.summary).toEqual({
            sourceBundleCount: 1,
            resultBundleCount: 3,
        })
        expect(group.summary).toMatchObject({
            sourceTotalPieces: 10,
            resultTotalPieces: 10,
            sourceTotalLengthMm: 27000,
            resultUsedLengthMm: 27000,
            offcutLengthMm: 0,
        })
        expect(configs).toHaveLength(2)
        expect(configs[0]).toMatchObject({
            classification: REPACKING.RESULT_CLASSIFICATION.REPACKING,
            ItemId: source.item.id,
            itemCode: source.item.itemCode,
            lengthMm: 2700,
            qty: 2,
            piecesCount: 4,
            totalPieces: 8,
            totalLengthMm: 21600,
        })
        expect(configs[0].bundles).toHaveLength(2)
        expect(configs[1]).toMatchObject({
            classification: REPACKING.RESULT_CLASSIFICATION.REPACKING,
            ItemId: source.item.id,
            itemCode: source.item.itemCode,
            lengthMm: 2700,
            qty: 1,
            piecesCount: 2,
            totalPieces: 2,
            totalLengthMm: 5400,
        })
        expect(configs[1].bundles).toHaveLength(1)
        expect(result.generatedBundles).toHaveLength(3)
        expect(result.generatedBundles.every((bundle) => bundle.status === QR_BUNDLE.STATUS.QR_GENERATED)).toBe(true)
        expect(result.generatedBundles.every((bundle) => bundle.batchCode === configs[0].batchCode)).toBe(true)
    })

    it('should get mixed repacking and recutting result configs in one group', async () => {
        const source = await setupSourceBatch({
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 10 }],
            product: panelXSProduct,
        })

        const created = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: source.product.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [
                            {
                                lengthMm: 2700,
                                bundles: [{ qty: 2, piecesCount: 4 }],
                            },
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

        const result = await getAdjustmentUseCase.execute({ id: created.id })
        const group = result.groups[0]
        const classifications = group.resultConfigs.map((config) => config.classification).sort()
        const recuttingConfig = group.resultConfigs.find(
            (config) => config.classification === REPACKING.RESULT_CLASSIFICATION.RECUTTING
        )!

        expect(classifications).toEqual([
            REPACKING.RESULT_CLASSIFICATION.RECUTTING,
            REPACKING.RESULT_CLASSIFICATION.REPACKING,
        ])
        expect(group.summary).toMatchObject({
            sourceTotalLengthMm: 27000,
            resultUsedLengthMm: 23600,
            offcutLengthMm: 3400,
            resultTotalPieces: 10,
        })
        expect(recuttingConfig.lengthMm).toBe(1000)
        expect(recuttingConfig.qty).toBe(1)
        expect(recuttingConfig.piecesCount).toBe(2)
        expect(recuttingConfig.totalLengthMm).toBe(2000)
        expect(result.generatedBundles).toHaveLength(3)
    })

    it('should include file metadata for generated bundles when FileId exists and null otherwise', async () => {
        const source = await setupSourceBatch({
            lengthMm: 2700,
            bundles: [{ index: 1, qty: 6 }],
            product: panelXSProduct,
        })
        const created = await createAdjustmentUseCase.execute({
            data: {
                groups: [
                    {
                        ProductMasterId: source.product.id,
                        sourceLengthMm: source.sourceLengthMm,
                        sourceBundleIds: source.bundleIds,
                        results: [
                            {
                                lengthMm: 2700,
                                bundles: [
                                    { qty: 1, piecesCount: 4 },
                                    { qty: 1, piecesCount: 2 },
                                ],
                            },
                        ],
                    },
                ],
            },
            CreatedByAccountId: creatorAccount.id,
        })

        const { QrBundle, RepackingResultBatch } = (global as any).DB_PRIMARY
        const upload = await createTestUpload(creatorAccount.id)
        const resultBatch = await RepackingResultBatch.findOne({
            where: { RepackingId: created.id },
        })
        const createdBundles = await QrBundle.findAll({
            where: { QrBatchId: resultBatch.QrBatchId },
            order: [['id', 'ASC']],
        })
        await createdBundles[0].update({ FileId: upload.id })

        const result = await getAdjustmentUseCase.execute({ id: created.id })
        const generatedBundles = result.generatedBundles

        expect(generatedBundles).toHaveLength(2)
        expect(generatedBundles[0].File).toBeTruthy()
        expect(generatedBundles[0].File?.id).toBe(upload.id)
        expect(generatedBundles[0].File?.url).toBeDefined()
        expect(generatedBundles[1].File).toBeNull()
    })

    it('should reject when adjustment is not found', async () => {
        await expect(
            getAdjustmentUseCase.execute({ id: FAKE_UUID })
        ).rejects.toMatchObject({ num: 404 })
    })
})

/**
 * CreateQrBatch Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { createQrBatchUseCase } from '../../../../src/usecases/qrBatch'
import { listBcProductionOrderLinesDropdownUseCase } from '../../../../src/usecases/dropdown'
import { BC_SYNC, QR_BUNDLE } from '../../../../src/constants/AppConstants'
import { buildBundleSequenceName } from '../../../../src/helpers/QrBatchHelper'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestAccessoryProduct,
    createTestCustomer,
    createTestInternalAccount,
    createTestItem,
    createTestPanelProduct,
    createTestProject,
    ROLE_ID,
} from '../../../fixtures'

async function createMatchedBcLine(thicknessMm: number, lengthMm = 3000) {
    const product = await createTestPanelProduct({
        thicknessMm,
        ...(lengthMm < 1000 ? { minLengthMm: 499, lengthStepMm: 1 } : {}),
    })
    const item = await createTestItem({ ProductMasterId: product.id, lengthMm })
    const { BcReleasedProdOrderLine, BcItemUom, BcResource } = (global as any).DB_PRIMARY
    const resource = await BcResource.create({
        id: uuidv7(),
        no: 'QR-RESOURCE-01',
        name: 'QR Test Resource',
        rawPayload: {},
        lastSyncedAt: new Date(),
    })
    await BcItemUom.create({
        id: uuidv7(),
        itemNo: item.itemCode,
        code: 'PC',
        qtyPerUOM: 1,
        rawPayload: {},
        lastSyncedAt: new Date(),
    })
    const line = await BcReleasedProdOrderLine.create({
        id: uuidv7(),
        prodOrderNo: 'RPO-QR-001',
        lineNo: 10000,
        itemNo: item.itemCode,
        description: 'Matched panel',
        thickness: 75,
        ItemId: item.id,
        ProductMasterId: product.id,
        localMatchStatus: BC_SYNC.LOCAL_MATCH_STATUS.MATCHED,
        rawPayload: {},
        lastSyncedAt: new Date(),
    })

    return { item, line, resource }
}

async function countQrSequences(): Promise<number> {
    const { sequelize } = (global as any).DB_PRIMARY
    const bundlePrefix = `${QR_BUNDLE.BUNDLE_SEQUENCE_NAME}:`
    const [rows]: any = await sequelize.query(
        `SELECT COUNT(*) AS count FROM tb_sequence
         WHERE name = :batchSequenceName OR LEFT(name, :bundlePrefixLength) = :bundlePrefix`,
        {
            replacements: {
                batchSequenceName: QR_BUNDLE.BATCH_SEQUENCE_NAME,
                bundlePrefixLength: bundlePrefix.length,
                bundlePrefix,
            },
        }
    )

    return Number(rows[0].count)
}

describe('CreateQrBatch', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_bc_released_prod_order_lines',
            'tb_bc_item_uoms',
            'tb_bc_resources',
            'tb_bc_integration_outbox',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_account',
            'tb_product_master',
            'tb_project',
            'tb_customer',
            'tb_sequence'
        )
    })

    it('should create batch and bundles and generate item', async () => {
        const product = await createTestPanelProduct()
        const customer = await createTestCustomer()
        const project = await createTestProject(customer.id)
        const creator = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: 'QR Creator',
        })

        const result = await createQrBatchUseCase.execute(
            {
                ProductMasterId: product.id,
                lengthMm: 3000,
                ProjectId: project.id,
                bundles: [
                    { index: 1, qty: 6 },
                    { index: 2, qty: 5 },
                ],
            },
            creator.id
        )

        expect(result.id).toBeDefined()
        expect(result.batchCode).toMatch(/^BATCH-\d{8}$/)
        expect(result.totalBundles).toBe(2)
        expect(result.totalPieces).toBe(11)

        const { QrBatch, QrBundle, Item } = (global as any).DB_PRIMARY
        const batch = await QrBatch.findByPk(result.id)
        const bundles = await QrBundle.findAll({ where: { QrBatchId: result.id }, order: [['bundleCode', 'ASC']] })
        const item = await Item.findByPk(result.ItemId)

        expect(batch).toBeTruthy()
        expect(batch.CreatedByAccountId).toBe(creator.id)
        expect(bundles.length).toBe(2)
        expect(item).toBeTruthy()
        expect(bundles.map((bundle: any) => bundle.bundleCode)).toEqual([
            `${item.itemCode}-0001`,
            `${item.itemCode}-0002`,
        ])
    })

    it.each([
        [75, 8],
        [90, 6],
        [100, 6],
        [125, 5],
        [150, 4],
        [200, 3],
    ])('should enforce %i mm at %i pieces per bundle', async (thicknessMm, maxPcs) => {
        const product = await createTestPanelProduct({ thicknessMm })
        const request = {
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [{ index: 1, qty: maxPcs }],
        }

        const result = await createQrBatchUseCase.execute(request)
        expect(result.totalPieces).toBe(maxPcs)

        await expect(createQrBatchUseCase.execute({
            ...request,
            bundles: [{ index: 2, qty: maxPcs + 1 }],
        })).rejects.toMatchObject({
            num: 400,
            message: `Bundle 2 exceeds the maximum of ${maxPcs} pieces for ${thicknessMm} mm thickness`,
        })

        const { QrBatch, QrBundle } = (global as any).DB_PRIMARY
        expect(await QrBatch.count()).toBe(1)
        expect(await QrBundle.count()).toBe(1)
    })

    it('should reject a later over-limit bundle before creating Item or QR rows', async () => {
        const product = await createTestPanelProduct({ thicknessMm: 125 })

        await expect(createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [
                { index: 1, qty: 5 },
                { index: 2, qty: 6 },
            ],
        })).rejects.toMatchObject({
            num: 400,
            message: 'Bundle 2 exceeds the maximum of 5 pieces for 125 mm thickness',
        })

        const { Item, QrBatch, QrBundle, BcIntegrationOutbox } = (global as any).DB_PRIMARY
        expect(await Item.count()).toBe(0)
        expect(await QrBatch.count()).toBe(0)
        expect(await QrBundle.count()).toBe(0)
        expect(await BcIntegrationOutbox.count()).toBe(0)
        expect(await countQrSequences()).toBe(0)
    })

    it('should exempt a valid 499 mm direct Item but cap exactly 500 mm', async () => {
        const product = await createTestPanelProduct({
            thicknessMm: 100,
            minLengthMm: 499,
            lengthStepMm: 1,
        })

        const shortBatch = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 499,
            bundles: [{ index: 1, qty: 7 }],
        })
        expect(shortBatch.totalPieces).toBe(7)

        await expect(createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 500,
            bundles: [{ index: 1, qty: 7 }],
        })).rejects.toMatchObject({
            num: 400,
            message: 'Bundle 1 exceeds the maximum of 6 pieces for 100 mm thickness',
        })

        const { Item, QrBatch, QrBundle } = (global as any).DB_PRIMARY
        expect(await Item.count()).toBe(1)
        expect(await QrBatch.count()).toBe(1)
        expect(await QrBundle.count()).toBe(1)

        const boundaryBatch = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 500,
            bundles: [{ index: 1, qty: 6 }],
        })
        expect(boundaryBatch.totalPieces).toBe(6)
    })

    it('should still reject an invalid short length before creating an Item', async () => {
        const product = await createTestPanelProduct({
            thicknessMm: 100,
            minLengthMm: 500,
            lengthStepMm: 1,
        })

        await expect(createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 499,
            bundles: [{ index: 1, qty: 7 }],
        })).rejects.toMatchObject({
            num: 400,
            message: 'Panel length is out of allowed range',
        })

        const { Item, QrBatch, QrBundle } = (global as any).DB_PRIMARY
        expect(await Item.count()).toBe(0)
        expect(await QrBatch.count()).toBe(0)
        expect(await QrBundle.count()).toBe(0)
        expect(await countQrSequences()).toBe(0)
    })

    it('should allow an unlisted thickness without a special bundle cap', async () => {
        const product = await createTestPanelProduct({ thicknessMm: 80 })
        const result = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [{ index: 1, qty: 20 }],
        })

        expect(result.totalPieces).toBe(20)
    })

    it('should use the matched Product Master thickness for BC line validation', async () => {
        const { item, line, resource } = await createMatchedBcLine(125)
        const request = {
            BcReleasedProdOrderLineId: line.id,
            actualResourceCode: resource.no,
            bundles: [{ index: 1, qty: 6 }],
        }

        const [option] = await listBcProductionOrderLinesDropdownUseCase.execute({ ItemId: item.id })
        expect(option.minPcsPerBundle).toBe(2)
        expect(option.maxPcsPerBundle).toBe(5)
        expect(option).not.toHaveProperty('productThicknessMm')

        await expect(createQrBatchUseCase.execute(request)).rejects.toMatchObject({
            num: 400,
            message: 'Bundle 1 exceeds the maximum of 5 pieces for 125 mm thickness',
        })

        const { Item, QrBatch, QrBundle, BcIntegrationOutbox } = (global as any).DB_PRIMARY
        expect(await Item.count()).toBe(1)
        expect(await QrBatch.count()).toBe(0)
        expect(await QrBundle.count()).toBe(0)
        expect(await BcIntegrationOutbox.count()).toBe(0)
        expect(await countQrSequences()).toBe(0)

        const result = await createQrBatchUseCase.execute({
            ...request,
            bundles: [{ index: 1, qty: 5 }],
        })
        expect(result.totalPieces).toBe(5)
        expect(result.ItemId).toBe(item.id)
    })

    it('should exempt a matched BC Item at 499 mm while keeping the dropdown cap', async () => {
        const { item, line, resource } = await createMatchedBcLine(90, 499)

        const [option] = await listBcProductionOrderLinesDropdownUseCase.execute({ ItemId: item.id })
        expect(option.lengthMm).toBe(499)
        expect(option.minPcsPerBundle).toBe(4)
        expect(option.maxPcsPerBundle).toBe(6)

        const result = await createQrBatchUseCase.execute({
            BcReleasedProdOrderLineId: line.id,
            actualResourceCode: resource.no,
            bundles: [{ index: 1, qty: 7 }],
        })
        expect(result.ItemId).toBe(item.id)
        expect(result.totalPieces).toBe(7)
    })

    it('should cap a matched BC Item at exactly 500 mm', async () => {
        const { item, line, resource } = await createMatchedBcLine(100, 500)
        const request = {
            BcReleasedProdOrderLineId: line.id,
            actualResourceCode: resource.no,
            bundles: [{ index: 1, qty: 7 }],
        }

        await expect(createQrBatchUseCase.execute(request)).rejects.toMatchObject({
            num: 400,
            message: 'Bundle 1 exceeds the maximum of 6 pieces for 100 mm thickness',
        })

        const { Item, QrBatch, QrBundle, BcIntegrationOutbox } = (global as any).DB_PRIMARY
        expect(await Item.count()).toBe(1)
        expect(await QrBatch.count()).toBe(0)
        expect(await QrBundle.count()).toBe(0)
        expect(await BcIntegrationOutbox.count()).toBe(0)
        expect(await countQrSequences()).toBe(0)

        const result = await createQrBatchUseCase.execute({
            ...request,
            bundles: [{ index: 1, qty: 6 }],
        })
        expect(result.ItemId).toBe(item.id)
        expect(result.totalPieces).toBe(6)
    })

    it('should not exempt a matched BC Item with missing length', async () => {
        const { item, line, resource } = await createMatchedBcLine(100, 500)
        const { Item } = (global as any).DB_PRIMARY
        await Item.update({ lengthMm: null }, { where: { id: item.id } })
        await line.update({ length: 499 })

        const [option] = await listBcProductionOrderLinesDropdownUseCase.execute({ ItemId: item.id })
        expect(option.lengthMm).toBeNull()
        expect(option.maxPcsPerBundle).toBe(6)

        await expect(createQrBatchUseCase.execute({
            BcReleasedProdOrderLineId: line.id,
            actualResourceCode: resource.no,
            bundles: [{ index: 1, qty: 7 }],
        })).rejects.toMatchObject({
            num: 400,
            message: 'Bundle 1 exceeds the maximum of 6 pieces for 100 mm thickness',
        })
    })

    it('should reject duplicate bundle indices', async () => {
        const product = await createTestPanelProduct()
        const customer = await createTestCustomer()
        const project = await createTestProject(customer.id)

        await expect(
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                ProjectId: project.id,
                bundles: [
                    { index: 1, qty: 10 },
                    { index: 1, qty: 5 },
                ],
            })
        ).rejects.toThrow()
    })

    it('should reject when project is inactive', async () => {
        const product = await createTestPanelProduct()
        const customer = await createTestCustomer()
        const project = await createTestProject(customer.id, { status: 'INACTIVE' })

        await expect(
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                ProjectId: project.id,
                bundles: [{ index: 1, qty: 10 }],
            })
        ).rejects.toThrow()
    })

    it('should reject accessory when length is provided', async () => {
        const product = await createTestAccessoryProduct()
        const customer = await createTestCustomer()
        const project = await createTestProject(customer.id)

        await expect(
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 1000,
                ProjectId: project.id,
                bundles: [{ index: 1, qty: 10 }],
            })
        ).rejects.toThrow()
    })

    it('should allow create without ProjectId', async () => {
        const product = await createTestPanelProduct()

        const result = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [{ index: 1, qty: 6 }],
        })

        expect(result.id).toBeDefined()
        expect(result.ItemId).toBeDefined()

        const { QrBatch } = (global as any).DB_PRIMARY
        const batch = await QrBatch.findByPk(result.id)
        expect(batch.ProjectId).toBeNull()
    })

    it('should continue bundle numbering across batches for the same item', async () => {
        const product = await createTestPanelProduct()

        const firstBatch = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [
                { index: 10, qty: 2 },
                { index: 20, qty: 3 },
            ],
        })

        const secondBatch = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [
                { index: 99, qty: 1 },
                { index: 100, qty: 1 },
            ],
        })

        const { QrBundle, Item } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(firstBatch.ItemId)
        const firstBundles = await QrBundle.findAll({ where: { QrBatchId: firstBatch.id }, order: [['bundleCode', 'ASC']] })
        const secondBundles = await QrBundle.findAll({ where: { QrBatchId: secondBatch.id }, order: [['bundleCode', 'ASC']] })

        expect(secondBatch.ItemId).toBe(firstBatch.ItemId)
        expect(firstBundles.map((bundle: any) => bundle.bundleCode)).toEqual([
            `${item.itemCode}-0001`,
            `${item.itemCode}-0002`,
        ])
        expect(secondBundles.map((bundle: any) => bundle.bundleCode)).toEqual([
            `${item.itemCode}-0003`,
            `${item.itemCode}-0004`,
        ])
    })

    it('should reset bundle numbering for different items', async () => {
        const firstProduct = await createTestPanelProduct()
        const secondProduct = await createTestPanelProduct({ panelType: 'X3' })

        const firstBatch = await createQrBatchUseCase.execute({
            ProductMasterId: firstProduct.id,
            lengthMm: 3000,
            bundles: [{ index: 1, qty: 1 }],
        })
        const secondBatch = await createQrBatchUseCase.execute({
            ProductMasterId: secondProduct.id,
            lengthMm: 3000,
            bundles: [{ index: 1, qty: 1 }],
        })

        const { QrBundle, Item } = (global as any).DB_PRIMARY
        const firstItem = await Item.findByPk(firstBatch.ItemId)
        const secondItem = await Item.findByPk(secondBatch.ItemId)
        const firstBundle = await QrBundle.findOne({ where: { QrBatchId: firstBatch.id } })
        const secondBundle = await QrBundle.findOne({ where: { QrBatchId: secondBatch.id } })

        expect(firstBundle.bundleCode).toBe(`${firstItem.itemCode}-0001`)
        expect(secondBundle.bundleCode).toBe(`${secondItem.itemCode}-0001`)
    })

    it('should fail the whole request when bundle code capacity is insufficient', async () => {
        const product = await createTestPanelProduct()
        const firstBatch = await createQrBatchUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
            bundles: [
                { index: 1, qty: 1 },
                { index: 2, qty: 1 },
            ],
        })

        const { sequelize, QrBatch, QrBundle, Item } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(firstBatch.ItemId)
        await sequelize.query(
            `INSERT INTO tb_sequence (name, period, currentValue)
             VALUES (:name, :period, :value)
             ON DUPLICATE KEY UPDATE currentValue = :value`,
            {
                replacements: {
                    name: buildBundleSequenceName(item.id),
                    period: '0',
                    value: 9997,
                },
                raw: true,
            }
        )

        await expect(
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                bundles: [
                    { index: 11, qty: 1 },
                    { index: 12, qty: 1 },
                    { index: 13, qty: 1 },
                ],
            })
        ).rejects.toThrow(
            `Bundle ID limit has been reached for item ${item.itemCode}. Unable to generate new bundle IDs. Remaining slots: 2, requested: 3, maximum: 9999.`
        )

        const batches = await QrBatch.count()
        const bundles = await QrBundle.count()
        const [rows]: any = await sequelize.query(
            'SELECT currentValue FROM tb_sequence WHERE name = :name AND period = :period',
            {
                replacements: { name: buildBundleSequenceName(item.id), period: '0' },
                raw: true,
            }
        )

        expect(batches).toBe(1)
        expect(bundles).toBe(2)
        expect(Number(rows[0].currentValue)).toBe(9997)
    })

    it('should generate unique sequential bundle codes for concurrent batch creation on the same item', async () => {
        const product = await createTestPanelProduct()

        const [firstBatch, secondBatch] = await Promise.all([
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                bundles: [
                    { index: 1, qty: 1 },
                    { index: 2, qty: 1 },
                ],
            }),
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                bundles: [
                    { index: 3, qty: 1 },
                    { index: 4, qty: 1 },
                ],
            }),
        ])

        const { QrBundle, Item } = (global as any).DB_PRIMARY
        const item = await Item.findByPk(firstBatch.ItemId)
        const allBundles = await QrBundle.findAll({
            include: [{ association: 'QrBatch', required: true, where: { ItemId: firstBatch.ItemId } }],
            order: [['bundleCode', 'ASC']],
        })

        expect(secondBatch.ItemId).toBe(firstBatch.ItemId)
        expect(allBundles.map((bundle: any) => bundle.bundleCode)).toEqual([
            `${item.itemCode}-0001`,
            `${item.itemCode}-0002`,
            `${item.itemCode}-0003`,
            `${item.itemCode}-0004`,
        ])
    })

    it('should reject when bundles are empty', async () => {
        const product = await createTestPanelProduct()

        await expect(
            createQrBatchUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
                bundles: [],
            })
        ).rejects.toThrow()
    })
})

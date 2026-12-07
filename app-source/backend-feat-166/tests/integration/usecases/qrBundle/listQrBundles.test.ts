/**
 * ListQrBundles Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { listQrBundlesUseCase } from '../../../../src/usecases/qrBundle'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestQrBatch,
    createTestInternalAccount,
    createTestUpload,
} from '../../../fixtures'

describe('ListQrBundles', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_product_master',
            'tb_upload',
            'tb_project',
            'tb_customer',
            'tb_sequence'
        )
    })

    it('should list bundles by QrBatchId with pagination', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const result = await listQrBundlesUseCase.execute({
            QrBatchId: batch.id,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)
    })

    it('should filter by bundleCode', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const one = await QrBundle.findOne({ where: { QrBatchId: batch.id } })

        const result = await listQrBundlesUseCase.execute({
            bundleCode: one.bundleCode,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].bundleCode).toBe(one.bundleCode)
    })

    it('should include File with url when FileId exists', async () => {
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }],
        })

        const account = await createTestInternalAccount()
        const upload = await createTestUpload(account.id)

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundle = await QrBundle.findOne({ where: { QrBatchId: batch.id } })
        await bundle.update({ FileId: upload.id })

        const result = await listQrBundlesUseCase.execute({
            QrBatchId: batch.id,
            page: 1,
            pageSize: 10,
        })

        expect(result.records[0].File).toBeTruthy()
        expect(result.records[0].File.url).toBeDefined()
    })

    it('should sort bundles by bundleCode ascending', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 2, qty: 5 },
                { index: 1, qty: 10 },
            ],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({
            where: { QrBatchId: batch.id },
            order: [['bundleCode', 'ASC']],
        })

        const result = await listQrBundlesUseCase.execute({
            QrBatchId: batch.id,
        })

        expect(result.records.map((record) => record.bundleCode)).toEqual(
            bundles.map((bundle) => bundle.bundleCode)
        )
    })

    it('should keep pagination stable when bundles share the same createdAt', async () => {
        const batch = await createTestQrBatch({
            bundles: [
                { index: 3, qty: 2 },
                { index: 1, qty: 10 },
                { index: 2, qty: 5 },
            ],
        })

        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({
            where: { QrBatchId: batch.id },
            order: [['bundleCode', 'ASC']],
        })

        const sameCreatedAt = new Date('2026-01-01T00:00:00.000Z')
        await Promise.all(bundles.map((bundle: any) => bundle.update({ createdAt: sameCreatedAt })))

        const firstPage = await listQrBundlesUseCase.execute({
            QrBatchId: batch.id,
            page: 1,
            pageSize: 2,
        })
        const secondPage = await listQrBundlesUseCase.execute({
            QrBatchId: batch.id,
            page: 2,
            pageSize: 2,
        })

        const pagedBundleCodes = [
            ...firstPage.records.map((record) => record.bundleCode),
            ...secondPage.records.map((record) => record.bundleCode),
        ]

        expect(pagedBundleCodes).toEqual(bundles.map((bundle) => bundle.bundleCode))
        expect(new Set(pagedBundleCodes).size).toBe(3)
    })
})

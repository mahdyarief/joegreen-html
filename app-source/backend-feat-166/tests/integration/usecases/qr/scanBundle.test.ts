/**
 * Scan QR Bundle Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { scanQrBundleUseCase } from '../../../../src/usecases/qr'
import { createTestQrBatch } from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('ScanQrBundleUseCase', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_qr_bundle', 'tb_qr_batch', 'tb_item', 'tb_product_master', 'tb_project', 'tb_customer')
    })

    it('should return complete bundle details when code exists', async () => {
        // Arrange
        const batch = await createTestQrBatch({
            bundles: [{ index: 1, qty: 10 }]
        })
        const { QrBundle } = (global as any).DB_PRIMARY
        const bundles = await QrBundle.findAll({ where: { QrBatchId: batch.id } })
        const bundle = bundles[0]

        // Act
        const result = await scanQrBundleUseCase.execute({ code: bundle.bundleCode })

        // Assert
        expect(result.id).toBe(bundle.id)
        expect(result.bundleCode).toBe(bundle.bundleCode)
        expect(result.piecesCount).toBe(10)
        expect(result.status).toBe('QR_GENERATED')

        // Verify Batch
        expect(result.Batch.id).toBe(batch.id)
        expect(result.Batch.batchCode).toBe(batch.batchCode)
        expect(result.Batch.ProjectId).toBeDefined()

        // Verify Item
        expect(result.Item.id).toBeDefined()
        expect(result.Item.lengthMm).toBe(3000)

        // Verify ProductMaster
        expect(result.ProductMaster.id).toBeDefined()
        expect(result.ProductMaster.category).toBe('PANEL')
        expect(result.ProductMaster.lengthStepMm).toBe(100)
        expect(result.ProductMaster.minLengthMm).toBe(1000)
        expect(result.ProductMaster.maxLengthMm).toBe(6000)
    })

    it('should throw "QrBundle not found" when code does not exist', async () => {
        // Act & Assert
        await expect(
            scanQrBundleUseCase.execute({ code: 'INVALID-CODE' })
        ).rejects.toThrow('QrBundle not found')
    })

    it('should throw validation error when code is empty', async () => {
        // Act & Assert
        await expect(
            scanQrBundleUseCase.execute({ code: '' })
        ).rejects.toThrow()
    })
})

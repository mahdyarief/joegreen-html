/**
 * GeneratePresignedUrlBatchUseCase Integration Tests
 * Critical-path tests for batch presigned URL generation.
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount } from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import { generatePresignedUrlBatchUseCase } from '../../../../src/usecases/upload/GeneratePresignedUrlBatchUseCase'

interface BatchFileInput {
    clientKey: string
    context: string
    entityId?: string
    contentType: string
    originalName: string
    fileSize: number
}

const createBatchFile = (overrides: Partial<BatchFileInput> = {}): BatchFileInput => ({
    clientKey: 'file-1',
    context: 'truck:image',
    contentType: 'image/jpeg',
    originalName: 'truck-front.jpg',
    fileSize: 128 * 1024,
    ...overrides,
})

const executeBatch = (accountId: string, files: BatchFileInput[]) => {
    return generatePresignedUrlBatchUseCase.execute({
        accountId,
        data: { files },
    })
}

describe('GeneratePresignedUrlBatchUseCase', () => {
    let testAccount: { id: string }

    beforeAll(async () => {
        // Heavy shared setup once per file
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    beforeEach(async () => {
        // Isolate per test without recreating account
        await cleanTables('tb_upload')
        mockStorageProvider.reset()
    })

    describe('Happy Path', () => {
        it('should generate batch URLs with mixed contexts and preserve clientKey order', async () => {
            const files = [
                createBatchFile({
                    clientKey: 'do-1',
                    context: 'order:delivery-order',
                    entityId: '31',
                    contentType: 'application/pdf',
                    originalName: 'delivery-order.pdf',
                    fileSize: 512 * 1024,
                }),
                createBatchFile({
                    clientKey: 'pod-1',
                    context: 'order:proof-of-delivery',
                    entityId: '31',
                    contentType: 'image/png',
                    originalName: 'pod.png',
                    fileSize: 256 * 1024,
                }),
                createBatchFile({
                    clientKey: 'truck-1',
                    context: 'truck:image',
                    contentType: 'image/jpeg',
                    originalName: 'truck.jpg',
                    fileSize: 128 * 1024,
                }),
            ]

            const result = await executeBatch(testAccount.id, files)

            expect(result.files).toHaveLength(3)
            expect(result.files.map((file) => file.clientKey)).toEqual(['do-1', 'pod-1', 'truck-1'])
            expect(result.files.every((file) => !!file.id)).toBe(true)
            expect(result.files.every((file) => file.presignedUrl.includes('mock-storage'))).toBe(true)
            expect(result.files.every((file) => file.expiresAt instanceof Date)).toBe(true)

            const { Upload } = DB_PRIMARY
            const count = await Upload.count()
            expect(count).toBe(3)

            const uploads = await Upload.findAll({ order: [['createdAt', 'ASC']] })
            expect(uploads.every((upload: any) => upload.status === 'PENDING')).toBe(true)
            expect(uploads.every((upload: any) => upload.AccountId === testAccount.id)).toBe(true)
            expect(uploads.every((upload: any) => String(upload.objectKey).startsWith('temp/'))).toBe(true)

            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(3)
        })
    })

    describe('Validation / Guardrails', () => {
        it('should reject batch when one file content type is invalid and create no records', async () => {
            const files = [
                createBatchFile({
                    clientKey: 'valid-1',
                    context: 'truck:image',
                    contentType: 'image/jpeg',
                }),
                createBatchFile({
                    clientKey: 'invalid-1',
                    context: 'order:delivery-order',
                    contentType: 'image/jpeg', // order:delivery-order only allows PDF
                }),
            ]

            await expect(executeBatch(testAccount.id, files)).rejects.toThrow()

            const { Upload } = DB_PRIMARY
            expect(await Upload.count()).toBe(0)
            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(0)
        })

        it('should reject batch when file count exceeds maximum limit', async () => {
            const files = Array.from({ length: 21 }, (_, index) =>
                createBatchFile({
                    clientKey: `file-${index + 1}`,
                })
            )

            await expect(executeBatch(testAccount.id, files)).rejects.toThrow()

            const { Upload } = DB_PRIMARY
            expect(await Upload.count()).toBe(0)
            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(0)
        })

        it('should reject when entityId is missing for context that requires entityId', async () => {
            const files = [
                createBatchFile({
                    clientKey: 'do-missing-entity',
                    context: 'order:delivery-order',
                    contentType: 'application/pdf',
                    originalName: 'delivery-order.pdf',
                    fileSize: 256 * 1024,
                    entityId: undefined,
                }),
            ]

            await expect(executeBatch(testAccount.id, files)).rejects.toThrow()

            const { Upload } = DB_PRIMARY
            expect(await Upload.count()).toBe(0)
            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(0)
        })
    })
})


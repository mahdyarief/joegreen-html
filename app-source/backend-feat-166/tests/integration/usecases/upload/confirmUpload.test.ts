/**
 * ConfirmUploadUseCase Integration Tests
 * Tests upload confirmation with mocked storage provider
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestPendingUpload, createTestUpload } from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'

import { confirmUploadUseCase } from '../../../../src/usecases/upload/ConfirmUploadUseCase'

describe('ConfirmUploadUseCase', () => {
    let testAccount: { id: string }

    beforeEach(async () => {
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    // ============================================
    // HAPPY PATH
    // ============================================
    describe('Happy Path', () => {
        it('should confirm upload and move file to permanent', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/test/123/file.pdf',
            })

            // Simulate file exists in temp
            mockStorageProvider.addFile('temp/test/123/file.pdf')

            await confirmUploadUseCase.execute({
                accountId: testAccount.id,
                data: { uploadId: upload.id },
            })

            // Verify DB updated
            const { Upload } = DB_PRIMARY
            const updated = await Upload.findByPk(upload.id)
            expect(updated!.status).toBe('CONFIRMED')
            expect(updated!.objectKey).toBe('permanent/test/123/file.pdf')

            // Verify file moved
            expect(mockStorageProvider.calls.moveFile).toHaveLength(1)
            expect(mockStorageProvider.calls.moveFile[0]).toEqual({
                fromKey: 'temp/test/123/file.pdf',
                toKey: 'permanent/test/123/file.pdf',
            })
        })

        it('should make file public if isPublic=true', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/test/123/public.pdf',
                isPublic: true,
            })

            mockStorageProvider.addFile('temp/test/123/public.pdf')

            await confirmUploadUseCase.execute({
                accountId: testAccount.id,
                data: { uploadId: upload.id },
            })

            // Verify makePublic was called
            expect(mockStorageProvider.calls.makePublic).toHaveLength(1)
            expect(mockStorageProvider.calls.makePublic[0]).toBe('permanent/test/123/public.pdf')
        })

        it('should be idempotent - skip move if already in permanent', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/test/123/file.pdf',
            })

            // File already in permanent (previous confirm partially succeeded)
            mockStorageProvider.addFile('permanent/test/123/file.pdf')

            await confirmUploadUseCase.execute({
                accountId: testAccount.id,
                data: { uploadId: upload.id },
            })

            // moveFile should NOT be called
            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)

            // But DB still updated
            const { Upload } = DB_PRIMARY
            const updated = await Upload.findByPk(upload.id)
            expect(updated!.status).toBe('CONFIRMED')
        })
    })

    // ============================================
    // VALIDATION ERRORS
    // ============================================
    describe('Validation Errors', () => {
        it('should throw error when upload not found', async () => {
            await expect(
                confirmUploadUseCase.execute({
                    accountId: testAccount.id,
                    data: { uploadId: '01947b99-0000-7000-8000-000000000000' },
                })
            ).rejects.toThrow()
        })

        it('should throw error when upload is not PENDING', async () => {
            const upload = await createTestUpload(testAccount.id, { status: 'CONFIRMED' })

            await expect(
                confirmUploadUseCase.execute({
                    accountId: testAccount.id,
                    data: { uploadId: upload.id },
                })
            ).rejects.toThrow()
        })

        it('should throw error when file not uploaded to storage', async () => {
            const upload = await createTestPendingUpload(testAccount.id)
            // File NOT added to mock (simulates user never uploaded)

            await expect(
                confirmUploadUseCase.execute({
                    accountId: testAccount.id,
                    data: { uploadId: upload.id },
                })
            ).rejects.toThrow()
        })

        it('should throw error when accountId does not match owner', async () => {
            const otherAccount = await createTestInternalAccount()
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/test/123/file.pdf',
            })

            mockStorageProvider.addFile('temp/test/123/file.pdf')

            await expect(
                confirmUploadUseCase.execute({
                    accountId: otherAccount.id, // Different account
                    data: { uploadId: upload.id },
                })
            ).rejects.toThrow()
        })
    })
})

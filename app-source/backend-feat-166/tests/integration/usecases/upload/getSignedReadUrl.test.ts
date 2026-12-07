/**
 * GetSignedReadUrlUseCase Integration Tests
 * Tests signed read URL generation with mocked storage provider
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestUpload, createTestPendingUpload } from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import { getSignedReadUrlUseCase } from '../../../../src/usecases/upload/GetSignedReadUrlUseCase'

describe('GetSignedReadUrlUseCase', () => {
    let testAccount: { id: string }

    beforeEach(async () => {
        // Clean DB
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')

        // Create test account
        testAccount = await createTestInternalAccount()
    })

    // ============================================
    // HAPPY PATH
    // ============================================
    describe('Happy Path', () => {
        it('should generate signed read URL for CONFIRMED upload', async () => {
            // Create confirmed upload
            const upload = await createTestUpload(testAccount.id)

            const result = await getSignedReadUrlUseCase.execute({
                data: { uploadId: upload.id },
            })

            // Result assertions
            expect(result.signedUrl).toContain('mock-storage')
            expect(result.expiresAt).toBeInstanceOf(Date)
            expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now())

            // Storage provider was called with correct objectKey
            expect(mockStorageProvider.calls.generateSignedReadUrl).toHaveLength(1)
            expect(mockStorageProvider.calls.generateSignedReadUrl[0].objectKey).toBe(upload.objectKey)
        })

        it('should include objectKey in storage provider call', async () => {
            const customKey = 'permanent/custom/path/file.pdf'
            const upload = await createTestUpload(testAccount.id, { objectKey: customKey })

            await getSignedReadUrlUseCase.execute({
                data: { uploadId: upload.id },
            })

            const call = mockStorageProvider.calls.generateSignedReadUrl[0]
            expect(call.objectKey).toBe(customKey)
        })
    })

    // ============================================
    // NOT FOUND / STATUS ERRORS
    // ============================================
    describe('Not Found / Status Errors', () => {
        it('should throw error when upload not found', async () => {
            const nonExistentId = '01947b99-0000-7000-8000-000000000000'

            await expect(
                getSignedReadUrlUseCase.execute({
                    data: { uploadId: nonExistentId },
                })
            ).rejects.toThrow()

            // Storage should NOT be called
            expect(mockStorageProvider.calls.generateSignedReadUrl).toHaveLength(0)
        })

        it('should throw error when upload is PENDING (not confirmed)', async () => {
            // Create pending upload (not confirmed)
            const upload = await createTestPendingUpload(testAccount.id)

            await expect(
                getSignedReadUrlUseCase.execute({
                    data: { uploadId: upload.id },
                })
            ).rejects.toThrow()

            // Storage should NOT be called
            expect(mockStorageProvider.calls.generateSignedReadUrl).toHaveLength(0)
        })

        it('should throw error when upload is DELETED', async () => {
            // Create deleted upload
            const upload = await createTestUpload(testAccount.id, { status: 'DELETED' })

            await expect(
                getSignedReadUrlUseCase.execute({
                    data: { uploadId: upload.id },
                })
            ).rejects.toThrow()

            // Storage should NOT be called
            expect(mockStorageProvider.calls.generateSignedReadUrl).toHaveLength(0)
        })
    })

    // ============================================
    // VALIDATION ERRORS
    // ============================================
    describe('Validation Errors', () => {
        it('should throw error for invalid UUID format', async () => {
            await expect(
                getSignedReadUrlUseCase.execute({
                    data: { uploadId: 'invalid-uuid' },
                })
            ).rejects.toThrow()
        })

        it('should throw error for missing uploadId', async () => {
            await expect(
                getSignedReadUrlUseCase.execute({
                    data: {},
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // EXPIRY TIME
    // ============================================
    describe('Expiry Time', () => {
        it('should set expiresAt in the future', async () => {
            const upload = await createTestUpload(testAccount.id)
            const beforeCall = Date.now()

            const result = await getSignedReadUrlUseCase.execute({
                data: { uploadId: upload.id },
            })

            const afterCall = Date.now()

            // expiresAt should be in the future (at least 10 minutes from now)
            expect(result.expiresAt.getTime()).toBeGreaterThan(beforeCall + 10 * 60 * 1000)
            // But not more than 60 minutes (reasonable upper bound)
            expect(result.expiresAt.getTime()).toBeLessThan(afterCall + 60 * 60 * 1000)
        })
    })
})

/**
 * GeneratePresignedUrlUseCase Integration Tests
 * Tests presigned URL generation with mocked storage provider
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount } from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import { generatePresignedUrlUseCase } from '../../../../src/usecases/upload/GeneratePresignedUrlUseCase'

describe('GeneratePresignedUrlUseCase', () => {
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
        it('should generate presigned URL for valid PDF upload', async () => {
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:delivery-order',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'application/pdf',
                    originalName: 'delivery-order.pdf',
                    fileSize: 1024 * 1024, // 1MB
                },
            })

            // Result assertions
            expect(result.id).toBeDefined()
            expect(result.presignedUrl).toContain('mock-storage')
            expect(result.expiresAt).toBeInstanceOf(Date)
            expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now())

            // Storage provider was called
            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(1)
            expect(mockStorageProvider.calls.generateUploadUrl[0].contentType).toBe('application/pdf')
        })

        it('should generate presigned URL for image upload (POD)', async () => {
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:proof-of-delivery',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'image/jpeg',
                    originalName: 'photo.jpg',
                    fileSize: 2 * 1024 * 1024, // 2MB
                },
            })

            expect(result.id).toBeDefined()
            expect(result.presignedUrl).toBeDefined()

            // Verify objectKey uses temp prefix
            const call = mockStorageProvider.calls.generateUploadUrl[0]
            expect(call.objectKey).toMatch(/^temp\//)
        })

        it('should create upload record in database with PENDING status', async () => {
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:delivery-order',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'application/pdf',
                    originalName: 'test.pdf',
                    fileSize: 1024,
                },
            })

            // Verify DB record
            const { Upload } = DB_PRIMARY
            const upload = await Upload.findByPk(result.id)

            expect(upload).not.toBeNull()
            expect(upload!.status).toBe('PENDING')
            expect(upload!.AccountId).toBe(testAccount.id)
            expect(upload!.objectKey).toMatch(/^temp\//)
            expect(upload!.contentType).toBe('application/pdf')
        })

        it('should sanitize filename with special characters', async () => {
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:delivery-order',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'application/pdf',
                    originalName: 'file with spaces & symbols!@#.pdf',
                    fileSize: 1024,
                },
            })

            const { Upload } = DB_PRIMARY
            const upload = await Upload.findByPk(result.id)

            // Sanitized: no special chars except .-_
            expect(upload!.originalName).not.toContain(' ')
            expect(upload!.originalName).not.toContain('&')
            expect(upload!.originalName).not.toContain('!')
        })
    })

    // ============================================
    // VALIDATION ERRORS
    // ============================================
    describe('Validation Errors', () => {
        it('should throw error for invalid context', async () => {
            await expect(
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'invalid:context',
                        entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                        contentType: 'application/pdf',
                        originalName: 'test.pdf',
                        fileSize: 1024,
                    },
                })
            ).rejects.toThrow()

            // Storage should NOT be called
            expect(mockStorageProvider.calls.generateUploadUrl).toHaveLength(0)
        })

        it('should throw error when content type not allowed for context', async () => {
            await expect(
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order', // Only allows PDF
                        entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                        contentType: 'video/mp4', // Not allowed
                        originalName: 'video.mp4',
                        fileSize: 1024,
                    },
                })
            ).rejects.toThrow('file type is not allowed')
        })

        it('should throw error when file size exceeds limit', async () => {
            await expect(
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order', // 10MB limit
                        entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                        contentType: 'application/pdf',
                        originalName: 'huge-file.pdf',
                        fileSize: 50 * 1024 * 1024, // 50MB - exceeds limit
                    },
                })
            ).rejects.toThrow('size exceeds')
        })

        it('should throw error when entityId missing but required by context', async () => {
            await expect(
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order', // Pattern has {entityId}
                        // entityId: missing!
                        contentType: 'application/pdf',
                        originalName: 'test.pdf',
                        fileSize: 1024,
                    },
                })
            ).rejects.toThrow()
        })

        it('should throw error for missing required fields', async () => {
            await expect(
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order',
                        // Missing: contentType, originalName, fileSize
                    },
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // EDGE CASES
    // ============================================
    describe('Edge Cases', () => {
        it('should handle minimum valid file size', async () => {
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:delivery-order',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'application/pdf',
                    originalName: 'tiny.pdf',
                    fileSize: 1, // 1 byte
                },
            })

            expect(result.id).toBeDefined()
        })

        it('should handle file size exactly at limit', async () => {
            // order:delivery-order has 10MB limit
            const result = await generatePresignedUrlUseCase.execute({
                accountId: testAccount.id,
                data: {
                    context: 'order:delivery-order',
                    entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                    contentType: 'application/pdf',
                    originalName: 'max-size.pdf',
                    fileSize: 10 * 1024 * 1024, // Exactly 10MB
                },
            })

            expect(result.id).toBeDefined()
        })

        it('should generate unique IDs for concurrent uploads', async () => {
            const uploads = await Promise.all([
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order',
                        entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                        contentType: 'application/pdf',
                        originalName: 'file1.pdf',
                        fileSize: 1024,
                    },
                }),
                generatePresignedUrlUseCase.execute({
                    accountId: testAccount.id,
                    data: {
                        context: 'order:delivery-order',
                        entityId: '01947b99-1234-7890-a1b2-c3d4e5f67890',
                        contentType: 'application/pdf',
                        originalName: 'file2.pdf',
                        fileSize: 1024,
                    },
                }),
            ])

            // All IDs should be unique
            const ids = uploads.map(u => u.id)
            expect(new Set(ids).size).toBe(ids.length)
        })
    })
})

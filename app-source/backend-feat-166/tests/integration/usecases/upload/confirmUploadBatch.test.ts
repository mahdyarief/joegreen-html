/**
 * ConfirmUploadBatchUseCase Integration Tests
 * Critical-path tests for batch upload confirmation.
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestPendingUpload } from '../../../fixtures'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'
import { confirmUploadBatchUseCase } from '../../../../src/usecases/upload/ConfirmUploadBatchUseCase'

const toPermanentKey = (tempKey: string) => tempKey.replace('temp/', 'permanent/')

describe('ConfirmUploadBatchUseCase', () => {
    let testAccount: { id: string }

    beforeAll(async () => {
        // Shared setup once per file
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    beforeEach(async () => {
        // Keep tests isolated
        await cleanTables('tb_upload')
        mockStorageProvider.reset()
    })

    describe('Happy Path', () => {
        it('should confirm many uploads in one transaction and move files to permanent', async () => {
            const upload1 = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/trucks/image/file-1.jpg',
                contentType: 'image/jpeg',
                isPublic: false,
            })
            const upload2 = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/trucks/image/file-2.jpg',
                contentType: 'image/jpeg',
                isPublic: true,
            })

            await upload1.update({ context: 'truck:image' })
            await upload2.update({ context: 'truck:image' })

            mockStorageProvider.addFile(upload1.objectKey)
            mockStorageProvider.addFile(upload2.objectKey)

            const result = await confirmUploadBatchUseCase.withTransaction(
                {
                    accountId: testAccount.id,
                    expectedContext: 'truck:image',
                    data: { uploadIds: [upload1.id, upload2.id] },
                },
                async (prepared) => {
                    expect(prepared).toHaveLength(2)
                    return { ok: true }
                }
            )
            expect(result.ok).toBe(true)

            const { Upload } = DB_PRIMARY
            const [updated1, updated2] = await Promise.all([
                Upload.findByPk(upload1.id),
                Upload.findByPk(upload2.id),
            ])

            expect(updated1!.status).toBe('CONFIRMED')
            expect(updated1!.objectKey).toBe(toPermanentKey(upload1.objectKey))
            expect(updated2!.status).toBe('CONFIRMED')
            expect(updated2!.objectKey).toBe(toPermanentKey(upload2.objectKey))

            expect(mockStorageProvider.calls.moveFile).toHaveLength(2)
            expect(mockStorageProvider.calls.makePublic).toEqual([toPermanentKey(upload2.objectKey)])
        })

        it('should confirm uploads with different expected contexts in one batch', async () => {
            const pdfUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/pdf/guide.pdf',
                contentType: 'application/pdf',
                isPublic: true,
            })
            const videoUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/video/guide.mp4',
                contentType: 'video/mp4',
                isPublic: true,
            })

            await Promise.all([
                pdfUpload.update({ context: 'user-guide:pdf' }),
                videoUpload.update({ context: 'user-guide:video' }),
            ])
            mockStorageProvider.addFile(pdfUpload.objectKey)
            mockStorageProvider.addFile(videoUpload.objectKey)

            await confirmUploadBatchUseCase.withTransaction(
                {
                    accountId: testAccount.id,
                    expectedContextByUploadId: {
                        [pdfUpload.id]: 'user-guide:pdf',
                        [videoUpload.id]: 'user-guide:video',
                    },
                    data: { uploadIds: [pdfUpload.id, videoUpload.id] },
                },
                async (prepared) => {
                    expect(prepared.map(({ upload }) => upload.id)).toEqual([
                        pdfUpload.id,
                        videoUpload.id,
                    ])
                }
            )

            const { Upload } = DB_PRIMARY
            const [confirmedPdf, confirmedVideo] = await Promise.all([
                Upload.findByPk(pdfUpload.id),
                Upload.findByPk(videoUpload.id),
            ])
            expect(confirmedPdf!.status).toBe('CONFIRMED')
            expect(confirmedVideo!.status).toBe('CONFIRMED')
        })

        it('should use expectedContext as fallback for an upload without a mapped context', async () => {
            const pdfUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/pdf/fallback.pdf',
                contentType: 'application/pdf',
            })
            const videoUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/video/mapped.mp4',
                contentType: 'video/mp4',
            })

            await Promise.all([
                pdfUpload.update({ context: 'user-guide:pdf' }),
                videoUpload.update({ context: 'user-guide:video' }),
            ])
            mockStorageProvider.addFile(pdfUpload.objectKey)
            mockStorageProvider.addFile(videoUpload.objectKey)

            await confirmUploadBatchUseCase.withTransaction(
                {
                    accountId: testAccount.id,
                    expectedContext: 'user-guide:pdf',
                    expectedContextByUploadId: {
                        [videoUpload.id]: 'user-guide:video',
                    },
                    data: { uploadIds: [pdfUpload.id, videoUpload.id] },
                },
                async () => undefined
            )

            const { Upload } = DB_PRIMARY
            const confirmed = await Upload.count({
                where: {
                    id: [pdfUpload.id, videoUpload.id],
                    status: 'CONFIRMED',
                },
            })
            expect(confirmed).toBe(2)
        })
    })

    describe('Validation / Guardrails', () => {
        it('should reject duplicate uploadIds in payload', async () => {
            const upload = await createTestPendingUpload(testAccount.id)
            mockStorageProvider.addFile(upload.objectKey)

            await expect(
                confirmUploadBatchUseCase.withTransaction(
                    {
                        accountId: testAccount.id,
                        data: { uploadIds: [upload.id, upload.id] },
                    },
                    async () => ({ ok: true })
                )
            ).rejects.toThrow()
        })

        it('should reject when one upload is not found and keep existing upload pending', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/test/notfound/file.jpg',
                contentType: 'image/jpeg',
            })
            mockStorageProvider.addFile(upload.objectKey)

            await expect(
                confirmUploadBatchUseCase.withTransaction(
                    {
                        accountId: testAccount.id,
                        data: {
                            uploadIds: [upload.id, '01947b99-0000-7000-8000-000000000000'],
                        },
                    },
                    async () => ({ ok: true })
                )
            ).rejects.toThrow()

            const { Upload } = DB_PRIMARY
            const unchanged = await Upload.findByPk(upload.id)
            expect(unchanged!.status).toBe('PENDING')
        })

        it('should reject when expectedContext does not match upload context', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/trucks/image/file-context.jpg',
                contentType: 'image/jpeg',
            })
            await upload.update({ context: 'truck:image' })
            mockStorageProvider.addFile(upload.objectKey)

            await expect(
                confirmUploadBatchUseCase.withTransaction(
                    {
                        accountId: testAccount.id,
                        expectedContext: 'order:proof-of-delivery',
                        data: { uploadIds: [upload.id] },
                    },
                    async () => ({ ok: true })
                )
            ).rejects.toThrow()
        })

        it('should reject a missing upload context when expectedContext is required', async () => {
            const upload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/pdf/missing-context.pdf',
                contentType: 'application/pdf',
            })
            mockStorageProvider.addFile(upload.objectKey)

            await expect(
                confirmUploadBatchUseCase.withTransaction(
                    {
                        accountId: testAccount.id,
                        expectedContext: 'user-guide:pdf',
                        data: { uploadIds: [upload.id] },
                    },
                    async () => ({ ok: true })
                )
            ).rejects.toMatchObject({ num: 400 })

            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)
            expect((await upload.reload()).status).toBe('PENDING')
        })

        it('should reject the whole batch before storage mutation when one mapped context is invalid', async () => {
            const pdfUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/pdf/valid.pdf',
                contentType: 'application/pdf',
            })
            const videoUpload = await createTestPendingUpload(testAccount.id, {
                objectKey: 'temp/user-guides/video/invalid.mp4',
                contentType: 'video/mp4',
            })

            await Promise.all([
                pdfUpload.update({ context: 'user-guide:pdf' }),
                videoUpload.update({ context: 'user-guide:video' }),
            ])
            mockStorageProvider.addFile(pdfUpload.objectKey)
            mockStorageProvider.addFile(videoUpload.objectKey)

            await expect(
                confirmUploadBatchUseCase.withTransaction(
                    {
                        accountId: testAccount.id,
                        expectedContextByUploadId: {
                            [pdfUpload.id]: 'user-guide:pdf',
                            [videoUpload.id]: 'user-guide:pdf',
                        },
                        data: { uploadIds: [pdfUpload.id, videoUpload.id] },
                    },
                    async () => ({ ok: true })
                )
            ).rejects.toThrow()

            expect(mockStorageProvider.calls.moveFile).toHaveLength(0)

            const { Upload } = DB_PRIMARY
            const [unchangedPdf, unchangedVideo] = await Promise.all([
                Upload.findByPk(pdfUpload.id),
                Upload.findByPk(videoUpload.id),
            ])
            expect(unchangedPdf!.status).toBe('PENDING')
            expect(unchangedVideo!.status).toBe('PENDING')
        })
    })
})

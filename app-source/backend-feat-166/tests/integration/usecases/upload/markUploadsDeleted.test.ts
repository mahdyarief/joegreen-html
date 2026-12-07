/**
 * MarkUploadsDeletedUseCase Integration Tests
 * Critical-path tests for batch soft delete uploads.
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestUpload } from '../../../fixtures'
import { markUploadsDeletedUseCase } from '../../../../src/usecases/upload/MarkUploadsDeletedUseCase'

describe('MarkUploadsDeletedUseCase', () => {
    let testAccount: { id: string }

    beforeAll(async () => {
        // Shared setup once per file
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    beforeEach(async () => {
        // Isolate tests at upload table level
        await cleanTables('tb_upload')
    })

    it('should soft delete multiple uploads in one request', async () => {
        const upload1 = await createTestUpload(testAccount.id, { status: 'CONFIRMED' })
        const upload2 = await createTestUpload(testAccount.id, { status: 'PENDING' })

        await markUploadsDeletedUseCase.execute({
            data: { uploadIds: [upload1.id, upload2.id] },
        })

        const { Upload } = DB_PRIMARY
        const [updated1, updated2] = await Promise.all([
            Upload.findByPk(upload1.id),
            Upload.findByPk(upload2.id),
        ])

        expect(updated1!.status).toBe('DELETED')
        expect(updated1!.deletedAt).not.toBeNull()
        expect(updated2!.status).toBe('DELETED')
        expect(updated2!.deletedAt).not.toBeNull()
    })

    it('should be idempotent for already DELETED and non-existent IDs', async () => {
        const deletedUpload = await createTestUpload(testAccount.id, { status: 'DELETED' })
        const activeUpload = await createTestUpload(testAccount.id, { status: 'CONFIRMED' })
        const nonExistentId = '01947b99-0000-7000-8000-000000000000'

        await expect(
            markUploadsDeletedUseCase.execute({
                data: {
                    uploadIds: [deletedUpload.id, activeUpload.id, nonExistentId],
                },
            })
        ).resolves.not.toThrow()

        const { Upload } = DB_PRIMARY
        const [updatedDeleted, updatedActive] = await Promise.all([
            Upload.findByPk(deletedUpload.id),
            Upload.findByPk(activeUpload.id),
        ])

        expect(updatedDeleted!.status).toBe('DELETED')
        expect(updatedActive!.status).toBe('DELETED')
        expect(updatedActive!.deletedAt).not.toBeNull()
    })

    it('should reject duplicate uploadIds in batch payload', async () => {
        const upload = await createTestUpload(testAccount.id, { status: 'CONFIRMED' })

        await expect(
            markUploadsDeletedUseCase.execute({
                data: { uploadIds: [upload.id, upload.id] },
            })
        ).rejects.toThrow()
    })

    it('should reject invalid uploadId format', async () => {
        await expect(
            markUploadsDeletedUseCase.execute({
                data: { uploadIds: ['invalid-uuid'] },
            })
        ).rejects.toThrow()
    })
})


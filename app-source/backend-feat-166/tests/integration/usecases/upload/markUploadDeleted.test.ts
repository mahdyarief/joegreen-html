/**
 * MarkUploadDeletedUseCase Integration Tests
 * Tests soft delete functionality - DB only
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestUpload } from '../../../fixtures'
import { markUploadDeletedUseCase } from '../../../../src/usecases/upload/MarkUploadDeletedUseCase'

describe('MarkUploadDeletedUseCase', () => {
    let testAccount: { id: string }

    beforeEach(async () => {
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    it('should soft delete a CONFIRMED upload', async () => {
        const upload = await createTestUpload(testAccount.id, { status: 'CONFIRMED' })

        await markUploadDeletedUseCase.execute({
            data: { uploadId: upload.id },
        })

        // Verify in DB
        const { Upload } = DB_PRIMARY
        const updated = await Upload.findByPk(upload.id)

        expect(updated!.status).toBe('DELETED')
        expect(updated!.deletedAt).not.toBeNull()
    })

    it('should be idempotent - calling on DELETED upload does nothing', async () => {
        const upload = await createTestUpload(testAccount.id, { status: 'DELETED' })

        // Should not throw
        await markUploadDeletedUseCase.execute({
            data: { uploadId: upload.id },
        })

        // Still deleted
        const { Upload } = DB_PRIMARY
        const updated = await Upload.findByPk(upload.id)
        expect(updated!.status).toBe('DELETED')
    })

    it('should be idempotent - non-existent upload does not throw', async () => {
        const nonExistentId = '01947b99-0000-7000-8000-000000000000'

        await expect(
            markUploadDeletedUseCase.execute({
                data: { uploadId: nonExistentId },
            })
        ).resolves.not.toThrow()
    })

    it('should throw error for invalid uploadId format', async () => {
        await expect(
            markUploadDeletedUseCase.execute({
                data: { uploadId: 'invalid-uuid' },
            })
        ).rejects.toThrow()
    })
})

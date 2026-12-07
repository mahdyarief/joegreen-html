/**
 * ListUploadsUseCase Integration Tests
 * Tests list uploads with filters and pagination - DB only
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestInternalAccount, createTestUpload } from '../../../fixtures'
import { listUploadsUseCase } from '../../../../src/usecases/upload/ListUploadsUseCase'

describe('ListUploadsUseCase', () => {
    let testAccount: { id: string }

    beforeEach(async () => {
        await cleanTablesAndReseed('tb_upload', 'tb_project_account', 'tb_account', 'tb_sequence')
        testAccount = await createTestInternalAccount()
    })

    // ============================================
    // BASIC LIST & PAGINATION
    // ============================================
    describe('Basic List & Pagination', () => {
        it('should return empty list when no uploads', async () => {
            const result = await listUploadsUseCase.execute({})

            expect(result.count).toBe(0)
            expect(result.records).toHaveLength(0)
            expect(result.page).toBe(1)
        })

        it('should list uploads with default pagination', async () => {
            // Create 3 uploads
            await createTestUpload(testAccount.id)
            await createTestUpload(testAccount.id)
            await createTestUpload(testAccount.id)

            const result = await listUploadsUseCase.execute({})

            expect(result.count).toBe(3)
            expect(result.records).toHaveLength(3)
            expect(result.page).toBe(1)
        })

        it('should paginate correctly', async () => {
            // Create 5 uploads
            for (let i = 0; i < 5; i++) {
                await createTestUpload(testAccount.id)
            }

            const page1 = await listUploadsUseCase.execute({ page: 1, pageSize: 2 })
            const page2 = await listUploadsUseCase.execute({ page: 2, pageSize: 2 })
            const page3 = await listUploadsUseCase.execute({ page: 3, pageSize: 2 })

            expect(page1.count).toBe(5)
            expect(page1.records).toHaveLength(2)
            expect(page1.pageNum).toBe(3) // 5/2 = 3 pages

            expect(page2.records).toHaveLength(2)
            expect(page3.records).toHaveLength(1)
        })
    })

    // ============================================
    // FILTERS
    // ============================================
    describe('Filters', () => {
        it('should filter by status', async () => {
            await createTestUpload(testAccount.id, { status: 'CONFIRMED' })
            await createTestUpload(testAccount.id, { status: 'PENDING' })
            await createTestUpload(testAccount.id, { status: 'DELETED' })

            const confirmed = await listUploadsUseCase.execute({ status: 'CONFIRMED' })
            const pending = await listUploadsUseCase.execute({ status: 'PENDING' })

            expect(confirmed.count).toBe(1)
            expect(pending.count).toBe(1)
        })

        it('should filter by isPublic', async () => {
            await createTestUpload(testAccount.id, { isPublic: true })
            await createTestUpload(testAccount.id, { isPublic: false })
            await createTestUpload(testAccount.id, { isPublic: false })

            const publicUploads = await listUploadsUseCase.execute({ isPublic: true })
            const privateUploads = await listUploadsUseCase.execute({ isPublic: false })

            expect(publicUploads.count).toBe(1)
            expect(privateUploads.count).toBe(2)
        })

        it('should filter by AccountId', async () => {
            const account2 = await createTestInternalAccount()

            await createTestUpload(testAccount.id)
            await createTestUpload(testAccount.id)
            await createTestUpload(account2.id)

            const result = await listUploadsUseCase.execute({ AccountId: testAccount.id })

            expect(result.count).toBe(2)
        })

        it('should search by objectKey', async () => {
            await createTestUpload(testAccount.id, { objectKey: 'orders/123/delivery.pdf' })
            await createTestUpload(testAccount.id, { objectKey: 'orders/456/pod.jpg' })
            await createTestUpload(testAccount.id, { objectKey: 'products/logo.png' })

            const result = await listUploadsUseCase.execute({ search: 'orders' })

            expect(result.count).toBe(2)
        })
    })

    // ============================================
    // ORDER (MOST RECENT FIRST)
    // ============================================
    describe('Ordering', () => {
        it('should return results ordered by createdAt DESC', async () => {
            // Just verify that ordering works - no timing dependency
            await createTestUpload(testAccount.id)
            await createTestUpload(testAccount.id)

            const result = await listUploadsUseCase.execute({})

            // Verify records are sorted (first record has newer or equal timestamp)
            expect(result.records).toHaveLength(2)
            expect(result.records[0].createdAt.getTime()).toBeGreaterThanOrEqual(
                result.records[1].createdAt.getTime()
            )
        })
    })
})

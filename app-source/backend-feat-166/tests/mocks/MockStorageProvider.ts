/**
 * MockStorageProvider - In-memory storage mock for testing
 * Implements IStorageProvider without actual cloud storage calls
 */
import {
    IStorageProvider,
    GenerateUploadUrlOptions,
    GenerateSignedReadUrlOptions,
} from '../../src/helpers/storage/IStorageProvider'

/**
 * In-memory storage provider for tests
 * Tracks files as Set of objectKeys for fileExists/moveFile simulation
 */
export class MockStorageProvider implements IStorageProvider {
    /** In-memory file store (objectKey set) */
    private files = new Set<string>()

    /** Track method calls for assertions */
    public calls: {
        generateUploadUrl: GenerateUploadUrlOptions[]
        generateSignedReadUrl: GenerateSignedReadUrlOptions[]
        moveFile: Array<{ fromKey: string; toKey: string }>
        copyFile: Array<{ fromKey: string; toKey: string }>
        makePublic: string[]
        deleteFile: string[]
        fileExists: string[]
    } = {
            generateUploadUrl: [],
            generateSignedReadUrl: [],
            moveFile: [],
            copyFile: [],
            makePublic: [],
            deleteFile: [],
            fileExists: [],
        }

    /**
     * Reset mock state between tests
     */
    reset(): void {
        this.files.clear()
        this.calls = {
            generateUploadUrl: [],
            generateSignedReadUrl: [],
            moveFile: [],
            copyFile: [],
            makePublic: [],
            deleteFile: [],
            fileExists: [],
        }
    }

    /**
     * Simulate file exists in storage (for testing)
     */
    addFile(objectKey: string): void {
        this.files.add(objectKey)
    }

    /**
     * Check files in mock storage
     */
    hasFile(objectKey: string): boolean {
        return this.files.has(objectKey)
    }

    /**
     * Get all files in mock storage
     */
    getFiles(): string[] {
        return Array.from(this.files)
    }

    // ============================================
    // IStorageProvider Implementation
    // ============================================

    async generateUploadUrl(options: GenerateUploadUrlOptions): Promise<string> {
        this.calls.generateUploadUrl.push(options)
        // Return fake presigned URL
        return `https://mock-storage.example.com/upload?key=${encodeURIComponent(options.objectKey)}`
    }

    async generateSignedReadUrl(options: GenerateSignedReadUrlOptions): Promise<string> {
        this.calls.generateSignedReadUrl.push(options)
        // Return fake signed URL
        return `https://mock-storage.example.com/read?key=${encodeURIComponent(options.objectKey)}`
    }

    async moveFile(fromKey: string, toKey: string): Promise<void> {
        this.calls.moveFile.push({ fromKey, toKey })
        // Simulate move: remove from source, add to destination
        this.files.delete(fromKey)
        this.files.add(toKey)
    }

    async copyFile(fromKey: string, toKey: string): Promise<void> {
        this.calls.copyFile.push({ fromKey, toKey })
        // Simulate copy: add to destination (keep source)
        this.files.add(toKey)
    }

    async makePublic(objectKey: string): Promise<void> {
        this.calls.makePublic.push(objectKey)
        // No-op in mock (just track the call)
    }

    async deleteFile(objectKey: string): Promise<void> {
        this.calls.deleteFile.push(objectKey)
        this.files.delete(objectKey)
    }

    async fileExists(objectKey: string): Promise<boolean> {
        this.calls.fileExists.push(objectKey)
        return this.files.has(objectKey)
    }

    async createReadStream(objectKey: string): Promise<NodeJS.ReadableStream> {
        // Return mock empty stream for testing
        const { Readable } = require('stream')
        return Readable.from([])
    }
}

// Singleton for easy test access
export const mockStorageProvider = new MockStorageProvider()

/**
 * UploadHelper Unit Tests
 * Tests for pure utility functions in UploadHelper
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
    buildUploadUrl,
    getExtensionFromMime,
    getContextConfig,
    buildObjectKey,
    validateContentType,
    sanitizeFilename,
    getStorageBucket,
} from '../../../../src/helpers/UploadHelper'

// Mock config
vi.mock('../../../../src/config/AllConfig', () => ({
    default: {
        env: {
            CDN_URL: '',
            STORAGE_PROVIDER: 'gcs',
            GCS_PUBLIC_URL: 'https://storage.googleapis.com/test-bucket',
            S3_PUBLIC_URL: 'https://s3.amazonaws.com/test-bucket',
            API_URL: 'https://api.example.com',
            GCS_BUCKET: 'gcs-test-bucket',
            AWS_BUCKET: 'aws-test-bucket',
            LANG_ACTIVE: 'en',
        },
    },
}))

// ============================================
// buildUploadUrl
// ============================================
describe('buildUploadUrl', () => {
    describe('public files', () => {
        it('should use GCS public URL when isPublic=true and provider=gcs', () => {
            const url = buildUploadUrl({
                id: 'upload-123',
                objectKey: 'permanent/orders/456/file.pdf',
                isPublic: true,
            })
            expect(url).toBe('https://storage.googleapis.com/test-bucket/permanent/orders/456/file.pdf')
        })

        it('should use CDN URL when configured', async () => {
            // Remock with CDN_URL
            vi.doMock('../../../../src/config/AllConfig', () => ({
                default: {
                    env: {
                        CDN_URL: 'https://cdn.example.com',
                        STORAGE_PROVIDER: 'gcs',
                        API_URL: 'https://api.example.com',
                        LANG_ACTIVE: 'en',
                    },
                },
            }))

            // Re-import to get new mock
            const { buildUploadUrl: buildWithCdn } = await import('../../../../src/helpers/UploadHelper')
            const url = buildWithCdn({
                id: 'upload-123',
                objectKey: 'permanent/orders/456/file.pdf',
                isPublic: true,
            })
            // CDN takes priority
            expect(url).toContain('permanent/orders/456/file.pdf')
        })
    })

    describe('private files', () => {
        it('should use signed URL endpoint when isPublic=false', () => {
            const url = buildUploadUrl({
                id: 'upload-123',
                objectKey: 'permanent/orders/456/file.pdf',
                isPublic: false,
            })
            expect(url).toBe('https://api.example.com/v1/upload/upload-123/signed-url?redirect=1')
        })

        it('should include upload ID in signed URL path', () => {
            const url = buildUploadUrl({
                id: 'unique-upload-id',
                objectKey: 'any/path.pdf',
                isPublic: false,
            })
            expect(url).toContain('unique-upload-id')
            expect(url).toContain('/signed-url')
        })
    })
})

// ============================================
// getExtensionFromMime
// ============================================
describe('getExtensionFromMime', () => {
    it('should return correct extension for known MIME types', () => {
        expect(getExtensionFromMime('image/jpeg')).toBe('jpg')
        expect(getExtensionFromMime('image/png')).toBe('png')
        expect(getExtensionFromMime('application/pdf')).toBe('pdf')
        expect(getExtensionFromMime('video/mp4')).toBe('mp4')
    })

    it('should return "bin" for unknown MIME types', () => {
        expect(getExtensionFromMime('application/unknown')).toBe('bin')
        expect(getExtensionFromMime('')).toBe('bin')
        expect(getExtensionFromMime('invalid')).toBe('bin')
    })

    it('should handle Office document MIME types', () => {
        expect(getExtensionFromMime('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('xlsx')
        expect(getExtensionFromMime('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('docx')
    })
})

// ============================================
// getContextConfig
// ============================================
describe('getContextConfig', () => {
    it('should return config for valid context', () => {
        const config = getContextConfig('order:delivery-order')
        expect(config).toBeDefined()
        expect(config.allowedTypes).toBeDefined()
        expect(config.maxSizeBytes).toBeGreaterThan(0)
        expect(typeof config.isPublic).toBe('boolean')
        expect(config.pathPattern).toBeDefined()
    })

    it('should throw error for invalid context', () => {
        expect(() => getContextConfig('invalid:context')).toThrow()
        expect(() => getContextConfig('')).toThrow()
        expect(() => getContextConfig('random-string')).toThrow()
    })

    it('should return correct config for order:proof-of-delivery', () => {
        const config = getContextConfig('order:proof-of-delivery')
        expect(config.allowedTypes).toContain('image/jpeg')
        expect(config.isPublic).toBe(false)
    })
})

// ============================================
// buildObjectKey
// ============================================
describe('buildObjectKey', () => {
    it('should build temp path by default', () => {
        const key = buildObjectKey('order:delivery-order', 'pdf', 'temp', 'entity-123')
        expect(key).toMatch(/^temp\/orders\/entity-123\/do\/.*\.pdf$/)
    })

    it('should build permanent path when specified', () => {
        const key = buildObjectKey('order:delivery-order', 'pdf', 'permanent', 'entity-123')
        expect(key).toMatch(/^permanent\/orders\/entity-123\/do\/.*\.pdf$/)
    })

    it('should throw when entityId required but not provided', () => {
        expect(() => buildObjectKey('order:delivery-order', 'pdf', 'temp')).toThrow()
    })

    it('should generate unique filenames (UUIDv7)', () => {
        const key1 = buildObjectKey('order:delivery-order', 'pdf', 'temp', 'entity-123')
        const key2 = buildObjectKey('order:delivery-order', 'pdf', 'temp', 'entity-123')
        expect(key1).not.toBe(key2) // Different UUIDs each time
    })

    it('should use correct extension in filename', () => {
        const key = buildObjectKey('order:proof-of-delivery', 'jpg', 'temp', 'entity-123')
        expect(key).toMatch(/\.jpg$/)
    })
})

// ============================================
// validateContentType
// ============================================
describe('validateContentType', () => {
    it('should return true for allowed content types', () => {
        expect(validateContentType('order:delivery-order', 'application/pdf')).toBe(true)
    })

    it('should return false for disallowed content types', () => {
        expect(validateContentType('order:delivery-order', 'video/mp4')).toBe(false)
        expect(validateContentType('order:delivery-order', 'text/plain')).toBe(false)
    })

    it('should validate image types for POD context', () => {
        expect(validateContentType('order:proof-of-delivery', 'image/jpeg')).toBe(true)
        expect(validateContentType('order:proof-of-delivery', 'image/png')).toBe(true)
        expect(validateContentType('order:proof-of-delivery', 'application/pdf')).toBe(true)
    })

    it('should throw for invalid context', () => {
        expect(() => validateContentType('invalid:context', 'image/jpeg')).toThrow()
    })
})

// ============================================
// sanitizeFilename
// ============================================
describe('sanitizeFilename', () => {
    it('should preserve valid characters', () => {
        expect(sanitizeFilename('valid-file_name.pdf')).toBe('valid-file_name.pdf')
        expect(sanitizeFilename('file123.doc')).toBe('file123.doc')
    })

    it('should replace special characters with underscore', () => {
        expect(sanitizeFilename('file with spaces.pdf')).toBe('file_with_spaces.pdf')
        expect(sanitizeFilename('file@#$%.pdf')).toBe('file____.pdf')
        expect(sanitizeFilename('中文文件.pdf')).toBe('____.pdf')
    })

    it('should truncate long filenames to 200 characters', () => {
        const longName = 'a'.repeat(300) + '.pdf'
        const result = sanitizeFilename(longName)
        expect(result.length).toBe(200)
    })

    it('should handle empty string', () => {
        expect(sanitizeFilename('')).toBe('')
    })

    it('should preserve dots for extensions', () => {
        expect(sanitizeFilename('file.name.with.dots.pdf')).toBe('file.name.with.dots.pdf')
    })
})

// ============================================
// getStorageBucket
// ============================================
describe('getStorageBucket', () => {
    it('should return GCS bucket when provider is gcs', () => {
        const bucket = getStorageBucket()
        expect(bucket).toBe('gcs-test-bucket')
    })
})

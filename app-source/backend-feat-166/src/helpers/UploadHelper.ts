/**
 * UploadHelper - Utility functions for file uploads
 */
import config from '../config/AllConfig'
import { v7 as uuidv7 } from 'uuid'
import { UPLOAD_CONTEXTS, UploadContextType } from '../config/upload-contexts'
import { errorHelper } from './ErrorHelper'

interface UploadUrlParams {
    id: string
    objectKey: string
    isPublic: boolean
}

export interface UploadContextConfig {
    allowedTypes: readonly string[]
    maxSizeBytes: number
    isPublic: boolean
    pathPattern: string
}

/**
 * Build the URL for accessing an uploaded file
 * - Public files: CDN_URL > GCS_PUBLIC_URL > S3_PUBLIC_URL (based on provider)
 * - Private files: Redirect to signed URL endpoint
 */
export function buildUploadUrl(upload: UploadUrlParams): string {
    const {
        CDN_URL,
        STORAGE_PROVIDER,
        GCS_PUBLIC_URL,
        S3_PUBLIC_URL,
        API_URL,
    } = config.env

    if (upload.isPublic) {
        // CDN takes priority if configured
        if (CDN_URL) {
            return `${CDN_URL}/${upload.objectKey}`
        }

        // Provider-specific public URL
        if (STORAGE_PROVIDER === 'gcs') {
            return `${GCS_PUBLIC_URL}/${upload.objectKey}`
        } else if (STORAGE_PROVIDER === 's3') {
            return `${S3_PUBLIC_URL}/${upload.objectKey}`
        }

        // Fallback (should not happen if configured correctly)
        return `${API_URL}/v1/upload/${upload.id}/signed-url`
    }

    // Private files always use signed URL endpoint
    return `${API_URL}/v1/upload/${upload.id}/signed-url?redirect=1`
}

/**
 * MIME type to extension mapping
 */
const MIME_TO_EXTENSION: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
    'video/mp4': 'mp4',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
}

/**
 * Get file extension from MIME type
 */
export function getExtensionFromMime(mimeType: string): string {
    return MIME_TO_EXTENSION[mimeType] || 'bin'
}

/**
 * Get context configuration
 * @throws TApiError if context is not found
 */
export function getContextConfig(context: string): UploadContextConfig {
    const contextConfig = UPLOAD_CONTEXTS[context as UploadContextType]
    if (!contextConfig) {
        throw errorHelper.badRequest('InvalidUploadContext')
    }
    return contextConfig as UploadContextConfig
}

/**
 * Check if context exists
 */
export function isValidContext(context: string): context is UploadContextType {
    return context in UPLOAD_CONTEXTS
}

/**
 * Build object key with pattern interpolation
 * @param context - Upload context (e.g., 'order:delivery-order')
 * @param extension - File extension
 * @param prefix - 'temp' or 'permanent'
 * @param entityId - Entity ID to replace {entityId} placeholder (required if pattern has {entityId})
 */
export function buildObjectKey(
    context: string,
    extension: string,
    prefix: 'temp' | 'permanent' = 'temp',
    entityId?: string
): string {
    const contextConfig = getContextConfig(context)

    // Check if pattern requires entityId
    const requiresEntityId = contextConfig.pathPattern.includes('{entityId}')

    if (requiresEntityId && !entityId) {
        throw errorHelper.badRequest('EntityIdRequired')
    }

    // Replace only if entityId provided
    const path = entityId
        ? contextConfig.pathPattern.replace('{entityId}', entityId)
        : contextConfig.pathPattern

    const filename = `${uuidv7()}.${extension}`
    return `${prefix}/${path}/${filename}`
}

/**
 * Validate content type against context allowed types
 */
export function validateContentType(context: string, contentType: string): boolean {
    const contextConfig = getContextConfig(context)
    return contextConfig.allowedTypes.includes(contentType)
}

/**
 * Sanitize filename for safe storage and display
 * - Replace special characters with underscore
 * - Limit length to 200 characters
 */
export function sanitizeFilename(name: string): string {
    return name
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .substring(0, 200)
}

/**
 * Get storage bucket name based on active provider
 * Returns GCS_BUCKET or AWS_BUCKET depending on STORAGE_PROVIDER
 */
export function getStorageBucket(): string {
    const { STORAGE_PROVIDER, GCS_BUCKET, AWS_BUCKET } = config.env
    return STORAGE_PROVIDER === 'gcs' ? GCS_BUCKET : AWS_BUCKET
}

export const uploadHelper = {
    buildUploadUrl,
    getContextConfig,
    validateContentType,
    getExtensionFromMime,
    buildObjectKey,
    sanitizeFilename,
    getStorageBucket,
}



/**
 * Storage Provider Interface
 * Strategy pattern for GCS/S3 abstraction
 */

/**
 * Options for generating presigned upload URL
 */
export interface GenerateUploadUrlOptions {
    /** Object key (path) in storage */
    objectKey: string
    /** MIME type of the file */
    contentType: string
    /** Maximum file size in bytes (optional, for validation) */
    maxSizeBytes?: number
    /** URL expiration time in minutes (default: 15) */
    expiresMinutes?: number
}

/**
 * Options for generating signed read URL
 */
export interface GenerateSignedReadUrlOptions {
    /** Object key (path) in storage */
    objectKey: string
    /** URL expiration time in minutes (default: 15) */
    expiresMinutes?: number
    /** Content-Disposition header for response (optional) */
    responseDisposition?: string
}

/**
 * Storage Provider Interface
 * Implemented by GCSStorageProvider, S3StorageProvider
 */
export interface IStorageProvider {
    /**
     * Generate presigned URL for upload
     * @param options - Upload URL options
     * @returns Presigned URL string
     */
    generateUploadUrl(options: GenerateUploadUrlOptions): Promise<string>

    /**
     * Generate signed URL for reading private file
     * @param options - Read URL options
     * @returns Signed read URL string
     */
    generateSignedReadUrl(options: GenerateSignedReadUrlOptions): Promise<string>

    /**
     * Move file from one location to another (copy + delete)
     * @param fromKey - Source object key
     * @param toKey - Destination object key
     */
    moveFile(fromKey: string, toKey: string): Promise<void>

    /**
     * Copy file to another location
     * @param fromKey - Source object key
     * @param toKey - Destination object key
     */
    copyFile(fromKey: string, toKey: string): Promise<void>

    /**
     * Make file publicly accessible
     * @param objectKey - Object key to make public
     */
    makePublic(objectKey: string): Promise<void>

    /**
     * Delete file from storage
     * @param objectKey - Object key to delete
     */
    deleteFile(objectKey: string): Promise<void>

    /**
     * Check if file exists in storage
     * @param objectKey - Object key to check
     * @returns True if file exists
     */
    fileExists(objectKey: string): Promise<boolean>

    /**
     * Create a read stream for an object
     * @param objectKey - Object key to read
     * @returns Promise resolving to readable stream
     */
    createReadStream(objectKey: string): Promise<NodeJS.ReadableStream>
}

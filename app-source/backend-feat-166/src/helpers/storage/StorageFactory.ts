/**
 * Storage Factory
 * Returns the appropriate storage provider based on configuration
 */
import config from '../../config/AllConfig'
import { IStorageProvider } from './IStorageProvider'
import { GCSStorageProvider } from './GCSStorageProvider'
import { S3StorageProvider } from './S3StorageProvider'
import { errorHelper } from '../ErrorHelper'

let storageInstance: IStorageProvider | null = null

/**
 * Get storage provider instance (singleton)
 */
export function getStorageProvider(): IStorageProvider {
    if (!storageInstance) {
        const provider = config.env.STORAGE_PROVIDER

        switch (provider) {
            case 'gcs':
                storageInstance = new GCSStorageProvider()
                break
            case 's3':
                storageInstance = new S3StorageProvider()
                break
            default:
                throw errorHelper.internalError('InvalidStorageProvider')
        }
    }

    return storageInstance
}

/**
 * Reset storage instance (for testing)
 */
export function resetStorageProvider(): void {
    storageInstance = null
}


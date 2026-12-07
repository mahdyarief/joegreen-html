/**
 * GCS Storage Provider
 * Google Cloud Storage implementation of IStorageProvider
 */
import { Storage } from '@google-cloud/storage'
import config from '../../config/AllConfig'
import {
    IStorageProvider,
    GenerateUploadUrlOptions,
    GenerateSignedReadUrlOptions,
} from './IStorageProvider'

/**
 * Google Cloud Storage Provider
 * Implements IStorageProvider for GCS operations
 */
export class GCSStorageProvider implements IStorageProvider {
    private storage: Storage
    private bucket: string

    constructor() {
        const { GCS_PROJECT_ID, GCS_CLIENT_EMAIL, GCS_PRIVATE_KEY, GCS_BUCKET } = config.env

        this.storage = new Storage({
            projectId: GCS_PROJECT_ID,
            credentials: {
                client_email: GCS_CLIENT_EMAIL,
                private_key: GCS_PRIVATE_KEY,
            },
        })
        this.bucket = GCS_BUCKET
    }

    async generateUploadUrl(options: GenerateUploadUrlOptions): Promise<string> {
        const { objectKey, contentType, expiresMinutes = 15 } = options

        const [url] = await this.storage
            .bucket(this.bucket)
            .file(objectKey)
            .getSignedUrl({
                version: 'v4',
                action: 'write',
                expires: Date.now() + expiresMinutes * 60 * 1000,
                contentType,
            })

        return url
    }

    async generateSignedReadUrl(options: GenerateSignedReadUrlOptions): Promise<string> {
        const { objectKey, expiresMinutes = 15, responseDisposition } = options

        const [url] = await this.storage
            .bucket(this.bucket)
            .file(objectKey)
            .getSignedUrl({
                version: 'v4',
                action: 'read',
                expires: Date.now() + expiresMinutes * 60 * 1000,
                responseDisposition,
            })

        return url
    }

    async moveFile(fromKey: string, toKey: string): Promise<void> {
        await this.copyFile(fromKey, toKey)
        await this.deleteFile(fromKey)
    }

    async copyFile(fromKey: string, toKey: string): Promise<void> {
        await this.storage
            .bucket(this.bucket)
            .file(fromKey)
            .copy(this.storage.bucket(this.bucket).file(toKey))
    }

    async makePublic(objectKey: string): Promise<void> {
        await this.storage
            .bucket(this.bucket)
            .file(objectKey)
            .makePublic()
    }

    async deleteFile(objectKey: string): Promise<void> {
        await this.storage
            .bucket(this.bucket)
            .file(objectKey)
            .delete({ ignoreNotFound: true })
    }

    async fileExists(objectKey: string): Promise<boolean> {
        const [exists] = await this.storage
            .bucket(this.bucket)
            .file(objectKey)
            .exists()
        return exists
    }

    async createReadStream(objectKey: string): Promise<NodeJS.ReadableStream> {
        return this.storage.bucket(this.bucket).file(objectKey).createReadStream()
    }
}

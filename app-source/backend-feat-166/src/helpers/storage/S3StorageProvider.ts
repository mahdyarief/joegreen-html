/**
 * S3 Storage Provider
 * AWS S3 implementation of IStorageProvider
 */
import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    CopyObjectCommand,
    DeleteObjectCommand,
    HeadObjectCommand,
    PutObjectAclCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import config from '../../config/AllConfig'
import {
    IStorageProvider,
    GenerateUploadUrlOptions,
    GenerateSignedReadUrlOptions,
} from './IStorageProvider'

/**
 * AWS S3 Storage Provider
 * Implements IStorageProvider for S3 operations
 */
export class S3StorageProvider implements IStorageProvider {
    private client: S3Client
    private bucket: string

    constructor() {
        const { AWS_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = config.env

        this.client = new S3Client({
            region: AWS_REGION,
            credentials: {
                accessKeyId: AWS_ACCESS_KEY_ID,
                secretAccessKey: AWS_SECRET_ACCESS_KEY,
            },
        })
        this.bucket = AWS_BUCKET
    }

    async generateUploadUrl(options: GenerateUploadUrlOptions): Promise<string> {
        const { objectKey, contentType, expiresMinutes = 15 } = options

        const command = new PutObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
            ContentType: contentType,
        })

        const url = await getSignedUrl(this.client, command, {
            expiresIn: expiresMinutes * 60,
        })

        return url
    }

    async generateSignedReadUrl(options: GenerateSignedReadUrlOptions): Promise<string> {
        const { objectKey, expiresMinutes = 15, responseDisposition } = options

        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
            ResponseContentDisposition: responseDisposition,
        })

        const url = await getSignedUrl(this.client, command, {
            expiresIn: expiresMinutes * 60,
        })

        return url
    }

    async moveFile(fromKey: string, toKey: string): Promise<void> {
        await this.copyFile(fromKey, toKey)
        await this.deleteFile(fromKey)
    }

    async copyFile(fromKey: string, toKey: string): Promise<void> {
        const command = new CopyObjectCommand({
            Bucket: this.bucket,
            CopySource: `${this.bucket}/${fromKey}`,
            Key: toKey,
        })

        await this.client.send(command)
    }

    async makePublic(objectKey: string): Promise<void> {
        const command = new PutObjectAclCommand({
            Bucket: this.bucket,
            Key: objectKey,
            ACL: 'public-read',
        })

        await this.client.send(command)
    }

    async deleteFile(objectKey: string): Promise<void> {
        const command = new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
        })

        // S3 DeleteObject is idempotent - doesn't error if file doesn't exist
        await this.client.send(command)
    }

    async fileExists(objectKey: string): Promise<boolean> {
        const command = new HeadObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
        })

        try {
            await this.client.send(command)
            return true
        } catch (error: any) {
            if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
                return false
            }
            throw error
        }
    }

    async createReadStream(objectKey: string): Promise<NodeJS.ReadableStream> {
        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: objectKey,
        })

        const response = await this.client.send(command)
        return response.Body as NodeJS.ReadableStream
    }
}

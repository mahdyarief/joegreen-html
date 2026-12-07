import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import { generatePresignedUrlUseCase } from '../../usecases/upload/GeneratePresignedUrlUseCase'
import { generatePresignedUrlBatchUseCase } from '../../usecases/upload/GeneratePresignedUrlBatchUseCase'
import { getSignedReadUrlUseCase } from '../../usecases/upload/GetSignedReadUrlUseCase'
import { listUploadsUseCase } from '../../usecases/upload/ListUploadsUseCase'

/**
 * UploadController - Handle file upload operations
 */
export default class UploadController extends ApiController {
    /**
     * List uploads with filters and pagination
     */
    async handleList(req: Request, res: Response) {
        /*
            #swagger.tags = ['Upload']
            #swagger.summary = 'List uploads'
            #swagger.description = 'List uploads with filters (status, isPublic, AccountId) and search by objectKey.'
            #swagger.security = [{ bearerAuth: [] }]

            #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
            #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
            #swagger.parameters['search'] = {
                in: 'query',
                type: 'string',
                description: 'Search by objectKey (partial match)',
                example: 'permanent/orders/'
            }
            #swagger.parameters['status'] = {
                in: 'query',
                type: 'string',
                enum: ['PENDING', 'CONFIRMED', 'DELETED'],
                description: 'Filter by upload status',
                example: 'CONFIRMED'
            }
            #swagger.parameters['isPublic'] = {
                in: 'query',
                type: 'boolean',
                description: 'Filter by public visibility',
                example: false
            }
            #swagger.parameters['AccountId'] = {
                in: 'query',
                type: 'string',
                format: 'uuid',
                description: 'Filter by uploader Account ID',
                example: '01947b99-1234-7890-a1b2-c3d4e5f67890'
            }

            #swagger.responses[200] = {
                description: 'Uploads retrieved successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", example: "Data retrieved successfully" },
                                data: {
                                    type: "object",
                                    properties: {
                                        count: { type: "integer", example: 2, description: "Total records" },
                                        records: {
                                            type: "array",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    id: { type: "string", format: "uuid", description: "Upload ID" },
                                                    objectKey: { type: "string", description: "Object path in storage", example: "permanent/orders/0194/0194a.pdf" },
                                                    originalName: { type: "string", description: "Original filename", example: "delivery-order.pdf" },
                                                    bucket: { type: "string", description: "Storage bucket name", example: "joe-green" },
                                                    contentType: { type: "string", description: "MIME type", example: "application/pdf" },
                                                    isPublic: { type: "boolean", description: "Public access flag", example: false },
                                                    status: {
                                                        type: "string",
                                                        enum: ["PENDING", "CONFIRMED", "DELETED"],
                                                        description: "Upload status",
                                                        example: "CONFIRMED"
                                                    },
                                                    AccountId: { type: "string", format: "uuid", description: "Uploader account ID", example: "01947b99-1234-7890-a1b2-c3d4e5f67890" },
                                                    url: { type: "string", format: "uri", description: "Resolved access URL", example: "https://storage.googleapis.com/joe-green/permanent/orders/0194/0194a.pdf" },
                                                    createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-01-19T02:00:00.000Z" },
                                                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-19T02:10:00.000Z" },
                                                    deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft delete timestamp", example: null }
                                                }
                                            }
                                        },
                                        page: { type: "integer", example: 1, description: "Current page" },
                                        pageSize: { type: "integer", example: 10, description: "Items per page" },
                                        pageNum: { type: "integer", example: 1, description: "Total pages" }
                                    }
                                }
                            },
                            examples: {
                                "List Uploads": {
                                    summary: "Uploads list response",
                                    value: {
                                        message: "Data retrieved successfully",
                                        data: {
                                            count: 2,
                                            records: [
                                                {
                                                    id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                                    objectKey: "permanent/orders/0194/0194a.pdf",
                                                    originalName: "delivery-order.pdf",
                                                    bucket: "joe-green",
                                                    contentType: "application/pdf",
                                                    isPublic: false,
                                                    status: "CONFIRMED",
                                                    AccountId: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                                    url: "https://storage.googleapis.com/joe-green/permanent/orders/0194/0194a.pdf",
                                                    createdAt: "2026-01-19T02:00:00.000Z",
                                                    updatedAt: "2026-01-19T02:10:00.000Z",
                                                    deletedAt: null
                                                },
                                                {
                                                    id: "01947b99-9999-8888-b2c3-d4e5f6789012",
                                                    objectKey: "temp/projects/0194/0194b.jpg",
                                                    originalName: "site-photo.jpg",
                                                    bucket: "joe-green",
                                                    contentType: "image/jpeg",
                                                    isPublic: true,
                                                    status: "PENDING",
                                                    AccountId: "01947b99-2222-3333-b2c3-d4e5f6789012",
                                                    url: "https://storage.googleapis.com/joe-green/temp/projects/0194/0194b.jpg",
                                                    createdAt: "2026-01-19T03:00:00.000Z",
                                                    updatedAt: null,
                                                    deletedAt: null
                                                }
                                            ],
                                            page: 1,
                                            pageSize: 10,
                                            pageNum: 1
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            #swagger.responses[401] = { $ref: '#/components/responses/401' }
            #swagger.responses[422] = { $ref: '#/components/responses/422' }
            #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await listUploadsUseCase.execute(req.query)

        res.status(200).json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * Generate presigned URL for file upload
     */
    async handleGeneratePresignedUrl(req: Request, res: Response) {
        /*
            #swagger.tags = ['Upload']
            #swagger.summary = 'Generate presigned URL for upload'
            #swagger.description = 'Generates a presigned URL for uploading a file to object storage.'
            #swagger.security = [{ bearerAuth: [] }]

            #swagger.requestBody = {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["context", "contentType", "originalName", "fileSize"],
                            properties: {
                                context: {
                                    type: "string",
                                    description: "Upload context (controls path, visibility, and allowed MIME types)",
                                    example: "order:delivery-order"
                                },
                                entityId: {
                                    type: "string",
                                    nullable: true,
                                    description: "Entity ID used in path pattern (UUID or BigInt ID)",
                                    example: "123"
                                },
                                contentType: {
                                    type: "string",
                                    description: "MIME type of the file",
                                    example: "application/pdf"
                                },
                                originalName: {
                                    type: "string",
                                    description: "Original filename from client",
                                    example: "delivery-order.pdf"
                                },
                                fileSize: {
                                    type: "integer",
                                    description: "File size in bytes",
                                    example: 5242880
                                }
                            }
                        },
                        examples: {
                            "Delivery Order PDF": {
                                summary: "Order delivery order",
                                value: {
                                    context: "order:delivery-order",
                                    entityId: "123",
                                    contentType: "application/pdf",
                                    originalName: "delivery-order.pdf",
                                    fileSize: 5242880
                                }
                            },
                            "Proof of Delivery Photo": {
                                summary: "Order POD image",
                                value: {
                                    context: "order:proof-of-delivery",
                                    entityId: "123",
                                    contentType: "image/jpeg",
                                    originalName: "pod.jpg",
                                    fileSize: 1048576
                                }
                            }
                        }
                    }
                }
            }

            #swagger.responses[201] = {
                description: 'Presigned URL generated successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", example: "Data created successfully" },
                                data: {
                                    type: "object",
                                    properties: {
                                        id: { type: "string", format: "uuid", description: "Upload ID" },
                                        presignedUrl: { type: "string", format: "uri", description: "Presigned upload URL" },
                                        expiresAt: { type: "string", format: "date-time", description: "URL expiry timestamp" }
                                    }
                                }
                            },
                            examples: {
                                "Presigned URL": {
                                    summary: "Presigned URL response",
                                    value: {
                                        message: "Data created successfully",
                                        data: {
                                            id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                            presignedUrl: "https://storage.googleapis.com/joe-green/temp/orders/0194/0194a.pdf?X-Goog-Signature=...",
                                            expiresAt: "2026-01-19T02:15:00.000Z"
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            #swagger.responses[401] = { $ref: '#/components/responses/401' }
            #swagger.responses[422] = { $ref: '#/components/responses/422' }
            #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const userActive = res.locals.userActive
        const result = await generatePresignedUrlUseCase.execute({
            accountId: userActive.id,
            data: req.body,
        })

        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }

    /**
     * Generate presigned URLs in batch (multi-context)
     */
    async handleGeneratePresignedUrls(req: Request, res: Response) {
        /*
            #swagger.tags = ['Upload']
            #swagger.summary = 'Generate presigned URLs in batch'
            #swagger.description = 'Generates multiple presigned upload URLs in one request. Each file can use its own upload context.'
            #swagger.security = [{ bearerAuth: [] }]

            #swagger.requestBody = {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["files"],
                            properties: {
                                files: {
                                    type: "array",
                                    description: "Files to generate upload URLs for (min 1, max 20)",
                                    items: {
                                        type: "object",
                                        required: ["clientKey", "context", "contentType", "originalName", "fileSize"],
                                        properties: {
                                            clientKey: {
                                                type: "string",
                                                nullable: false,
                                                description: "Client-side unique key for mapping response to local file",
                                                example: "claim-item-1-photo-1"
                                            },
                                            context: {
                                                type: "string",
                                                nullable: false,
                                                enum: ["order:delivery-order", "order:proof-of-delivery", "order:replacement-claim-photo", "product-master:image", "truck:image"],
                                                description: "Upload context for this file",
                                                example: "order:proof-of-delivery"
                                            },
                                            entityId: {
                                                type: "string",
                                                nullable: true,
                                                description: "Entity ID used in context path pattern when required",
                                                example: "31"
                                            },
                                            contentType: {
                                                type: "string",
                                                nullable: false,
                                                description: "MIME type",
                                                example: "image/jpeg"
                                            },
                                            originalName: {
                                                type: "string",
                                                nullable: false,
                                                description: "Original filename",
                                                example: "crack-panel-1.jpg"
                                            },
                                            fileSize: {
                                                type: "integer",
                                                nullable: false,
                                                description: "File size in bytes",
                                                example: 734003
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        examples: {
                            "Order Proof Photos": {
                                summary: "Generate 2 upload URLs for order proof context",
                                value: {
                                    files: [
                                        {
                                            clientKey: "claim-item-1-photo-1",
                                            context: "order:proof-of-delivery",
                                            entityId: "31",
                                            contentType: "image/jpeg",
                                            originalName: "crack-panel-1.jpg",
                                            fileSize: 734003
                                        },
                                        {
                                            clientKey: "claim-item-1-photo-2",
                                            context: "order:proof-of-delivery",
                                            entityId: "31",
                                            contentType: "image/png",
                                            originalName: "crack-panel-2.png",
                                            fileSize: 512000
                                        }
                                    ]
                                }
                            },
                            "Mixed Context Batch": {
                                summary: "Generate upload URLs with mixed contexts",
                                value: {
                                    files: [
                                        {
                                            clientKey: "do-file-1",
                                            context: "order:delivery-order",
                                            entityId: "31",
                                            contentType: "application/pdf",
                                            originalName: "delivery-order.pdf",
                                            fileSize: 1048576
                                        },
                                        {
                                            clientKey: "truck-photo-1",
                                            context: "truck:image",
                                            entityId: null,
                                            contentType: "image/jpeg",
                                            originalName: "truck-front.jpg",
                                            fileSize: 345678
                                        }
                                    ]
                                }
                            }
                        }
                    }
                }
            }

            #swagger.responses[201] = {
                description: 'Presigned URLs generated successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", nullable: false, description: "Success message", example: "Data created successfully" },
                                data: {
                                    type: "object",
                                    nullable: false,
                                    description: "Batch presigned URL generation result",
                                    properties: {
                                        files: {
                                            type: "array",
                                            nullable: false,
                                            description: "Generated upload URL result per input file (order preserved)",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    clientKey: { type: "string", nullable: false, description: "Client-side unique key from request", example: "claim-item-1-photo-1" },
                                                    id: { type: "string", format: "uuid", nullable: false, description: "Upload ID", example: "01947b99-1234-7890-a1b2-c3d4e5f67890" },
                                                    presignedUrl: { type: "string", format: "uri", nullable: false, description: "Presigned upload URL", example: "https://storage.googleapis.com/joe-green/temp/orders/31/proof-of-delivery/01947b99.jpg?X-Goog-Signature=..." },
                                                    expiresAt: { type: "string", format: "date-time", nullable: false, description: "URL expiry timestamp", example: "2026-02-28T02:15:00.000Z" }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        examples: {
                            "Batch Presigned URLs": {
                                summary: "Batch upload URL response",
                                value: {
                                    message: "Data created successfully",
                                    data: {
                                        files: [
                                            {
                                                clientKey: "claim-item-1-photo-1",
                                                id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                                presignedUrl: "https://storage.googleapis.com/joe-green/temp/orders/31/proof-of-delivery/01947b99.jpg?X-Goog-Signature=...",
                                                expiresAt: "2026-02-28T02:15:00.000Z"
                                            },
                                            {
                                                clientKey: "truck-photo-1",
                                                id: "01947b99-2222-7890-a1b2-c3d4e5f67890",
                                                presignedUrl: "https://storage.googleapis.com/joe-green/temp/trucks/image/01947b9a.jpg?X-Goog-Signature=...",
                                                expiresAt: "2026-02-28T02:15:00.000Z"
                                            }
                                        ]
                                    }
                                }
                            }
                        }
                    }
                }
            }
            #swagger.responses[401] = { $ref: '#/components/responses/401' }
            #swagger.responses[422] = { $ref: '#/components/responses/422' }
            #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const userActive = res.locals.userActive
        const result = await generatePresignedUrlBatchUseCase.execute({
            accountId: userActive.id,
            data: req.body,
        })

        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }

    /**
     * Get signed URL for reading a file
     */
    async handleGetSignedReadUrl(req: Request, res: Response) {
        /*
            #swagger.tags = ['Upload']
            #swagger.summary = 'Get signed URL for reading file'
            #swagger.description = 'Returns a signed URL for reading a private file. Use redirect=1 to receive a 302 redirect.'
            #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }
            #swagger.parameters['redirect'] = {
                in: 'query',
                type: 'boolean',
                description: 'If true, respond with 302 redirect to the signed URL (accepts 1 or true)',
                example: 1
            }

            #swagger.responses[200] = {
                description: 'Signed URL retrieved successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", example: "Data retrieved successfully" },
                                data: {
                                    type: "object",
                                    properties: {
                                        signedUrl: { type: "string", format: "uri", description: "Signed read URL" },
                                        expiresAt: { type: "string", format: "date-time", description: "URL expiry timestamp" }
                                    }
                                }
                            },
                            examples: {
                                "Signed URL": {
                                    summary: "Signed URL response",
                                    value: {
                                        message: "Data retrieved successfully",
                                        data: {
                                            signedUrl: "https://storage.googleapis.com/joe-green/permanent/orders/0194/0194a.pdf?X-Goog-Signature=...",
                                            expiresAt: "2026-01-19T02:15:00.000Z"
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            #swagger.responses[302] = { description: 'Redirect to signed URL' }
            #swagger.responses[401] = { $ref: '#/components/responses/401' }
            #swagger.responses[404] = { $ref: '#/components/responses/404' }
            #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const redirect =
            req.query.redirect === '1' || req.query.redirect === 'true'
        const result = await getSignedReadUrlUseCase.execute({
            data: { uploadId: req.params.id },
        })

        if (redirect) {
            res.redirect(result.signedUrl)
            return
        }

        res.status(200).json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }
}

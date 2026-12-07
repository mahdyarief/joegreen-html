/**
 * QrBundleController - Handles QR bundle endpoints
 */
import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { listQrBundlesUseCase } from '../../usecases/qrBundle'

export class QrBundleController {
    /**
     * GET /qr-bundles
     * List QR bundles with pagination and filters
     */
    async listBundles(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['QrBundle']
          #swagger.summary = 'List QR bundles'
          #swagger.description = 'Get list of QR bundles with optional pagination, filters, and file URL.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['QrBatchId'] = {
              in: 'query',
              type: 'string',
              format: 'uuid',
              description: 'Filter by QR batch ID',
              example: '01947b99-aaa1-7890-a1b2-c3d4e5f67890'
          }
          #swagger.parameters['bundleCode'] = {
              in: 'query',
              type: 'string',
              description: 'Filter by exact bundle code',
              example: 'BATCH-26010001-B0001'
          }
          #swagger.parameters['sortBy'] = {
              in: 'query',
              type: 'string',
              enum: ['bundleCode'],
              description: 'Sort field. QR bundles are ordered by bundle code for stable pagination and label ordering.',
              example: 'bundleCode'
          }
          #swagger.parameters['sortOrder'] = {
              in: 'query',
              type: 'string',
              enum: ['ASC', 'DESC'],
              description: 'Sort direction. Defaults to ASC for canonical bundle code ordering.',
              example: 'ASC'
          }

          #swagger.responses[200] = {
              description: 'QR bundles retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      count: { type: "integer", description: "Total records", example: 2 },
                                      records: {
                                          type: "array",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "string", format: "uuid", description: "QR Bundle ID", example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890" },
                                                  bundleCode: { type: "string", description: "Bundle code", example: "PC20064146001000W60-0001" },
                                                  QrBatchId: { type: "string", format: "uuid", description: "QR Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                                  FileId: { type: "string", format: "uuid", nullable: true, description: "QR image file ID", example: "01947b99-cccc-7890-a1b2-c3d4e5f67890" },
                                                  piecesCount: { type: "integer", description: "Pieces in this bundle", example: 10 },
                                                  status: { type: "string", enum: ["QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID"], description: "Bundle status", example: "IN_STOCK" },
                                                  createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-01-20T10:15:00Z" },
                                                  updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-21T11:00:00Z" },
                                                  File: {
                                                      type: "object",
                                                      nullable: true,
                                                      properties: {
                                                          id: { type: "string", format: "uuid", description: "Upload ID", example: "01947b99-cccc-7890-a1b2-c3d4e5f67890" },
                                                          objectKey: { type: "string", description: "Storage object key", example: "permanent/qr/01947b99-cccc/file.png" },
                                                          originalName: { type: "string", description: "Original file name", example: "qr-bundle.png" },
                                                          isPublic: { type: "boolean", description: "Public access flag", example: false },
                                                          url: { type: "string", format: "uri", description: "Resolved file URL (signed/public)", example: "https://storage.googleapis.com/bucket/qr-bundle.png" }
                                                      }
                                                  }
                                              }
                                          }
                                      },
                                      page: { type: "integer", description: "Current page", example: 1 },
                                      pageSize: { type: "integer", description: "Items per page", example: 10 },
                                      pageNum: { type: "integer", description: "Total pages", example: 1 }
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
        const result = await listQrBundlesUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }
}

export const qrBundleController = new QrBundleController()

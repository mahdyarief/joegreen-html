import { Request, Response } from 'express'
import { QR_BATCH_PRINT_MODE, QR_BATCH_PRINT_REQUEST_MODE, QR_LABEL_PRINT } from '../../constants/AppConstants'
import { langHelper } from '../../helpers/LangHelper'
import {
    createQrBatchUseCase,
    getQrBatchUseCase,
    getQrBatchExportFileUseCase,
    getQrBatchPrintArtifactUseCase,
    getQrBatchExportStatusUseCase,
    listQrBatchesUseCase,
    requeueQrBatchExportUseCase,
} from '../../usecases/qrBatch'
import { getStorageProvider } from '../../helpers/storage'
import config from '../../config/AllConfig'
import { buildQrBatchLabelPdfStream } from '../../helpers/QrBatchLabelPdfHelper'

export default class QrBatchController {
    /** Keep Production Planning filters in the use case so status applies before page/count. */
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'List Production Planning batches'
          #swagger.description = 'Requires inventory.qr_batch.read. Lists QR batches with item/product summary and current unique-valid-bundle Stock In progress. Normal BATCH IN remains reached after Stock Out unless undone; repeated scans count once. Excludes invalid bundles, adjustment and compensation from milestones. Original totals remain unchanged. BC status is separate. Status filtering applies before pagination and count. A genuinely empty batch is Not Started 0/0; a nonempty all-invalid batch is N/A. No request body.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = {
              in: 'query', required: false,
              description: 'One-based safe integer page; computed offset must be safe. Beyond-last pages retain the matching count.', example: 1,
              '@schema': { type: 'integer', description: 'One-based page number', nullable: false, minimum: 1, maximum: 9007199254740991, default: 1, example: 1 }
          }
          #swagger.parameters['pageSize'] = {
              in: 'query', required: false,
              description: 'Batch records per page, integer 1..100.', example: 10,
              '@schema': { type: 'integer', description: 'Batch records per page', nullable: false, minimum: 1, maximum: 100, default: 10, example: 10 }
          }
          #swagger.parameters['search'] = {
              in: 'query',
              description: 'Search by batch code, item code, or product name (partial match)',
              example: 'BATCH-2601',
              '@schema': { type: 'string', nullable: false, example: 'BATCH-2601' }
          }
          #swagger.parameters['ItemId'] = {
              in: 'query',
              description: 'Filter by Item ID',
              example: '01947b99-4444-7890-a1b2-c3d4e5f67890',
              '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-4444-7890-a1b2-c3d4e5f67890' }
          }
          #swagger.parameters['ProjectId'] = {
              in: 'query',
              description: 'Filter by Project ID',
              example: '01947b99-5555-7890-a1b2-c3d4e5f67890',
              '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-5555-7890-a1b2-c3d4e5f67890' }
          }
          #swagger.parameters['stockInStatus'] = {
              in: 'query', required: false,
              description: 'Computed Stock In status. Omit for All; invalid/empty values return 422. Not a physical bundle status or BC status.',
              example: 'PARTIAL',
              '@schema': { type: 'string', description: 'Computed Stock In milestone status', nullable: false, enum: ['NOT_STARTED', 'PARTIAL', 'FULL', 'NOT_APPLICABLE'], example: 'PARTIAL' }
          }

          #swagger.responses[200] = {
              description: 'QR batches retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object", nullable: false, description: "Production Planning success response",
                          properties: {
                              message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object", nullable: false, description: "Production Planning response data",
                                  properties: {
                                      count: { type: "integer", nullable: false, description: "Total matching records before pagination", example: 1 },
                                      records: {
                                          type: "array", nullable: false, description: "QR batches matching the current filters",
                                          items: {
                                              type: "object", nullable: false, description: "One Production Planning batch",
                                              required: ["validBundles", "invalidBundles", "stockIn"],
                                              properties: {
                                                  id: { type: "string", nullable: false, format: "uuid", description: "QR Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                                  batchCode: { type: "string", nullable: false, description: "Batch code", example: "BATCH-26010001" },
                                                  ItemId: { type: "string", nullable: false, format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                                  ProjectId: { type: "string", format: "uuid", nullable: true, description: "Project ID (optional)", example: "01947b99-5555-7890-a1b2-c3d4e5f67890" },
                                                  CreatedByAccountId: { type: "string", format: "uuid", nullable: true, description: "Account ID who created the QR batch. Null for historical rows.", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                                  totalBundles: { type: "integer", nullable: false, description: "Stored original total bundles; not reduced by invalidation", example: 5 },
                                                  totalPieces: { type: "integer", nullable: false, description: "Total pieces in batch", example: 250 },
                                                  validBundles: { type: "integer", nullable: false, minimum: 0, description: "Current actual non-invalid bundle count; denominator for Stock In", example: 4 },
                                                  invalidBundles: { type: "integer", nullable: false, minimum: 0, description: "Current actual invalid bundle count, displayed separately from original totals", example: 1 },
                                                  stockIn: { $ref: '#/components/schemas/QrBatchProgress' },
                                                  BcReleasedProdOrderLineId: { type: "string", format: "uuid", nullable: true, description: "Local BC Released Production Order Line ID mapped to this QR Batch", example: "01947b99-aa01-7890-a1b2-c3d4e5f67890" },
                                                  bcProdOrderNo: { type: "string", nullable: true, description: "BC Released Production Order No. snapshot", example: "RPO-JGP26-00001" },
                                                  bcProdOrderLineNo: { type: "integer", nullable: true, description: "BC Production Order Line No. snapshot", example: 10000 },
                                                  bcItemNo: { type: "string", nullable: true, description: "BC Item No. snapshot", example: "PS10064076003000W30" },
                                                  bcItemDescription: { type: "string", nullable: true, description: "BC Item or production line description snapshot", example: "Wall Panel 100mm" },
                                                  bcUom: { type: "string", nullable: true, description: "BC primary unit of measure snapshot", example: "M2" },
                                                  bcUom2nd: { type: "string", nullable: true, description: "BC second unit of measure snapshot", example: "PC" },
                                                  bcActualResourceCode: { type: "string", nullable: true, description: "BC Actual Resource code snapshot selected by the user", example: "RES-001" },
                                                  bcActualResourceName: { type: "string", nullable: true, description: "BC Actual Resource name snapshot", example: "Cutting Line A" },
                                                  bcProductionOrderCreateStatus: { type: "integer", nullable: true, enum: [1, 2, 3, 4], description: "BC Create Production Order status code. Null means not applicable or not requested. 1=Pending, 2=Syncing, 3=Synced, 4=Failed.", example: 2 },
                                                  bcProductionOrderCreateStatusLabel: { type: "string", nullable: true, enum: ["Pending", "Syncing", "Synced", "Failed"], description: "Human-readable BC Create Production Order status label from backend mapping. Null when status is null.", example: "Syncing" },
                                                  createdAt: { type: "string", nullable: false, format: "date-time", description: "Creation timestamp (UTC)", example: "2026-01-20T10:15:00Z" },
                                                  updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp (UTC)", example: "2026-01-21T11:00:00Z" },
                                                  CreatedByAccount: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "QR batch creator summary. Null for historical rows.",
                                                      example: { id: "01947b99-3333-7890-a1b2-c3d4e5f67890", fullName: "Warehouse Staff" },
                                                      properties: {
                                                          id: { type: "string", format: "uuid", nullable: false, description: "Creator account ID", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                                          fullName: { type: "string", nullable: false, description: "Creator full name", example: "Warehouse Staff" }
                                                      }
                                                  },
                                                  Item: {
                                                      type: "object", nullable: false, description: "Item summary",
                                                      properties: {
                                                          id: { type: "string", nullable: false, format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                                          itemCode: { type: "string", nullable: false, description: "Item code", example: "PS10064076003000W30" },
                                                          ProductMasterId: { type: "string", nullable: false, format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                          lengthMm: { type: "integer", nullable: true, description: "Item length in mm (PANEL only)", example: 3000 },
                                                          ProductMaster: {
                                                              type: "object", nullable: false, description: "Product master summary",
                                                              properties: {
                                                                  id: { type: "string", nullable: false, format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                                  category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                                                                  name: { type: "string", nullable: false, description: "Product name", example: "Panel PX 100mm" },
                                                                  displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" }
                                                              }
                                                          }
                                                      }
                                                  }
                                              }
                                          }
                                      },
                                      page: { type: "integer", nullable: false, description: "Current page", example: 1 },
                                      pageSize: { type: "integer", nullable: false, description: "Items per page", example: 10 },
                                      pageNum: { type: "integer", nullable: false, description: "Total pages", example: 1 }
                                  }
                              }
                          }
                      },
                      examples: {
                              "QR Batch List": {
                                  summary: "QR batch list response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          count: 1,
                                          records: [
                                              {
                                                  id: "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                                                  batchCode: "BATCH-26010001",
                                                  ItemId: "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                                  ProjectId: "01947b99-5555-7890-a1b2-c3d4e5f67890",
                                                  CreatedByAccountId: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                                  totalBundles: 5,
                                                  totalPieces: 250,
                                                  validBundles: 4,
                                                  invalidBundles: 1,
                                                  stockIn: { bundles: 3, status: "PARTIAL", statusLabel: "Partial" },
                                                  bcProdOrderNo: "PROD26-06419",
                                                  bcProdOrderLineNo: 10000,
                                                  bcProductionOrderCreateStatus: 3,
                                                  bcProductionOrderCreateStatusLabel: "Synced",
                                                  createdAt: "2026-01-20T10:15:00Z",
                                                  updatedAt: "2026-01-21T11:00:00Z",
                                              CreatedByAccount: {
                                                  id: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                                  fullName: "Warehouse Staff"
                                              },
                                              Item: {
                                                  id: "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                                  itemCode: "PS10064076003000W30",
                                                  ProductMasterId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                                  lengthMm: 3000,
                                                  ProductMaster: {
                                                      id: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                                      category: "PANEL",
                                                          name: "Panel PX 100mm",
                                                          displaySpecification: "100 x 64 x 7 x 600 mm (W30)"
                                                      }
                                                  }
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
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await listQrBatchesUseCase.execute(req.query)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /** Return existing batch detail with both local milestones, independently of BC status. */
    async handleRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Get Production Planning batch by ID'
          #swagger.description = 'Requires inventory.qr_batch.read. Retrieves existing batch details plus current Stock In and Stock Out unique-valid-bundle milestones. Original totals and BC metadata are unchanged. Each direction counts qualifying normal, non-undone BATCH movements once per valid bundle; IN survives later OUT and OUT survives re-IN. Adjustment and compensation do not qualify. Counters use validBundles; empty is Not Started 0/0 and nonempty all-invalid is N/A. No new query parameters or request body.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
              in: 'path', required: true, description: 'QR batch UUID',
              '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-aaa1-7890-a1b2-c3d4e5f67890' }
          }

          #swagger.responses[200] = {
              description: 'QR batch retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object", nullable: false, description: "Production Planning success response",
                          properties: {
                              message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object", nullable: false, description: "Production Planning response data",
                                  required: ["validBundles", "invalidBundles", "stockIn", "stockOut"],
                                  properties: {
                                      id: { type: "string", nullable: false, format: "uuid", description: "QR Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                      batchCode: { type: "string", nullable: false, description: "Batch code", example: "BATCH-26010001" },
                                      ItemId: { type: "string", nullable: false, format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                      ProjectId: { type: "string", format: "uuid", nullable: true, description: "Project ID (optional)", example: "01947b99-5555-7890-a1b2-c3d4e5f67890" },
                                      totalBundles: { type: "integer", nullable: false, description: "Stored original total bundles; not reduced by invalidation", example: 5 },
                                      totalPieces: { type: "integer", nullable: false, description: "Total pieces in batch", example: 250 },
                                      validBundles: { type: "integer", nullable: false, minimum: 0, description: "Current actual non-invalid bundle count; denominator for both direction counters", example: 4 },
                                      invalidBundles: { type: "integer", nullable: false, minimum: 0, description: "Current actual invalid bundle count", example: 1 },
                                      stockIn: { $ref: '#/components/schemas/QrBatchProgress' },
                                      stockOut: { $ref: '#/components/schemas/QrBatchProgress' },
                                      BcReleasedProdOrderLineId: { type: "string", format: "uuid", nullable: true, description: "Local BC Released Production Order Line ID mapped to this QR Batch", example: "01947b99-aa01-7890-a1b2-c3d4e5f67890" },
                                      bcProdOrderNo: { type: "string", nullable: true, description: "BC Released Production Order No. snapshot", example: "RPO-JGP26-00001" },
                                      bcProdOrderLineNo: { type: "integer", nullable: true, description: "BC Production Order Line No. snapshot", example: 10000 },
                                      bcItemNo: { type: "string", nullable: true, description: "BC Item No. snapshot", example: "PS10064076003000W30" },
                                      bcItemDescription: { type: "string", nullable: true, description: "BC Item or production line description snapshot", example: "Wall Panel 100mm" },
                                      bcUom: { type: "string", nullable: true, description: "BC primary unit of measure snapshot", example: "M2" },
                                      bcUom2nd: { type: "string", nullable: true, description: "BC second unit of measure snapshot", example: "PC" },
                                      bcActualResourceCode: { type: "string", nullable: true, description: "BC Actual Resource code snapshot selected by the user", example: "RES-001" },
                                      bcActualResourceName: { type: "string", nullable: true, description: "BC Actual Resource name snapshot", example: "Cutting Line A" },
                                      bcProductionOrderCreateStatus: { type: "integer", nullable: true, enum: [1, 2, 3, 4], description: "BC Create Production Order status code. Null means not applicable or not requested. 1=Pending, 2=Syncing, 3=Synced, 4=Failed.", example: 3 },
                                      bcProductionOrderCreateStatusLabel: { type: "string", nullable: true, enum: ["Pending", "Syncing", "Synced", "Failed"], description: "Human-readable BC Create Production Order status label from backend mapping. Null when status is null.", example: "Synced" },
                                      bcProdOrderEntryNo: { type: "integer", nullable: true, description: "BC Create Production Order staging entryNo returned by actJGPProdOrderEntries.", example: 990000014 },
                                      bcProdOrderDueDate: { type: "string", format: "date", nullable: true, description: "Due date sent to BC Create Production Order staging.", example: "2026-09-17" },
                                      bcProdOrderLocationCode: { type: "string", nullable: true, maxLength: 10, description: "Location code sent to BC Create Production Order staging.", example: "MAIN" },
                                      bcProductionOrderCreateError: { type: "string", nullable: true, description: "Sanitized latest BC Create Production Order failure message. Present only in detail responses.", example: "Business Central item reference was not found" },
                                      exportStatus: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "READY", "FAILED"], description: "Export status", example: "READY" },
                                      ExportUploadId: { type: "string", format: "uuid", nullable: true, description: "Export PDF upload ID", example: "01947b99-7777-7890-a1b2-c3d4e5f67890" },
                                      CreatedByAccountId: { type: "string", format: "uuid", nullable: true, description: "Account ID who created the QR batch. Null for historical rows.", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                      createdAt: { type: "string", nullable: false, format: "date-time", description: "Creation timestamp (UTC)", example: "2026-01-20T10:15:00Z" },
                                      updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp (UTC)", example: "2026-01-21T11:00:00Z" },
                                      CreatedByAccount: {
                                          type: "object",
                                          nullable: true,
                                          description: "QR batch creator summary. Null for historical rows.",
                                          example: { id: "01947b99-3333-7890-a1b2-c3d4e5f67890", fullName: "Warehouse Staff" },
                                          properties: {
                                              id: { type: "string", format: "uuid", nullable: false, description: "Creator account ID", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                              fullName: { type: "string", nullable: false, description: "Creator full name", example: "Warehouse Staff" }
                                          }
                                      },
                                      Item: {
                                          type: "object", nullable: false, description: "Item summary",
                                          properties: {
                                              id: { type: "string", nullable: false, format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                              itemCode: { type: "string", nullable: false, description: "Item code", example: "PS10064076003000W30" },
                                              ProductMasterId: { type: "string", nullable: false, format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                              lengthMm: { type: "integer", nullable: true, description: "Item length in mm (PANEL only)", example: 3000 },
                                              ProductMaster: {
                                                  type: "object", nullable: false, description: "Product master summary",
                                                  properties: {
                                                      id: { type: "string", nullable: false, format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                      category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                                                      name: { type: "string", nullable: false, description: "Product name", example: "Panel PX 100mm" },
                                                      displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" }
                                                  }
                                              }
                                          }
                                      }
                                      ,
                                      Project: {
                                          type: "object",
                                          nullable: true,
                                          description: "Project info (null if ProjectId not set)",
                                          properties: {
                                              id: { type: "string", nullable: false, format: "uuid", description: "Project ID", example: "01947b99-5555-7890-a1b2-c3d4e5f67890" },
                                              code: { type: "string", nullable: false, description: "Project code", example: "CODEZERO" },
                                              name: { type: "string", nullable: false, description: "Project name", example: "Green Residence Tower" },
                                              CustomerId: { type: "string", nullable: false, format: "uuid", description: "Customer ID", example: "01947b99-6666-7890-a1b2-c3d4e5f67890" }
                                          }
                                      }
                                  }
                              }
                          }
                      },
                      examples: {
                              "QR Batch Detail": {
                                  summary: "QR batch detail response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          id: "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                                          batchCode: "BATCH-26010001",
                                          ItemId: "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                          ProjectId: "01947b99-5555-7890-a1b2-c3d4e5f67890",
                                          totalBundles: 5,
                                          totalPieces: 250,
                                          validBundles: 4,
                                          invalidBundles: 1,
                                          stockIn: { bundles: 4, status: "FULL", statusLabel: "Full" },
                                          stockOut: { bundles: 1, status: "PARTIAL", statusLabel: "Partial" },
                                          bcProdOrderNo: "PROD26-06419",
                                          bcProdOrderLineNo: 10000,
                                          bcProductionOrderCreateStatus: 3,
                                          bcProductionOrderCreateStatusLabel: "Synced",
                                          bcProdOrderEntryNo: 990000014,
                                          bcProdOrderDueDate: "2026-09-17",
                                          bcProdOrderLocationCode: "MAIN",
                                          bcProductionOrderCreateError: null,
                                          exportStatus: "READY",
                                          ExportUploadId: "01947b99-7777-7890-a1b2-c3d4e5f67890",
                                          CreatedByAccountId: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                          createdAt: "2026-01-20T10:15:00Z",
                                          updatedAt: "2026-01-21T11:00:00Z",
                                          CreatedByAccount: {
                                              id: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                              fullName: "Warehouse Staff"
                                          },
                                          Item: {
                                              id: "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                              itemCode: "PS10064076003000W30",
                                              ProductMasterId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                              lengthMm: 3000,
                                              ProductMaster: {
                                                  id: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                                  category: "PANEL",
                                                  name: "Panel PX 100mm",
                                                  displaySpecification: "100 x 64 x 7 x 600 mm (W30)"
                                              }
                                          }
                                          ,
                                          Project: {
                                              id: "01947b99-5555-7890-a1b2-c3d4e5f67890",
                                              code: "CODEZERO",
                                              name: "Green Residence Tower",
                                              CustomerId: "01947b99-6666-7890-a1b2-c3d4e5f67890"
                                          }
                                      }
                                  }
                              }
                          }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await getQrBatchUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    async handleGetExportStatus(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Get QR batch export status'
          #swagger.description = 'Returns export status and export file reference for QR batch PDF.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }

          #swagger.responses[200] = {
              description: 'Export status retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      exportStatus: { type: "string", enum: ["PENDING", "PROCESSING", "READY", "FAILED"], description: "Export status", example: "READY" },
                                      ExportUploadId: { type: "string", format: "uuid", nullable: true, description: "Export PDF upload ID", example: "01947b99-7777-7890-a1b2-c3d4e5f67890" }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await getQrBatchExportStatusUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    async handleDownloadPdf(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Download QR batch PDF'
          #swagger.description = 'Redirects to a signed URL for batch QR PDF.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }
          #swagger.parameters['download'] = {
              in: 'query',
              type: 'boolean',
              description: 'If true, force download via Content-Disposition attachment',
              example: true
          }

          #swagger.responses[302] = { description: 'Redirect to signed URL' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const download =
            req.query.download === '1' || req.query.download === 'true'
        const { batchCode, upload } = await getQrBatchExportFileUseCase.execute(
            req.params.id
        )

        const expiresMinutes = config.env.PRESIGNED_URL_EXPIRES_MINUTES || 15
        const responseDisposition = download
            ? `attachment; filename="${batchCode}.pdf"`
            : undefined

        const storageProvider = getStorageProvider()
        const signedUrl = await storageProvider.generateSignedReadUrl({
            objectKey: upload.objectKey,
            expiresMinutes,
            responseDisposition,
        })

        res.redirect(signedUrl)
    }

    async handleGetPdfUrl(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Get QR batch PDF URL'
          #swagger.description = 'Returns a signed URL for batch QR PDF.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }

          #swagger.responses[200] = {
              description: 'Signed URL returned successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      url: { type: "string", format: "uri", description: "Signed URL", example: "https://storage.example.com/bucket/path/file.pdf?signature=..." },
                                      expiresAt: { type: "string", format: "date-time", description: "Expiry time (UTC)", example: "2026-01-20T10:30:00Z" }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const download =
            req.query.download === '1' || req.query.download === 'true'
        const { batchCode, upload } = await getQrBatchExportFileUseCase.execute(
            req.params.id
        )

        const expiresMinutes = config.env.PRESIGNED_URL_EXPIRES_MINUTES || 15
        const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000)
        const responseDisposition = download
            ? `attachment; filename="${batchCode}.pdf"`
            : undefined

        const storageProvider = getStorageProvider()
        const signedUrl = await storageProvider.generateSignedReadUrl({
            objectKey: upload.objectKey,
            expiresMinutes,
            responseDisposition,
        })

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: {
                url: signedUrl,
                expiresAt,
            },
        })
    }

    async handleStreamPdf(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Stream QR batch PDF'
          #swagger.description = 'Streams QR batch print artifact via backend. By default it returns the worker-generated PDF artifact; use mode=sync to render the 40x20mm label PDF directly from backend.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }
          #swagger.parameters['download'] = {
              in: 'query',
              type: 'boolean',
              description: 'If true, force download via Content-Disposition attachment',
              example: true
          }
          #swagger.parameters['mode'] = {
              in: 'query',
              type: 'string',
              enum: ['sync'],
              description: 'Optional testing/internal override. Send mode=sync to render the 40x20mm label PDF directly from backend; omit it to use the worker-generated artifact.',
              example: 'sync'
          }

          #swagger.responses[200] = { description: 'PDF stream' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const download =
            req.query.download === '1' || req.query.download === 'true'
        const mode =
            req.query.mode === QR_BATCH_PRINT_REQUEST_MODE.SYNC
                ? QR_BATCH_PRINT_REQUEST_MODE.SYNC
                : QR_BATCH_PRINT_REQUEST_MODE.ARTIFACT

        // Step 1: default to the worker-generated artifact, unless sync mode is explicitly requested.
        const artifact = await getQrBatchPrintArtifactUseCase.execute(req.params.id, mode)
        const disposition = download ? 'attachment' : 'inline'

        res.setHeader('Content-Type', 'application/pdf')

        if (artifact.mode === QR_BATCH_PRINT_MODE.LABEL_PDF) {
            // Step 2A: explicit sync mode -> build 40x20mm label PDF on demand in backend.
            const filename = `${artifact.batchCode}${QR_LABEL_PRINT.FILE_SUFFIX}.pdf`
            const fileStream = buildQrBatchLabelPdfStream({
                batchCode: artifact.batchCode,
                bundles: artifact.bundles,
            })

            res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`)

            fileStream
                .on('error', () => {
                    if (!res.headersSent) res.sendStatus(500)
                })
                .pipe(res)

            return
        }

        // Step 2B: default path -> stream the existing worker-generated artifact.
        const objectKey = artifact.upload.objectKey
        const filename = `${artifact.batchCode}.pdf`
        const storageProvider = getStorageProvider()
        const fileStream = await storageProvider.createReadStream(objectKey)

        res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`)

        fileStream
            .on('error', () => {
                if (!res.headersSent) res.sendStatus(404)
            })
            .pipe(res)
    }

    async handleRequeueExport(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Requeue QR batch export'
          #swagger.description = 'Re-enqueue QR batch export job by batch ID.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }

          #swagger.responses[200] = {
              description: 'Export job requeued',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data updated successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "string", format: "uuid" },
                                      exportStatus: { type: "string", enum: ["PENDING"] }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await requeueQrBatchExportUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }

    async handleCreate(req: Request, res: Response) {
        /*
          #swagger.tags = ['QrBatch']
          #swagger.summary = 'Create QR batch'
          #swagger.description = 'Creates a QR batch and its bundles. For Item length at least 500 mm, each bundle quantity must not exceed the Product Master thickness cap: 75mm=8, 90mm=6, 100mm=6, 125mm=5, 150mm=4, 200mm=3. For a valid Item length below 500 mm, no thickness-specific cap applies. Exactly 500 mm is capped. The direct path uses requested lengthMm; the matched BC line path uses the locally mapped Item lengthMm. Other thicknesses have no special cap; the generic quantity range 1..65535 and product-specific length validation still apply. When BC Create Production Order from QR is enabled, submit actualResourceCode so the QR Batch stores the BC Actual Resource snapshot for later Production Entry. For the old BC Released Production Order mapping path, submit BcReleasedProdOrderLineId and actualResourceCode together.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["bundles"],
                          properties: {
                              ProductMasterId: {
                                  type: "string",
                                  format: "uuid",
                                  nullable: true,
                                  description: "Product Master ID (must be PUBLISHED). Optional when BcReleasedProdOrderLineId is provided because the Product Master is derived from the matched BC line.",
                                  example: "01947b99-1111-7890-a1b2-c3d4e5f67890"
                              },
                              lengthMm: {
                                  type: "integer",
                                  nullable: true,
                                  description: "[PANEL only] Panel length in mm. Required for non-BC PANEL path; derived from the matched BC line when BcReleasedProdOrderLineId is provided.",
                                  example: 3000
                              },
                              ProjectId: {
                                  type: "string",
                                  format: "uuid",
                                  nullable: true,
                                  description: "Project ID (optional). Must be ACTIVE if provided.",
                                  example: "01947b99-5555-7890-a1b2-c3d4e5f67890"
                              },
                              BcReleasedProdOrderLineId: {
                                  type: "string",
                                  format: "uuid",
                                  nullable: true,
                                  description: "Local BC Released Production Order Line ID selected for the old Production Output mapping path. When provided, actualResourceCode is also required. Not required for Generate QR -> BC Create Production Order.",
                                  example: "01947b99-aa01-7890-a1b2-c3d4e5f67890"
                              },
                              actualResourceCode: {
                                  type: "string",
                                  nullable: true,
                                  description: "BC Resource No. selected by the user as BC Actual Resource Code. Required when BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true, and required together with BcReleasedProdOrderLineId for the old BC Released Production Order mapping path.",
                                  example: "M2-20"
                              },
                              bcProdOrderDueDate: {
                                  type: "string",
                                  format: "date",
                                  nullable: true,
                                  description: "Due date for Generate QR -> BC Create Production Order. Required only when BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true.",
                                  example: "2026-09-17"
                              },
                              bundles: {
                                  type: "array",
                                  minItems: 1,
                                  description: "Bundle configuration list. For Item length at least 500 mm, the thickness-specific maximum is validated per bundle and may be lower than the generic quantity maximum.",
                                  items: {
                                      type: "object",
                                      required: ["index", "qty"],
                                      properties: {
                                          index: {
                                              type: "integer",
                                              minimum: 1,
                                              maximum: 9999,
                                              description: "Bundle index (unique, 1..9999) used in bundle code suffix",
                                              example: 1
                                          },
                                          qty: {
                                              type: "integer",
                                              minimum: 1,
                                              maximum: 65535,
                                              description: "Pieces per bundle (1..65535), further limited by Product Master thickness when configured and Item length is at least 500 mm",
                                              example: 6
                                          }
                                      }
                                  },
                                  example: [
                                      { "index": 1, "qty": 6 },
                                      { "index": 2, "qty": 5 }
                                  ]
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[201] = {
              description: 'QR batch created successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data created successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "string", format: "uuid", description: "QR Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                      batchCode: { type: "string", description: "Batch code", example: "BATCH-26010001" },
                                      ItemId: { type: "string", format: "uuid", description: "Generated Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                      totalBundles: { type: "integer", description: "Total bundles in this batch", example: 2 },
                                      totalPieces: { type: "integer", description: "Total pieces in this batch", example: 11 },
                                      BcReleasedProdOrderLineId: { type: "string", format: "uuid", nullable: true, description: "Local BC Released Production Order Line ID stored on the QR Batch", example: "01947b99-aa01-7890-a1b2-c3d4e5f67890" },
                                      bcProdOrderNo: { type: "string", nullable: true, description: "BC Released Production Order No. snapshot", example: "RPO-JGP26-00001" },
                                      bcProdOrderLineNo: { type: "integer", nullable: true, description: "BC Production Order Line No. snapshot", example: 10000 },
                                      bcItemNo: { type: "string", nullable: true, description: "BC Item No. snapshot", example: "PS10064076003000W30" },
                                      bcItemDescription: { type: "string", nullable: true, description: "BC Item or production line description snapshot", example: "Wall Panel 100mm" },
                                      bcUom: { type: "string", nullable: true, description: "BC primary unit of measure snapshot used for Production Entry outputQuantity", example: "M2" },
                                      bcUom2nd: { type: "string", nullable: true, description: "BC second unit of measure snapshot used for local PCS quantity", example: "PC" },
                                      bcActualResourceCode: { type: "string", nullable: true, description: "BC Actual Resource code snapshot selected by the user", example: "RES-001" },
                                      bcActualResourceName: { type: "string", nullable: true, description: "BC Actual Resource name snapshot", example: "Cutting Line A" },
                                      bcProductionOrderCreateStatus: { type: "integer", nullable: true, enum: [1, 2, 3, 4], description: "BC Create Production Order status code. Null means not applicable or not requested. 1=Pending, 2=Syncing, 3=Synced, 4=Failed.", example: 1 },
                                      bcProductionOrderCreateStatusLabel: { type: "string", nullable: true, enum: ["Pending", "Syncing", "Synced", "Failed"], description: "Human-readable BC Create Production Order status label from backend mapping. Null when status is null.", example: "Pending" }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[400] = {
              description: 'Business rule violation, including a bundle quantity above the Product Master thickness cap when Item length is at least 500 mm',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["message"],
                          properties: {
                              message: { type: "string", description: "Localized business error identifying the first offending bundle and its allowed maximum", example: "Bundle 1 exceeds the maximum of 6 pieces for 100 mm thickness" }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const userActive = res.locals.userActive
        const result = await createQrBatchUseCase.execute(req.body, userActive.id)

        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }
}

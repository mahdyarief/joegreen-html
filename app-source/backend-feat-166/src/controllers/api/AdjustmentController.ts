import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
    createAdjustmentUseCase,
    getAdjustmentUseCase,
    listAdjustmentsUseCase,
} from '../../usecases/adjustment'

export default class AdjustmentController {
    /**
     * List adjustment records for the Adjustment menu.
     */
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['Adjustment']
          #swagger.summary = 'List adjustment records'
          #swagger.description = 'Get paginated adjustment records. The response shape matches the existing adjustment list UI.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['searchNewItemCode'] = {
              in: 'query',
              type: 'string',
              nullable: true,
              description: 'Prefix search for new item code.',
              example: 'PC20064'
          }
          #swagger.parameters['searchSourceItemCode'] = {
              in: 'query',
              type: 'string',
              nullable: true,
              description: 'Prefix search for source item code.',
              example: 'PC20064'
          }

          #swagger.responses[200] = {
              description: 'Adjustment records retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: {
                                  type: "string",
                                  nullable: false,
                                  description: "Success message",
                                  example: "Data retrieved successfully"
                              },
                              data: {
                                  type: "object",
                                  nullable: false,
                                  description: "Paginated adjustment list payload",
                                  properties: {
                                      count: {
                                          type: "integer",
                                          nullable: false,
                                          description: "Total adjustment records matching the current filters",
                                          example: 2
                                      },
                                      records: {
                                          type: "array",
                                          nullable: false,
                                          description: "Adjustment records for the current page",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: {
                                                      type: "string",
                                                      format: "uuid",
                                                      nullable: false,
                                                      description: "Adjustment ID used to open the detail page",
                                                      example: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
                                                  },
                                                  code: {
                                                      type: "string",
                                                      nullable: false,
                                                      description: "Human-readable adjustment code",
                                                      example: "RPK-2604-0001"
                                                  },
                                                  CreatedByAccountId: {
                                                      type: "string",
                                                      format: "uuid",
                                                      nullable: false,
                                                      description: "Account ID that created the adjustment",
                                                      example: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001"
                                                  },
                                                  CreatedByAccount: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "Adjustment creator summary",
                                                      properties: {
                                                          id: { type: "string", format: "uuid", nullable: false, description: "Creator account ID", example: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001" },
                                                          fullName: { type: "string", nullable: false, description: "Creator full name", example: "Warehouse Staff" }
                                                      }
                                                  },
                                                  createdAt: {
                                                      type: "string",
                                                      format: "date-time",
                                                      nullable: false,
                                                      description: "Adjustment creation timestamp in UTC",
                                                      example: "2026-04-13T08:15:00.000Z"
                                                  },
                                                  newItemCodes: {
                                                      type: "array",
                                                      nullable: false,
                                                      description: "Distinct output item codes generated by this adjustment. Empty for crushing-only adjustments.",
                                                      items: {
                                                          type: "string",
                                                          nullable: false,
                                                          description: "Output item code",
                                                          example: "PC20064146002700W60"
                                                      },
                                                      example: ["PC20064146002700W60", "XS10064076003200W45"]
                                                  },
                                                  newBatchCodes: {
                                                      type: "array",
                                                      nullable: false,
                                                      description: "Distinct output QR batch codes generated by this adjustment. Empty for crushing-only adjustments.",
                                                      items: {
                                                          type: "string",
                                                          nullable: false,
                                                          description: "Output QR batch code",
                                                          example: "BATCH-26040011"
                                                      },
                                                      example: ["BATCH-26040011", "BATCH-26040012"]
                                                  },
                                                  sourceItemCodes: {
                                                      type: "array",
                                                      nullable: false,
                                                      description: "Distinct source item codes consumed by this adjustment",
                                                      items: {
                                                          type: "string",
                                                          nullable: false,
                                                          description: "Source item code",
                                                          example: "PC20064146002700W60"
                                                      },
                                                      example: ["PC20064146002700W60"]
                                                  }
                                              }
                                          }
                                      },
                                      page: {
                                          type: "integer",
                                          nullable: false,
                                          description: "Current page number",
                                          example: 1
                                      },
                                      pageSize: {
                                          type: "integer",
                                          nullable: false,
                                          description: "Maximum records returned per page",
                                          example: 10
                                      },
                                      pageNum: {
                                          type: "integer",
                                          nullable: false,
                                          description: "Total available pages",
                                          example: 1
                                      }
                                  }
                              }
                          }
                      },
                      examples: {
                          "Mixed Adjustment List": {
                              summary: "List response with repacking and recutting outputs",
                              value: {
                                  message: "Data retrieved successfully",
                                  data: {
                                      count: 1,
                                      records: [
                                          {
                                              id: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
                                              code: "RPK-2604-0001",
                                              CreatedByAccountId: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001",
                                              CreatedByAccount: { id: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001", fullName: "Warehouse Staff" },
                                              createdAt: "2026-04-13T08:15:00.000Z",
                                              newItemCodes: ["PC20064146002700W60", "XS10064076003200W45"],
                                              newBatchCodes: ["BATCH-26040011", "BATCH-26040012"],
                                              sourceItemCodes: ["PC20064146002700W60"]
                                          }
                                      ],
                                      page: 1,
                                      pageSize: 10,
                                      pageNum: 1
                                  }
                              }
                          },
                          "Crushing Only List": {
                              summary: "List response for crushing-only adjustment",
                              value: {
                                  message: "Data retrieved successfully",
                                  data: {
                                      count: 1,
                                      records: [
                                          {
                                              id: "0195b2f3-11a5-7ac8-9f9d-13d6b0e54602",
                                              code: "RPK-2604-0002",
                                              CreatedByAccountId: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001",
                                              CreatedByAccount: { id: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001", fullName: "Warehouse Staff" },
                                              createdAt: "2026-04-13T09:00:00.000Z",
                                              newItemCodes: [],
                                              newBatchCodes: [],
                                              sourceItemCodes: ["PC20064146002700W60"]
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
        const result = await listAdjustmentsUseCase.execute(req.query)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * Get one adjustment detail payload.
     */
    async handleRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['Adjustment']
          #swagger.summary = 'Get adjustment detail by ID'
          #swagger.description = 'Get one group-aware adjustment detail payload for the new Adjustment detail page.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
              in: 'path',
              required: true,
              type: 'string',
              format: 'uuid',
              nullable: false,
              description: 'Adjustment ID',
              example: '0195b2f3-0b90-7ac8-9f9d-13d6b0e54601'
          }

          #swagger.responses[200] = {
              description: 'Adjustment detail retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", nullable: false, description: "Success message", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  nullable: false,
                                  description: "Adjustment detail payload shaped for the detail page UI",
                                  properties: {
                                      id: { type: "string", format: "uuid", nullable: false, description: "Adjustment ID", example: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601" },
                                      code: { type: "string", nullable: false, description: "Human-readable adjustment code", example: "RPK-2604-0001" },
                                      CreatedByAccountId: { type: "string", format: "uuid", nullable: false, description: "Account ID that created the adjustment", example: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001" },
                                      CreatedByAccount: {
                                          type: "object",
                                          nullable: true,
                                          description: "Adjustment creator summary",
                                          properties: {
                                              id: { type: "string", format: "uuid", nullable: false, description: "Creator account ID", example: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001" },
                                              fullName: { type: "string", nullable: false, description: "Creator full name", example: "Warehouse Staff" }
                                          }
                                      },
                                      createdAt: { type: "string", format: "date-time", nullable: false, description: "Adjustment creation timestamp in UTC", example: "2026-04-13T08:15:00.000Z" },
                                      summary: {
                                          type: "object",
                                          nullable: false,
                                          description: "Top-level bundle count summary for the Total Bundle card",
                                          properties: {
                                              sourceBundleCount: { type: "integer", nullable: false, description: "Total source bundles consumed by this adjustment", example: 3 },
                                              resultBundleCount: { type: "integer", nullable: false, description: "Total generated result bundles", example: 5 }
                                          }
                                      },
                                      groups: {
                                          type: "array",
                                          nullable: false,
                                          description: "Item groups shown in the Item Group section",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "integer", nullable: false, description: "Repacking group row ID", example: 12 },
                                                  groupNo: { type: "integer", nullable: false, description: "Display order within the adjustment", example: 1 },
                                                  ProductMasterId: { type: "string", format: "uuid", nullable: false, description: "Product master ID for the source item group", example: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111" },
                                                  sourceItem: {
                                                      type: "object",
                                                      nullable: false,
                                                      description: "Source item snapshot for the group header",
                                                      properties: {
                                                          id: { type: "string", format: "uuid", nullable: false, description: "Source item ID", example: "0195b2f3-8b11-7ac8-9f9d-13d6b0e54001" },
                                                          itemCode: { type: "string", nullable: false, description: "Source item code", example: "PC20064146002700W60" },
                                                          lengthMm: { type: "integer", nullable: false, description: "Source item length in millimeters", example: 2700 },
                                                          name: { type: "string", nullable: false, description: "Source item display name", example: "Panel Dinding PC200" },
                                                          displaySpecification: { type: "string", nullable: true, description: "Source item display specification", example: "200 x 64 x 2700 mm" }
                                                      }
                                                  },
                                                  summary: {
                                                      type: "object",
                                                      nullable: false,
                                                      description: "Group totals used by Before, After, Length, and off-cut UI labels",
                                                      properties: {
                                                          sourceBundleCount: { type: "integer", nullable: false, description: "Source bundle count in this group", example: 2 },
                                                          resultBundleCount: { type: "integer", nullable: false, description: "Generated bundle count in this group", example: 3 },
                                                          sourceTotalPieces: { type: "integer", nullable: false, description: "Before pieces count", example: 10 },
                                                          resultTotalPieces: { type: "integer", nullable: false, description: "After pieces count", example: 10 },
                                                          sourceTotalLengthMm: { type: "integer", nullable: false, description: "Total available source length in millimeters", example: 27000 },
                                                          resultUsedLengthMm: { type: "integer", nullable: false, description: "Total output length used in millimeters", example: 27000 },
                                                          offcutLengthMm: { type: "integer", nullable: false, description: "Unused off-cut length in millimeters", example: 0 }
                                                      }
                                                  },
                                                  sourceBundles: {
                                                      type: "array",
                                                      nullable: false,
                                                      description: "Source bundle cards shown on the left side of each group",
                                                      items: {
                                                          type: "object",
                                                          properties: {
                                                              rowId: { type: "integer", nullable: false, description: "Source bundle snapshot row ID", example: 31 },
                                                              QrBundleId: { type: "string", format: "uuid", nullable: false, description: "Original source QR bundle ID", example: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620" },
                                                              bundleCode: { type: "string", nullable: false, description: "Source bundle code snapshot", example: "BATCH-26020001-B0001" },
                                                              batchCode: { type: "string", nullable: false, description: "Source QR batch code snapshot", example: "BATCH-26020001" },
                                                              piecesCount: { type: "integer", nullable: false, description: "Pieces inside the source bundle", example: 5 },
                                                              totalLengthMm: { type: "integer", nullable: false, description: "Source bundle total length in millimeters", example: 13500 },
                                                              previousStatus: { type: "string", enum: ["QR_GENERATED", "IN_STOCK"], nullable: false, description: "Source bundle status before adjustment", example: "IN_STOCK" },
                                                              isStockDeducted: { type: "boolean", nullable: false, description: "Whether this source bundle deducted stock", example: true }
                                                          }
                                                      }
                                                  },
                                                  resultConfigs: {
                                                      type: "array",
                                                      nullable: false,
                                                      description: "Right-side result configuration cards. One item equals one UI card grouped by output item, length, and pieces count.",
                                                      items: {
                                                          type: "object",
                                                          properties: {
                                                              resultBatchId: { type: "integer", nullable: false, description: "Result batch snapshot row ID", example: 41 },
                                                              QrBatchId: { type: "string", format: "uuid", nullable: false, description: "Generated QR batch ID", example: "0195b2f3-7c33-7ac8-9f9d-13d6b0e54701" },
                                                              batchCode: { type: "string", nullable: false, description: "Generated QR batch code", example: "BATCH-26040011" },
                                                              ItemId: { type: "string", format: "uuid", nullable: false, description: "Generated or reused output item ID", example: "0195b2f3-8b11-7ac8-9f9d-13d6b0e54002" },
                                                              itemCode: { type: "string", nullable: false, description: "Output item code", example: "PC20064146002700W60" },
                                                              lengthMm: { type: "integer", nullable: false, description: "Output item length in millimeters", example: 2700 },
                                                              classification: { type: "string", enum: ["REPACKING", "RECUTTING"], nullable: false, description: "Business classification for this result", example: "REPACKING" },
                                                              qty: { type: "integer", nullable: false, description: "Number of generated bundles with this pieces count", example: 2 },
                                                              piecesCount: { type: "integer", nullable: false, description: "Pieces per generated bundle in this config", example: 4 },
                                                              totalPieces: { type: "integer", nullable: false, description: "Total pieces generated by this config", example: 8 },
                                                              totalLengthMm: { type: "integer", nullable: false, description: "Total output length represented by this config", example: 21600 },
                                                              bundles: {
                                                                  type: "array",
                                                                  nullable: false,
                                                                  description: "Generated bundle labels displayed inside this config card",
                                                                  items: {
                                                                      type: "object",
                                                                      properties: {
                                                                          id: { type: "string", format: "uuid", nullable: false, description: "Generated QR bundle ID", example: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54801" },
                                                                          bundleCode: { type: "string", nullable: false, description: "Generated QR bundle code", example: "PC20064146002700W60-003" }
                                                                      }
                                                                  }
                                                              }
                                                          }
                                                      }
                                                  }
                                              }
                                          }
                                      },
                                      generatedBundles: {
                                          type: "array",
                                          nullable: false,
                                          description: "Generated QR cards shown in the Generate Bundle QR Code section",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "string", format: "uuid", nullable: false, description: "Generated QR bundle ID", example: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54801" },
                                                  bundleCode: { type: "string", nullable: false, description: "Generated QR bundle code", example: "PC20064146002700W60-003" },
                                                  QrBatchId: { type: "string", format: "uuid", nullable: false, description: "Generated QR batch ID", example: "0195b2f3-7c33-7ac8-9f9d-13d6b0e54701" },
                                                  batchCode: { type: "string", nullable: false, description: "Generated QR batch code", example: "BATCH-26040011" },
                                                  piecesCount: { type: "integer", nullable: false, description: "Pieces inside the generated bundle", example: 4 },
                                                  status: { type: "string", enum: ["QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID"], nullable: false, description: "Generated bundle status", example: "QR_GENERATED" },
                                                  createdAt: { type: "string", format: "date-time", nullable: false, description: "Generated QR bundle creation timestamp", example: "2026-04-13T08:16:00.000Z" },
                                                  File: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "QR file metadata for the generated bundle, null while QR export is still pending",
                                                      properties: {
                                                          id: { type: "string", format: "uuid", nullable: false, description: "File ID", example: "0195b2f3-aa01-7ac8-9f9d-13d6b0e54911" },
                                                          objectKey: { type: "string", nullable: false, description: "Storage object key", example: "qr-bundles/PC20064146002700W60-003.pdf" },
                                                          originalName: { type: "string", nullable: false, description: "Original generated file name", example: "PC20064146002700W60-003.pdf" },
                                                          isPublic: { type: "boolean", nullable: false, description: "Whether the file is publicly accessible", example: false },
                                                          url: { type: "string", format: "uri", nullable: false, description: "Resolved file URL", example: "https://storage.example.com/qr-bundles/PC20064146002700W60-003.pdf" }
                                                      }
                                                  }
                                              }
                                          }
                                      }
                                  }
                              }
                          }
                      },
                      examples: {
                          "Adjustment Detail": {
                              summary: "Detail response matching the adjustment detail UI",
                              value: {
                                  message: "Data retrieved successfully",
                                  data: {
                                      id: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
                                      code: "RPK-2604-0001",
                                      CreatedByAccountId: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001",
                                      CreatedByAccount: { id: "0195b2f3-1234-7ac8-9f9d-13d6b0e54001", fullName: "Warehouse Staff" },
                                      createdAt: "2026-04-13T08:15:00.000Z",
                                      summary: { sourceBundleCount: 2, resultBundleCount: 3 },
                                      groups: [
                                          {
                                              id: 12,
                                              groupNo: 1,
                                              ProductMasterId: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
                                              sourceItem: {
                                                  id: "0195b2f3-8b11-7ac8-9f9d-13d6b0e54001",
                                                  itemCode: "PC20064146002700W60",
                                                  lengthMm: 2700,
                                                  name: "Panel Dinding PC200",
                                                  displaySpecification: "200 x 64 x 2700 mm"
                                              },
                                              summary: {
                                                  sourceBundleCount: 2,
                                                  resultBundleCount: 3,
                                                  sourceTotalPieces: 10,
                                                  resultTotalPieces: 10,
                                                  sourceTotalLengthMm: 27000,
                                                  resultUsedLengthMm: 27000,
                                                  offcutLengthMm: 0
                                              },
                                              sourceBundles: [
                                                  {
                                                      rowId: 31,
                                                      QrBundleId: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620",
                                                      bundleCode: "BATCH-26020001-B0001",
                                                      batchCode: "BATCH-26020001",
                                                      piecesCount: 5,
                                                      totalLengthMm: 13500,
                                                      previousStatus: "IN_STOCK",
                                                      isStockDeducted: true
                                                  }
                                              ],
                                              resultConfigs: [
                                                  {
                                                      resultBatchId: 41,
                                                      QrBatchId: "0195b2f3-7c33-7ac8-9f9d-13d6b0e54701",
                                                      batchCode: "BATCH-26040011",
                                                      ItemId: "0195b2f3-8b11-7ac8-9f9d-13d6b0e54002",
                                                      itemCode: "PC20064146002700W60",
                                                      lengthMm: 2700,
                                                      classification: "REPACKING",
                                                      qty: 2,
                                                      piecesCount: 4,
                                                      totalPieces: 8,
                                                      totalLengthMm: 21600,
                                                      bundles: [
                                                          { id: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54801", bundleCode: "PC20064146002700W60-003" },
                                                          { id: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54802", bundleCode: "PC20064146002700W60-004" }
                                                      ]
                                                  }
                                              ]
                                          }
                                      ],
                                      generatedBundles: [
                                          {
                                              id: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54801",
                                              bundleCode: "PC20064146002700W60-003",
                                              QrBatchId: "0195b2f3-7c33-7ac8-9f9d-13d6b0e54701",
                                              batchCode: "BATCH-26040011",
                                              piecesCount: 4,
                                              status: "QR_GENERATED",
                                              createdAt: "2026-04-13T08:16:00.000Z",
                                              File: null
                                          }
                                      ]
                                  }
                              }
                          }
                      }
                  }
              }
          }          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await getAdjustmentUseCase.execute(req.params)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * Handle adjustment creation.
     */
    async handleCreate(req: Request, res: Response) {
        /*
          #swagger.tags = ['Adjustment']
          #swagger.summary = 'Create adjustment'
          #swagger.description = 'Create one group-aware adjustment transaction. Created OUT movements receive permanent codes internally; adjustment request and response shapes remain unchanged. Adjustment movements are not undo-enabled.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["groups"],
                          properties: {
                              groups: {
                                  type: "array",
                                  nullable: false,
                                  description: "Adjustment groups. Each group represents scanned source bundles with the same product master, source item, and source length.",
                                  items: {
                                      type: "object",
                                      required: ["ProductMasterId", "sourceLengthMm", "sourceBundleIds"],
                                      properties: {
                                          ProductMasterId: {
                                              type: "string",
                                              format: "uuid",
                                              nullable: false,
                                              description: "Product master ID selected from the scanned source item. Backend validates this value against every source bundle in the group.",
                                              example: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111"
                                          },
                                          sourceLengthMm: {
                                              type: "integer",
                                              nullable: false,
                                              description: "Source item length in millimeters selected from the scanned source item. Backend validates this value against every source bundle in the group.",
                                              example: 2700
                                          },
                                          sourceBundleIds: {
                                              type: "array",
                                              nullable: false,
                                              description: "Source QR bundle IDs scanned by the user. A source bundle can appear only once in the whole request.",
                                              items: {
                                                  type: "string",
                                                  format: "uuid",
                                                  nullable: false,
                                                  description: "Source QR bundle ID",
                                                  example: "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620"
                                              },
                                              example: [
                                                  "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620",
                                                  "0195b2f3-4a22-7ac8-9f9d-13d6b0e54621"
                                              ]
                                          },
                                          results: {
                                              type: "array",
                                              nullable: true,
                                              default: [],
                                              description: "Output plan grouped by result length. Empty or null means the scanned source bundles are crushed and no new QR batch is generated.",
                                              items: {
                                                  type: "object",
                                                  required: ["lengthMm", "bundles"],
                                                  properties: {
                                                      lengthMm: {
                                                          type: "integer",
                                                          nullable: false,
                                                          description: "Output panel length in millimeters. Same as sourceLengthMm means repacking; different from sourceLengthMm means recutting.",
                                                          example: 2000
                                                      },
                                                      bundles: {
                                                          type: "array",
                                                          nullable: false,
                                                          description: "Generated bundle configuration for this output length.",
                                                          items: {
                                                              type: "object",
                                                              required: ["qty", "piecesCount"],
                                                              properties: {
                                                                  qty: {
                                                                      type: "integer",
                                                                      nullable: false,
                                                                      description: "Number of generated bundles for this bundle configuration row.",
                                                                      example: 2
                                                                  },
                                                                  piecesCount: {
                                                                      type: "integer",
                                                                      nullable: false,
                                                                      description: "Number of panel pieces inside each generated bundle.",
                                                                      example: 4
                                                                  }
                                                              }
                                                          },
                                                          example: [
                                                              { qty: 2, piecesCount: 4 },
                                                              { qty: 1, piecesCount: 2 }
                                                          ]
                                                      }
                                                  }
                                              }
                                          }
                                      }
                                  }
                              }
                          }
                      },
                      examples: {
                          "Repacking": {
                              summary: "Create repacking adjustment",
                              description: "Output length equals source length, so the generated batch is classified as REPACKING.",
                              value: {
                                  groups: [
                                      {
                                          ProductMasterId: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
                                          sourceLengthMm: 2700,
                                          sourceBundleIds: [
                                              "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620",
                                              "0195b2f3-4a22-7ac8-9f9d-13d6b0e54621"
                                          ],
                                          results: [
                                              {
                                                  lengthMm: 2700,
                                                  bundles: [
                                                      { qty: 2, piecesCount: 4 }
                                                  ]
                                              }
                                          ]
                                      }
                                  ]
                              }
                          },
                          "Recutting": {
                              summary: "Create recutting adjustment",
                              description: "Output length differs from source length. Total output length must be allocatable from the scanned source pieces.",
                              value: {
                                  groups: [
                                      {
                                          ProductMasterId: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
                                          sourceLengthMm: 2700,
                                          sourceBundleIds: [
                                              "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620",
                                              "0195b2f3-4a22-7ac8-9f9d-13d6b0e54621"
                                          ],
                                          results: [
                                              {
                                                  lengthMm: 2000,
                                                  bundles: [
                                                      { qty: 2, piecesCount: 4 }
                                                  ]
                                              },
                                              {
                                                  lengthMm: 700,
                                                  bundles: [
                                                      { qty: 2, piecesCount: 4 }
                                                  ]
                                              }
                                          ]
                                      }
                                  ]
                              }
                          },
                          "Crushing Only": {
                              summary: "Create crushing-only adjustment",
                              description: "No result rows are sent, so all scanned source bundles are consumed as crushing and no new QR batch is generated.",
                              value: {
                                  groups: [
                                      {
                                          ProductMasterId: "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
                                          sourceLengthMm: 2700,
                                          sourceBundleIds: [
                                              "0195b2f3-4a22-7ac8-9f9d-13d6b0e54620"
                                          ],
                                          results: []
                                      }
                                  ]
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[201] = {
              description: 'Adjustment created successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: {
                                  type: "string",
                                  nullable: false,
                                  description: "Success message",
                                  example: "Data created successfully"
                              },
                              data: {
                                  type: "object",
                                  nullable: false,
                                  description: "Created adjustment identity",
                                  properties: {
                                      id: {
                                          type: "string",
                                          format: "uuid",
                                          nullable: false,
                                          description: "Created adjustment ID",
                                          example: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
                                      },
                                      code: {
                                          type: "string",
                                          nullable: false,
                                          description: "Generated adjustment code",
                                          example: "RPK-2604-0001"
                                      }
                                  }
                              }
                          }
                      },
                      examples: {
                          "Created": {
                              summary: "Created adjustment response",
                              value: {
                                  message: "Data created successfully",
                                  data: {
                                      id: "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
                                      code: "RPK-2604-0001"
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[400] = { $ref: '#/components/responses/400' }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const userActive = res.locals.userActive

        const result = await createAdjustmentUseCase.execute({
            data: req.body,
            CreatedByAccountId: userActive.id,
        })

        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }
}

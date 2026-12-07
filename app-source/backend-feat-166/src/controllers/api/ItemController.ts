import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getItemUseCase, listItemsUseCase } from '../../usecases/item'

export default class ItemController {
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['Item']
          #swagger.summary = 'List items'
          #swagger.description = 'Get paginated list of items with product master summary and total area.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['search'] = {
              in: 'query',
              type: 'string',
              description: 'Search by item code (partial match)',
              example: 'PS100'
          }
          #swagger.parameters['category'] = {
              in: 'query',
              type: 'string',
              enum: ['PANEL', 'ACCESSORY'],
              description: 'Filter by product category',
              example: 'PANEL'
          }
          #swagger.parameters['lowStockOnly'] = {
              in: 'query',
              type: 'boolean',
              description: 'Return only items with stock below low-stock threshold',
              example: true
          }

          #swagger.responses[200] = {
              description: 'Items retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  properties: {
                                      count: { type: "integer", description: "Total records", example: 2 },
                                      records: {
                                          type: "array",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "string", format: "uuid", description: "Item ID", example: "01947b99-1234-7890-a1b2-c3d4e5f67890" },
                                                  ProductMasterId: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                  itemCode: { type: "string", description: "Item code", example: "PS10064076003000W30" },
                                                  lengthMm: { type: "integer", nullable: true, description: "Fixed item length in mm (null for accessories)", example: 3000 },
                                                  stockPcs: { type: "integer", description: "Cached stock pcs", example: 2 },
                                                  totalAreaM2: { type: "number", nullable: true, description: "Total area in m² (panel only)", example: 3.6 },
                                                  createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-01-20T10:15:00Z" },
                                                  updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-21T11:00:00Z" },
                                                  ProductMaster: {
                                                      type: "object",
                                                      properties: {
                                                          id: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                          category: { type: "string", enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                                                          name: { type: "string", description: "Product name", example: "Panel PX 100mm" },
                                                          unitOfMeasure: { type: "string", nullable: true, description: "Unit of measure", example: "PC" },
                                                          displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                                                          widthMm: { type: "integer", nullable: true, description: "Panel width in mm (PANEL only)", example: 600 },
                                                          unitWeightKg: { type: "number", nullable: true, description: "Unit weight in kg (ACCESSORY only)", example: 0.5 }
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
                          },
                          examples: {
                              "Items List": {
                                  summary: "Items list response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          count: 2,
                                          records: [
                                              {
                                                  id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                                  ProductMasterId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                                  itemCode: "PS10064076003000W30",
                                                  lengthMm: 3000,
                                                  stockPcs: 2,
                                                  totalAreaM2: 3.6,
                                                  createdAt: "2026-01-20T10:15:00Z",
                                                  updatedAt: "2026-01-21T11:00:00Z",
                                                  ProductMaster: {
                                                      id: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                                      category: "PANEL",
                                                      name: "Panel PX 100mm",
                                                      unitOfMeasure: "PC",
                                                      displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
                                                      widthMm: 600,
                                                      unitWeightKg: null
                                                  }
                                              },
                                              {
                                                  id: "01947b99-2222-7890-a1b2-c3d4e5f67890",
                                                  ProductMasterId: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                                  itemCode: "20000001",
                                                  lengthMm: null,
                                                  stockPcs: 10,
                                                  totalAreaM2: null,
                                                  createdAt: "2026-01-18T09:00:00Z",
                                                  updatedAt: null,
                                                  ProductMaster: {
                                                      id: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                                      category: "ACCESSORY",
                                                      name: "Fixing Bolt M8",
                                                      unitOfMeasure: "BOX",
                                                      displaySpecification: "100pcs / Box",
                                                      widthMm: null,
                                                      unitWeightKg: 0.5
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
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await listItemsUseCase.execute(req.query)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    async handleRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['Item']
          #swagger.summary = 'Get item by ID'
          #swagger.description = 'Retrieves a single item with product master details and computed total area.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }

          #swagger.responses[200] = {
              description: 'Item retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "string", format: "uuid", description: "Item ID", example: "01947b99-1234-7890-a1b2-c3d4e5f67890" },
                                      ProductMasterId: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                      itemCode: { type: "string", description: "Item code (derived from product master + length)", example: "PS10064076003000W30" },
                                      lengthMm: { type: "integer", nullable: true, description: "Fixed item length in mm (null for accessories)", example: 3000 },
                                      stockPcs: { type: "integer", description: "Cached stock pcs", example: 2 },
                                      totalAreaM2: { type: "number", nullable: true, description: "Total area in m² (panel only)", example: 3.6 },
                                      createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-01-20T10:15:00Z" },
                                      updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-21T11:00:00Z" },
                                      ProductMaster: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                              category: { type: "string", enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                                              name: { type: "string", description: "Product name", example: "Panel PX 100mm" },
                                              description: { type: "string", nullable: true, description: "Product description", example: "Standard panel for industrial use" },
                                              panelType: { type: "string", nullable: true, enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], description: "Panel type (PANEL only)", example: "XS" },
                                              unitOfMeasure: { type: "string", nullable: true, description: "Unit of measure", example: "PC" },
                                              displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                                              unitWeightKg: { type: "number", nullable: true, description: "Unit weight in kg (ACCESSORY only)", example: 0.5 }
                                          }
                                      }
                                  }
                              }
                          },
                          examples: {
                              "Panel Item": {
                                  summary: "Panel item response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                          ProductMasterId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                          itemCode: "PS10064076003000W30",
                                          lengthMm: 3000,
                                          stockPcs: 2,
                                          totalAreaM2: 3.6,
                                          createdAt: "2026-01-20T10:15:00Z",
                                          updatedAt: "2026-01-21T11:00:00Z",
                                          ProductMaster: {
                                              id: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                              category: "PANEL",
                                              name: "Panel PX 100mm",
                                              description: "Standard panel for industrial use",
                                              panelType: "XS",
                                              unitOfMeasure: "PC",
                                              displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
                                              unitWeightKg: null
                                          }
                                      }
                                  }
                              },
                              "Accessory Item": {
                                  summary: "Accessory item response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          id: "01947b99-2222-7890-a1b2-c3d4e5f67890",
                                          ProductMasterId: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                          itemCode: "20000001",
                                          lengthMm: null,
                                          stockPcs: 10,
                                          totalAreaM2: null,
                                          createdAt: "2026-01-18T09:00:00Z",
                                          updatedAt: null,
                                          ProductMaster: {
                                              id: "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                              category: "ACCESSORY",
                                              name: "Fixing Bolt M8",
                                              description: "Stainless steel bolt",
                                              panelType: null,
                                              unitOfMeasure: "BOX",
                                              displaySpecification: "100pcs / Box",
                                              unitWeightKg: 0.5
                                          }
                                      }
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
        const result = await getItemUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }
}

/**
 * TruckController - Handle truck CRUD operations
 */
import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
  bulkRestoreTruckUseCase,
  bulkSoftDeleteTruckUseCase,
  createTruckUseCase,
  getTruckUseCase,
  listTrucksUseCase,
  restoreTruckUseCase,
  softDeleteTruckUseCase,
  updateTruckUseCase,
} from '../../usecases/truck'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

export class TruckController {
  /**
   * POST /trucks
   */
  async handleCreate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Create a new truck'
      #swagger.security = [{ bearerAuth: [] }]
      
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ImageUploadId", "size", "maxLoadTon", "belowToleranceTon", "aboveToleranceTon"],
              properties: {
                ImageUploadId: { type: "string", format: "uuid", description: "Upload ID for truck image (public)", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                size: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], description: "Truck size category", example: "STANDARD" },
                maxLoadTon: { type: "number", description: "Max load capacity in tons", example: 8.5 },
                belowToleranceTon: { type: "number", nullable: false, description: "Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon. Used by FE to show underload charge warning.", example: 5 },
                aboveToleranceTon: { type: "number", nullable: false, description: "Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon. Used by backend to reject overweight orders.", example: 3 },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", description: "Truck status", example: "ACTIVE" }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Truck created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Truck created successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", example: "01942b3a-1111-7def-8abc-truckidxxxxx" }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await createTruckUseCase.execute(req.body)
    res.status(201).json({
      message: langHelper.t('TruckCreatedSuccessfully'),
      data: result,
    })
  }

  /**
   * GET /trucks/:id
   */
  async handleRead(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Get truck by ID'
      #swagger.security = [{ bearerAuth: [] }]
  
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Truck ID',
        example: '01942b3a-1111-7def-8abc-truckidxxxxx'
      }
      #swagger.parameters['deletedScope'] = {
        in: 'query',
        type: 'string',
        enum: ['active', 'deleted', 'all'],
        nullable: true,
        description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
        example: 'active'
      }
  
      #swagger.responses[200] = {
        description: 'Truck retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", description: "Truck ID", example: "01942b3a-1111-7def-8abc-truckidxxxxx" },
                    ImageUploadId: { type: "string", format: "uuid", description: "Upload ID for truck image", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                    ImageUpload: {
                      type: "object",
                      nullable: true,
                      description: "Upload metadata for truck image",
                      properties: {
                        id: { type: "string", format: "uuid", description: "Upload ID", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                        objectKey: { type: "string", description: "Storage object key", example: "permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" },
                        isPublic: { type: "boolean", description: "Whether file is public", example: true },
                        originalName: { type: "string", description: "Original file name", example: "truck.jpg" },
                        url: { type: "string", format: "uri", description: "Public URL for image", example: "https://cdn.example.com/permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" }
                      }
                    },
                    size: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], description: "Truck size category", example: "STANDARD" },
                    maxLoadTon: { type: "number", description: "Max load capacity in tons", example: 8.5 },
                    belowToleranceTon: { type: "number", nullable: false, description: "Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon.", example: 5 },
                    aboveToleranceTon: { type: "number", nullable: false, description: "Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon.", example: 3 },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Truck status", example: "ACTIVE" },
                    createdAt: { type: "string", format: "date-time", description: "Created timestamp", example: "2026-01-19T00:00:00Z" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-19T00:00:00Z" },
                    deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the truck is still active.", example: null }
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
    const deletedScope = softDeleteQueryHelper.resolveDeletedScope(req.query)
    const data = await getTruckUseCase.execute(req.params, deletedScope)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /trucks
   */
  async handleReadAll(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'List all trucks'
      #swagger.security = [{ bearerAuth: [] }]
  
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['size'] = {
        in: 'query',
        type: 'string',
        enum: ['STANDARD', 'MEDIUM', 'LARGE'],
        description: 'Filter by size'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['ACTIVE', 'INACTIVE'],
        description: 'Filter by status'
      }
      #swagger.parameters['maxLoadTon'] = {
        in: 'query',
        type: 'number',
        description: 'Filter trucks with max load <= value'
      }
      #swagger.parameters['deletedScope'] = {
        in: 'query',
        type: 'string',
        enum: ['active', 'deleted', 'all'],
        nullable: true,
        description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
        example: 'active'
      }
  
      #swagger.responses[200] = {
        description: 'Trucks list retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", example: 50 },
                    records: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Truck ID", example: "01942b3a-1111-7def-8abc-truckidxxxxx" },
                          ImageUploadId: { type: "string", format: "uuid", description: "Upload ID for truck image", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                          ImageUpload: {
                            type: "object",
                            nullable: true,
                            description: "Upload metadata for truck image",
                            properties: {
                              id: { type: "string", format: "uuid", description: "Upload ID", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                              objectKey: { type: "string", description: "Storage object key", example: "permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" },
                              isPublic: { type: "boolean", description: "Whether file is public", example: true },
                              originalName: { type: "string", description: "Original file name", example: "truck.jpg" },
                              url: { type: "string", format: "uri", description: "Public URL for image", example: "https://cdn.example.com/permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" }
                            }
                          },
                          size: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], description: "Truck size category", example: "STANDARD" },
                          maxLoadTon: { type: "number", description: "Max load capacity in tons", example: 8.5 },
                          belowToleranceTon: { type: "number", nullable: false, description: "Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon.", example: 5 },
                          aboveToleranceTon: { type: "number", nullable: false, description: "Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon.", example: 3 },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Truck status", example: "ACTIVE" },
                          createdAt: { type: "string", format: "date-time", description: "Created timestamp", example: "2026-01-19T00:00:00Z" },
                          deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the truck is still active.", example: null }
                        }
                      }
                    },
                    page: { type: "integer", description: "Current page number", example: 1 },
                    pageSize: { type: "integer", description: "Items per page", example: 10 },
                    pageNum: { type: "integer", description: "Total pages", example: 5 }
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
    const result = await listTrucksUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * PUT /trucks/:id
   */
  async handleUpdate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Update truck'
      #swagger.description = 'Update all truck fields (PUT). All fields are required.'
      #swagger.security = [{ bearerAuth: [] }]
  
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Truck ID'
      }
  
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["size", "maxLoadTon", "belowToleranceTon", "aboveToleranceTon", "status"],
              properties: {
                ImageUploadId: { type: "string", format: "uuid", nullable: true, description: "Upload ID for truck image (optional on update)", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                size: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], description: "Truck size category", example: "STANDARD" },
                maxLoadTon: { type: "number", description: "Max load capacity in tons", example: 10.0 },
                belowToleranceTon: { type: "number", nullable: false, description: "Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon.", example: 5 },
                aboveToleranceTon: { type: "number", nullable: false, description: "Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon.", example: 3 },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Truck status", example: "ACTIVE" }
              }
            }
          }
        }
      }
  
      #swagger.responses[200] = {
        description: 'Truck updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Truck updated successfully" },
                data: {
                  type: "object",
                  properties: {
                     id: { type: "string", format: "uuid", example: "01942b3a-1111-7def-8abc-truckidxxxxx" }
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
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await updateTruckUseCase.execute(req.params, req.body)
    res.json({
      message: langHelper.t('TruckUpdatedSuccessfully'),
      data: result,
    })
  }

  async handleDelete(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Soft-delete a truck'
      #swagger.description = 'Soft-deletes a truck by ID. The row is retained and can be restored later.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Truck ID',
        example: '01942b3a-1111-7def-8abc-truckidxxxxx'
      }

      #swagger.responses[200] = {
        description: 'Truck soft-deleted successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" }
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
    await softDeleteTruckUseCase.execute(req.params.id)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
    })
  }

  async handleBulkDelete(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Bulk soft-delete trucks'
      #swagger.description = 'Soft-deletes multiple trucks in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: {
                  type: "array",
                  description: "Truck IDs to soft-delete. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Truck ID",
                    example: "01942b3a-1111-7def-8abc-truckidxxxxx"
                  },
                  example: ["01942b3a-1111-7def-8abc-truckidxxxxx", "01942b3a-1111-7def-8abc-truckidyyyyy"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Trucks soft-deleted successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total trucks soft-deleted", example: 2 }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await bulkSoftDeleteTruckUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
      data: result,
    })
  }

  async handleRestore(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Restore a soft-deleted truck'
      #swagger.description = 'Restores one previously soft-deleted truck by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Truck ID',
        example: '01942b3a-1111-7def-8abc-truckidxxxxx'
      }

      #swagger.responses[200] = {
        description: 'Truck restored successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" }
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
    await restoreTruckUseCase.execute(req.params.id)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleBulkRestore(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Truck']
      #swagger.summary = 'Bulk restore trucks'
      #swagger.description = 'Restores multiple soft-deleted trucks in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: {
                  type: "array",
                  description: "Truck IDs to restore. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Truck ID",
                    example: "01942b3a-1111-7def-8abc-truckidxxxxx"
                  },
                  example: ["01942b3a-1111-7def-8abc-truckidxxxxx", "01942b3a-1111-7def-8abc-truckidyyyyy"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Trucks restored successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total trucks restored", example: 2 }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await bulkRestoreTruckUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }
}

export const truckController = new TruckController()

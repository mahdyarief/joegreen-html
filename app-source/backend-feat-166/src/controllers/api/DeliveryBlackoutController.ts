import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
    createDeliveryBlackoutUseCase,
    getDeliveryBlackoutUseCase,
    listDeliveryBlackoutsUseCase,
    updateDeliveryBlackoutUseCase,
    patchDeliveryBlackoutUseCase,
    deleteDeliveryBlackoutUseCase,
} from '../../usecases/deliveryBlackout'

/**
 * DeliveryBlackoutController - Delivery blackout CRUD
 */
export class DeliveryBlackoutController {
    async handleCreate(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'Create delivery blackout'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["type", "startDate", "endDate"],
                  properties: {
                    type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                    startDate: { type: "string", format: "date", description: "Start date (inclusive)", example: "2026-01-01" },
                    endDate: { type: "string", format: "date", description: "End date (inclusive)", example: "2026-01-03" },
                    reason: { type: "string", nullable: true, description: "Blackout reason", example: "Public holiday" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", description: "Record status" }
                  }
                },
                examples: {
                  "Holiday": {
                    summary: "Holiday blackout",
                    value: {
                      type: "HOLIDAY",
                      startDate: "2026-01-01",
                      endDate: "2026-01-03",
                      reason: "Public holiday",
                      status: "ACTIVE"
                    }
                  },
                  "Operational": {
                    summary: "Operational blackout",
                    value: {
                      type: "OPERATIONAL",
                      startDate: "2026-02-10",
                      endDate: "2026-02-12",
                      reason: "Plant maintenance",
                      status: "ACTIVE"
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[201] = {
            description: 'Blackout created successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data created successfully" },
                    data: { type: "object", properties: { id: { type: "integer", example: 1 } } }
                  }
                }
              }
            }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await createDeliveryBlackoutUseCase.execute(req.body)
        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }

    async handleRead(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'Get delivery blackout by ID'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'integer',
            description: 'Blackout ID',
            example: 1
          }

          #swagger.responses[200] = {
            description: 'Blackout retrieved successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data retrieved successfully" },
                    data: {
                      type: "object",
                      properties: {
                        id: { type: "integer", description: "Blackout ID", example: 1 },
                        type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                        startDate: { type: "string", format: "date", description: "Start date (inclusive)", example: "2026-01-01" },
                        endDate: { type: "string", format: "date", description: "End date (inclusive)", example: "2026-01-03" },
                        reason: { type: "string", nullable: true, description: "Blackout reason", example: "Public holiday" },
                        status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Record status", example: "ACTIVE" },
                        createdAt: { type: "string", format: "date-time", description: "Creation timestamp" },
                        updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp" }
                      }
                    }
                  },
                  example: {
                    message: "Data retrieved successfully",
                    data: {
                      id: 1,
                      type: "HOLIDAY",
                      startDate: "2026-01-01",
                      endDate: "2026-01-03",
                      reason: "Public holiday",
                      status: "ACTIVE",
                      createdAt: "2026-01-01T00:00:00Z",
                      updatedAt: null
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
        const data = await getDeliveryBlackoutUseCase.execute(req.params)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    async handleReadAll(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'List delivery blackouts'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['type'] = {
            in: 'query',
            type: 'string',
            enum: ['HOLIDAY', 'OPERATIONAL'],
            description: 'Filter by blackout type',
            example: 'HOLIDAY'
          }
          #swagger.parameters['status'] = {
            in: 'query',
            type: 'string',
            enum: ['ACTIVE', 'INACTIVE'],
            description: 'Filter by status',
            example: 'ACTIVE'
          }
          #swagger.parameters['startDate'] = {
            in: 'query',
            type: 'string',
            format: 'date',
            description: 'Filter by overlap start date',
            example: '2026-01-01'
          }
          #swagger.parameters['endDate'] = {
            in: 'query',
            type: 'string',
            format: 'date',
            description: 'Filter by overlap end date',
            example: '2026-01-31'
          }

          #swagger.responses[200] = {
            description: 'Blackouts retrieved successfully',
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
                              id: { type: "integer", description: "Blackout ID", example: 1 },
                              type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                              startDate: { type: "string", format: "date", description: "Start date (inclusive)", example: "2026-01-01" },
                              endDate: { type: "string", format: "date", description: "End date (inclusive)", example: "2026-01-03" },
                              reason: { type: "string", nullable: true, description: "Blackout reason", example: "Public holiday" },
                              status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Record status", example: "ACTIVE" },
                              createdAt: { type: "string", format: "date-time", description: "Creation timestamp" },
                              updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp" }
                            }
                          }
                        },
                        page: { type: "integer", description: "Current page", example: 1 },
                        pageSize: { type: "integer", description: "Items per page", example: 10 },
                        pageNum: { type: "integer", description: "Total pages", example: 1 }
                      }
                    }
                  },
                  example: {
                    message: "Data retrieved successfully",
                    data: {
                      count: 2,
                      records: [
                        {
                          id: 1,
                          type: "HOLIDAY",
                          startDate: "2026-01-01",
                          endDate: "2026-01-03",
                          reason: "Public holiday",
                          status: "ACTIVE",
                          createdAt: "2026-01-01T00:00:00Z",
                          updatedAt: null
                        },
                        {
                          id: 2,
                          type: "OPERATIONAL",
                          startDate: "2026-02-10",
                          endDate: "2026-02-12",
                          reason: "Plant maintenance",
                          status: "ACTIVE",
                          createdAt: "2026-02-01T00:00:00Z",
                          updatedAt: "2026-02-02T00:00:00Z"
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
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await listDeliveryBlackoutsUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    async handleUpdate(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'Update delivery blackout'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'integer',
            description: 'Blackout ID',
            example: 1
          }

          #swagger.requestBody = {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["type", "startDate", "endDate", "status"],
                  properties: {
                    type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                    startDate: { type: "string", format: "date", description: "Start date (inclusive)", example: "2026-01-01" },
                    endDate: { type: "string", format: "date", description: "End date (inclusive)", example: "2026-01-03" },
                    reason: { type: "string", nullable: true, description: "Blackout reason", example: "Public holiday" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Record status", example: "ACTIVE" }
                  }
                },
                examples: {
                  "Update Holiday": {
                    summary: "Update holiday blackout",
                    value: {
                      type: "HOLIDAY",
                      startDate: "2026-01-01",
                      endDate: "2026-01-04",
                      reason: "Public holiday extended",
                      status: "ACTIVE"
                    }
                  },
                  "Deactivate": {
                    summary: "Deactivate blackout",
                    value: {
                      type: "OPERATIONAL",
                      startDate: "2026-02-10",
                      endDate: "2026-02-12",
                      reason: "Maintenance canceled",
                      status: "INACTIVE"
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[200] = {
            description: 'Blackout updated successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data updated successfully" },
                    data: { type: "object", properties: { id: { type: "integer", example: 1 } } }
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
        const result = await updateDeliveryBlackoutUseCase.execute(req.params, req.body)
        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }

    async handlePatch(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'Patch delivery blackout'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'integer',
            description: 'Blackout ID',
            example: 1
          }

          #swagger.requestBody = {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                    startDate: { type: "string", format: "date", description: "Start date (inclusive)", example: "2026-01-01" },
                    endDate: { type: "string", format: "date", description: "End date (inclusive)", example: "2026-01-03" },
                    reason: { type: "string", nullable: true, description: "Blackout reason", example: "Public holiday" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Record status", example: "ACTIVE" }
                  }
                },
                examples: {
                  "Update Dates": {
                    summary: "Update dates only",
                    value: {
                      startDate: "2026-01-02",
                      endDate: "2026-01-04"
                    }
                  },
                  "Deactivate": {
                    summary: "Deactivate blackout",
                    value: {
                      status: "INACTIVE"
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[200] = {
            description: 'Blackout updated successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data updated successfully" },
                    data: { type: "object", properties: { id: { type: "integer", example: 1 } } }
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
        const result = await patchDeliveryBlackoutUseCase.execute(req.params, req.body)
        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }

    async handleDelete(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['DeliveryBlackout']
          #swagger.summary = 'Delete delivery blackout'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'integer',
            description: 'Blackout ID',
            example: 1
          }

          #swagger.responses[200] = {
            description: 'Blackout deleted successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data deleted successfully" }
                  }
                },
                example: {
                  message: "Data deleted successfully"
                }
              }
            }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        await deleteDeliveryBlackoutUseCase.execute(req.params)
        res.json({
            message: langHelper.t('DataDeletedSuccessfully'),
        })
    }
}

export const deliveryBlackoutController = new DeliveryBlackoutController()

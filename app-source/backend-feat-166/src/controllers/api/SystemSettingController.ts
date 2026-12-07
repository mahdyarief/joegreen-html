import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
  createSystemSettingUseCase,
  getSystemSettingUseCase,
  listSystemSettingsUseCase,
  updateSystemSettingUseCase,
  deleteSystemSettingUseCase,
  seedDeliverySettingsUseCase,
  getSystemSettingByKeyUseCase,
  getOrderLeadTimesUseCase,
} from '../../usecases/systemSetting'

/**
 * SystemSettingController - System setting CRUD
 */
export class SystemSettingController {
  async handleGetOrderLeadTimes(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Get order lead times'
      #swagger.description = 'Returns lead time days for both order fulfillment methods (DELIVERY and SELF_COLLECTION).'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'Order lead times retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "array",
                  description: "System setting records for order lead times",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "integer", description: "System setting ID", example: 1 },
                      key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                      value: { type: "string", description: "Raw value (string)", example: "7" },
                      valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                      status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Setting status", example: "ACTIVE" },
                      description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" },
                      createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-01-20T10:00:00Z" },
                      updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-01-21T10:00:00Z" }
                    }
                  }
                }
              },
              example: {
                message: "Data retrieved successfully",
                data: [
                  {
                    id: 1,
                    key: "delivery.leadTimeDays",
                    value: "7",
                    valueType: "INT",
                    status: "ACTIVE",
                    description: "Minimum lead time days",
                    createdAt: "2026-01-20T10:00:00Z",
                    updatedAt: "2026-01-21T10:00:00Z"
                  },
                  {
                    id: 2,
                    key: "collection.leadTimeDays",
                    value: "0",
                    valueType: "INT",
                    status: "ACTIVE",
                    description: "Minimum lead time for self-collection",
                    createdAt: "2026-01-20T10:00:00Z",
                    updatedAt: null
                  }
                ]
              }
            }
          }
        }
      }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await getOrderLeadTimesUseCase.execute()
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleCreate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Create system setting'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["key", "value", "valueType"],
              properties: {
                key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                value: { type: "string", description: "Raw value (string)", example: "7" },
                valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", description: "Setting status" },
                description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" }
              }
            },
            examples: {
              "Lead Time": {
                summary: "Delivery lead time",
                value: {
                  key: "delivery.leadTimeDays",
                  value: "7",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time days"
                }
              },
              "Collection Lead Time": {
                summary: "Self-collection lead time",
                value: {
                  key: "collection.leadTimeDays",
                  value: "0",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time for self-collection"
                }
              },
              "Blackout Toggle": {
                summary: "Enable blackout validation",
                value: {
                  key: "delivery.blackoutValidationEnabled",
                  value: "true",
                  valueType: "BOOL",
                  status: "ACTIVE",
                  description: "Enable blackout validation for delivery dates"
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Setting created successfully',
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
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await createSystemSettingUseCase.execute(req.body)
    res.status(201).json({
      message: langHelper.t('DataCreatedSuccessfully'),
      data: result,
    })
  }

  async handleRead(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Get system setting by ID'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'System setting ID',
        example: 1
      }

      #swagger.responses[200] = {
        description: 'Setting retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "System setting ID", example: 1 },
                    key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                    value: { type: "string", description: "Raw value (string)", example: "7" },
                    valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Setting status", example: "ACTIVE" },
                    description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" },
                    createdAt: { type: "string", format: "date-time", description: "Creation timestamp" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp" }
                  }
                }
              },
              example: {
                message: "Data retrieved successfully",
                data: {
                  id: 1,
                  key: "collection.leadTimeDays",
                  value: "0",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time for self-collection",
                  createdAt: "2026-01-20T10:00:00Z",
                  updatedAt: "2026-01-21T10:00:00Z"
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
    const data = await getSystemSettingUseCase.execute(req.params)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleReadByKey(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Get system setting by key'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['key'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'System setting key',
        example: 'delivery.leadTimeDays'
      }

      #swagger.responses[200] = {
        description: 'Setting retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "System setting ID", example: 1 },
                    key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                    value: { type: "string", description: "Raw value (string)", example: "7" },
                    valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Setting status", example: "ACTIVE" },
                    description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" },
                    createdAt: { type: "string", format: "date-time", description: "Creation timestamp" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp" }
                  }
                }
              },
              example: {
                message: "Data retrieved successfully",
                data: {
                  id: 1,
                  key: "collection.leadTimeDays",
                  value: "0",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time for self-collection",
                  createdAt: "2026-01-20T10:00:00Z",
                  updatedAt: "2026-01-21T10:00:00Z"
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
    const data = await getSystemSettingByKeyUseCase.execute(req.params)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleReadAll(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'List system settings'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by key',
        example: 'delivery'
      }
      #swagger.parameters['prefix'] = {
        in: 'query',
        type: 'string',
        description: 'Key prefix filter',
        example: 'delivery.'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['ACTIVE', 'INACTIVE'],
        description: 'Filter by status',
        example: 'ACTIVE'
      }

      #swagger.responses[200] = {
        description: 'Settings retrieved successfully',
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
                          id: { type: "integer", description: "System setting ID", example: 1 },
                          key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                          value: { type: "string", description: "Raw value (string)", example: "7" },
                          valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Setting status", example: "ACTIVE" },
                          description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" },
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
                      key: "delivery.leadTimeDays",
                      value: "7",
                      valueType: "INT",
                      status: "ACTIVE",
                      description: "Minimum lead time days",
                      createdAt: "2026-01-20T10:00:00Z",
                      updatedAt: "2026-01-21T10:00:00Z"
                    },
                    {
                      id: 2,
                      key: "delivery.blackoutValidationEnabled",
                      value: "true",
                      valueType: "BOOL",
                      status: "ACTIVE",
                      description: "Enable blackout validation for delivery dates",
                      createdAt: "2026-01-20T10:00:00Z",
                      updatedAt: null
                    },
                    {
                      id: 3,
                      key: "collection.leadTimeDays",
                      value: "0",
                      valueType: "INT",
                      status: "ACTIVE",
                      description: "Minimum lead time for self-collection",
                      createdAt: "2026-01-20T10:00:00Z",
                      updatedAt: null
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
    const data = await listSystemSettingsUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleUpdate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Update system setting'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'System setting ID',
        example: 1
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["key", "value", "valueType", "status"],
              properties: {
                key: { type: "string", description: "Setting key (unique)", example: "delivery.leadTimeDays" },
                value: { type: "string", description: "Raw value (string)", example: "7" },
                valueType: { type: "string", enum: ["INT", "BOOL", "STRING"], description: "Value type", example: "INT" },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Setting status", example: "ACTIVE" },
                description: { type: "string", nullable: true, description: "Optional description", example: "Minimum lead time days" }
              }
            },
            examples: {
              "Update Lead Time": {
                summary: "Update lead time days",
                value: {
                  key: "delivery.leadTimeDays",
                  value: "10",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time days"
                }
              },
              "Update Collection Lead Time": {
                summary: "Update self-collection lead time",
                value: {
                  key: "collection.leadTimeDays",
                  value: "2",
                  valueType: "INT",
                  status: "ACTIVE",
                  description: "Minimum lead time for self-collection"
                }
              },
              "Disable Blackout": {
                summary: "Disable blackout validation",
                value: {
                  key: "delivery.blackoutValidationEnabled",
                  value: "false",
                  valueType: "BOOL",
                  status: "ACTIVE",
                  description: "Enable blackout validation for delivery dates"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Setting updated successfully',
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
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await updateSystemSettingUseCase.execute(req.params, req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }

  async handleDelete(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Delete system setting'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'System setting ID',
        example: 1
      }

      #swagger.responses[200] = {
        description: 'Setting deleted successfully',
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
    await deleteSystemSettingUseCase.execute(req.params)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
    })
  }

  async handleInit(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['SystemSetting']
      #swagger.summary = 'Seed default delivery settings'
      #swagger.description = 'Upserts default delivery and self-collection settings: delivery.leadTimeDays, collection.leadTimeDays, and delivery.blackoutValidationEnabled.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'Settings seeded successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data saved successfully" },
                data: {
                  type: "object",
                  properties: {
                    created: { type: "integer", description: "Number of new settings inserted", example: 3 },
                    updated: { type: "integer", description: "Number of existing settings updated", example: 0 }
                  }
                }
              }
            },
            example: {
              message: "Data saved successfully",
              data: { created: 3, updated: 0 }
            }
          }
        }
      }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await seedDeliverySettingsUseCase.execute()
    res.json({
      message: langHelper.t('DataSavedSuccessfully'),
      data,
    })
  }
}

export const systemSettingController = new SystemSettingController()

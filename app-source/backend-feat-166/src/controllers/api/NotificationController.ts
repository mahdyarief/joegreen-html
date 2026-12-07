import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
    listNotificationsUseCase,
    countUnreadNotificationsUseCase,
    markNotificationsReadUseCase,
} from '../../usecases/notification'

/**
 * NotificationController - Notification endpoints
 */
export default class NotificationController extends ApiController {
    /**
     * GET /notifications/me
     */
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['Notification']
          #swagger.summary = 'List my notifications'
          #swagger.description = 'Retrieves notifications for the logged-in user with optional status filter and pagination.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['status'] = {
            in: 'query',
            type: 'string',
            enum: ['read', 'unread'],
            description: 'Filter by read status',
            example: 'unread'
          }

          #swagger.responses[200] = {
            description: 'Notifications retrieved successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data retrieved successfully" },
                    data: {
                      type: "object",
                      properties: {
                        count: { type: "integer", example: 2, description: "Total notifications" },
                        records: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              id: { type: "integer", example: 123 },
                              title: { type: "string", example: "Order baru menunggu approval" },
                              message: { type: "string", example: "Order CODEZERO/2026/05/000001 telah dibuat dan menunggu persetujuan." },
                              UserId: { type: "string", format: "uuid", description: "Recipient user ID" },
                              ProjectId: { type: "string", format: "uuid", nullable: true, description: "Project ID (null for admin/global)", example: "01942b3a-4444-7def-8abc-projectidxx" },
                              type: { type: "string", example: "ORDER_CREATED", description: "Notification type" },
                              ref: { type: "string", example: "order", description: "Reference entity" },
                              RefId: { type: "string", example: "123", description: "Reference entity ID" },
                              isRead: { type: "boolean", example: false },
                              createdAt: { type: "string", format: "date-time", example: "2026-01-20T10:15:00Z" },
                              updatedAt: { type: "string", format: "date-time", nullable: true, example: "2026-01-20T10:15:00Z" }
                            }
                          }
                        },
                        page: { type: "integer", example: 1 },
                        pageSize: { type: "integer", example: 10 },
                        pageNum: { type: "integer", example: 1 }
                      }
                    }
                  }
                },
                examples: {
                  "Unread Notifications": {
                    summary: "Unread notifications",
                    value: {
                      message: "Data retrieved successfully",
                      data: {
                        count: 1,
                        records: [
                          {
                            id: 123,
                            title: "Order baru menunggu approval",
                            message: "Order CODEZERO/2026/05/000001 telah dibuat dan menunggu persetujuan.",
                            UserId: "01942b3a-5555-7def-8abc-accountidxx",
                            ProjectId: "01942b3a-4444-7def-8abc-projectidxx",
                            type: "ORDER_CREATED",
                            ref: "order",
                            RefId: "123",
                            isRead: false,
                            createdAt: "2026-01-20T10:15:00Z",
                            updatedAt: "2026-01-20T10:15:00Z"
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
        const userActive = res.locals.userActive
        const result = await listNotificationsUseCase.execute({
            query: req.query,
            userActive,
        })

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * GET /notifications/unread/count
     */
    async handleUnreadCount(req: Request, res: Response) {
        /*
          #swagger.tags = ['Notification']
          #swagger.summary = 'Get unread notification count'
          #swagger.description = 'Returns the number of unread notifications for the logged-in user.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.responses[200] = {
            description: 'Unread count retrieved successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data retrieved successfully" },
                    data: {
                      type: "object",
                      properties: {
                        count: { type: "integer", example: 5 }
                      }
                    }
                  }
                },
                examples: {
                  "Unread Count": {
                    summary: "Unread count",
                    value: {
                      message: "Data retrieved successfully",
                      data: { count: 5 }
                    }
                  }
                }
              }
            }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const userActive = res.locals.userActive
        const result = await countUnreadNotificationsUseCase.execute({ userActive })

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * PATCH /notifications/read
     */
    async handleMarkRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['Notification']
          #swagger.summary = 'Mark notifications as read'
          #swagger.description = 'Marks a single notification or all notifications as read for the logged-in user.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id"],
                  properties: {
                    id: {
                      oneOf: [
                        { type: "integer", example: 123, description: "Notification ID" },
                        { type: "string", enum: ["all"], example: "all", description: "Mark all as read" }
                      ]
                    }
                  }
                },
                examples: {
                  "Single": {
                    summary: "Mark single notification",
                    value: { id: 123 }
                  },
                  "All": {
                    summary: "Mark all notifications",
                    value: { id: "all" }
                  }
                }
              }
            }
          }

          #swagger.responses[200] = {
            description: 'Notifications updated successfully',
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string", example: "Data updated successfully" }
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
        const userActive = res.locals.userActive
        await markNotificationsReadUseCase.execute({
            data: req.body,
            userActive,
        })

        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
        })
    }
}

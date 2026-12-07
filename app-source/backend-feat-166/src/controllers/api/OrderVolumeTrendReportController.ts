/**
 * OrderVolumeTrendReportController - Handles report endpoints for order volume & trend
 */
import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getOrderVolumeTrendSummaryUseCase } from '../../usecases/reports/orderVolumeTrend/GetOrderVolumeTrendSummaryUseCase'
import { getOrderVolumeTrendOrderTrendUseCase } from '../../usecases/reports/orderVolumeTrend/GetOrderVolumeTrendOrderTrendUseCase'
import { getOrderVolumeTrendVolumeTrendUseCase } from '../../usecases/reports/orderVolumeTrend/GetOrderVolumeTrendVolumeTrendUseCase'
import { listOrderVolumeTrendHistoryUseCase } from '../../usecases/reports/orderVolumeTrend/ListOrderVolumeTrendHistoryUseCase'

export default class OrderVolumeTrendReportController {
    /**
     * Handle summary endpoint request.
     */
    async handleSummary(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']
          #swagger.summary = 'Order volume & trend summary'
          #swagger.description = 'Returns summary metrics for confirmed PANEL orders within the given date range.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'Start date (YYYY-MM-DD) in business timezone',
            example: '2026-01-01'
          }
          #swagger.parameters['dateTo'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'End date (YYYY-MM-DD) in business timezone',
            example: '2026-01-31'
          }
          #swagger.parameters['timezone'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: true,
            description: 'IANA timezone override (defaults to APP_TZ)',
            example: 'Asia/Singapore'
          }
          #swagger.parameters['CustomerId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by customer ID',
            example: '01942b3a-aaaa-7def-8abc-customer0001'
          }
          #swagger.parameters['ProductMasterId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by product master ID (order passes if product exists in order items)',
            example: '01942b3a-1234-7def-8abc-123456789abc'
          }

          #swagger.responses[200] = {
            description: 'Summary retrieved successfully',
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
                      description: "Summary metrics",
                      properties: {
                        totalOrders: {
                          type: "integer",
                          nullable: false,
                          description: "Total confirmed orders in range",
                          example: 60
                        },
                        totalM2: {
                          type: "number",
                          nullable: false,
                          description: "Total panel area in square meters",
                          example: 1657.25
                        },
                        totalPieces: {
                          type: "integer",
                          nullable: false,
                          description: "Total panel pieces in range",
                          example: 18638
                        },
                        avgOrdersPerDay: {
                          type: "number",
                          nullable: false,
                          description: "Average orders per inclusive calendar day",
                          example: 0.3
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
        const data = await getOrderVolumeTrendSummaryUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /**
     * Handle order trend endpoint request.
     */
    async handleOrderTrend(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']
          #swagger.summary = 'Order trend'
          #swagger.description = 'Returns order count trend grouped by daily, weekly (Monday start), or monthly buckets.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'Start date (YYYY-MM-DD) in business timezone',
            example: '2026-01-01'
          }
          #swagger.parameters['dateTo'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'End date (YYYY-MM-DD) in business timezone',
            example: '2026-03-31'
          }
          #swagger.parameters['granularity'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            enum: ['daily', 'weekly', 'monthly'],
            default: 'daily',
            description: 'Trend grouping granularity',
            example: 'weekly'
          }
          #swagger.parameters['timezone'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: true,
            description: 'IANA timezone override (defaults to APP_TZ)',
            example: 'Asia/Singapore'
          }
          #swagger.parameters['CustomerId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by customer ID',
            example: '01942b3a-aaaa-7def-8abc-customer0001'
          }
          #swagger.parameters['ProductMasterId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by product master ID (order-level existence filter)',
            example: '01942b3a-1234-7def-8abc-123456789abc'
          }

          #swagger.responses[200] = {
            description: 'Order trend retrieved successfully',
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
                      description: "Trend container",
                      properties: {
                        records: {
                          type: "array",
                          nullable: false,
                          description: "Trend records sorted by period ascending",
                          items: {
                            type: "object",
                            properties: {
                              period: {
                                type: "string",
                                nullable: false,
                                description: "Period key (daily: YYYY-MM-DD, weekly: Monday YYYY-MM-DD, monthly: YYYY-MM)",
                                example: "2026-02-09"
                              },
                              value: {
                                type: "integer",
                                nullable: false,
                                description: "Order count in the period",
                                example: 12
                              }
                            }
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
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await getOrderVolumeTrendOrderTrendUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /**
     * Handle volume trend endpoint request.
     */
    async handleVolumeTrend(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']
          #swagger.summary = 'Volume trend'
          #swagger.description = 'Returns volume trend grouped by daily, weekly (Monday start), or monthly buckets based on selected metric.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'Start date (YYYY-MM-DD) in business timezone',
            example: '2026-01-01'
          }
          #swagger.parameters['dateTo'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'End date (YYYY-MM-DD) in business timezone',
            example: '2026-03-31'
          }
          #swagger.parameters['metric'] = {
            in: 'query',
            required: true,
            type: 'string',
            nullable: false,
            enum: ['m2', 'pieces'],
            description: 'Metric to aggregate in trend',
            example: 'm2'
          }
          #swagger.parameters['granularity'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            enum: ['daily', 'weekly', 'monthly'],
            default: 'daily',
            description: 'Trend grouping granularity',
            example: 'weekly'
          }
          #swagger.parameters['timezone'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: true,
            description: 'IANA timezone override (defaults to APP_TZ)',
            example: 'Asia/Singapore'
          }
          #swagger.parameters['CustomerId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by customer ID',
            example: '01942b3a-aaaa-7def-8abc-customer0001'
          }
          #swagger.parameters['ProductMasterId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by product master ID (order-level existence filter)',
            example: '01942b3a-1234-7def-8abc-123456789abc'
          }

          #swagger.responses[200] = {
            description: 'Volume trend retrieved successfully',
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
                      description: "Trend container",
                      properties: {
                        records: {
                          type: "array",
                          nullable: false,
                          description: "Trend records sorted by period ascending",
                          items: {
                            type: "object",
                            properties: {
                              period: {
                                type: "string",
                                nullable: false,
                                description: "Period key (daily: YYYY-MM-DD, weekly: Monday YYYY-MM-DD, monthly: YYYY-MM)",
                                example: "2026-02-09"
                              },
                              value: {
                                type: "number",
                                nullable: false,
                                description: "Aggregated metric value for the period",
                                example: 78.5
                              }
                            }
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
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await getOrderVolumeTrendVolumeTrendUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /**
     * Handle history endpoint request.
     */
    async handleHistory(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']
          #swagger.summary = 'Order history for volume & trend'
          #swagger.description = 'Returns paginated order history with nested customer/project data, products array, and volume totals.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'Start date (YYYY-MM-DD) in business timezone',
            example: '2026-01-01'
          }
          #swagger.parameters['dateTo'] = {
            in: 'query',
            required: true,
            type: 'string',
            format: 'date',
            description: 'End date (YYYY-MM-DD) in business timezone',
            example: '2026-03-31'
          }
          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['sortBy'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            enum: ['orderCode', 'orderDate', 'customerCompany', 'projectName', 'totalM2', 'totalPieces', 'status', 'deliveryStartDate', 'deliveryEndDate'],
            default: 'orderDate',
            description: 'Sort field',
            example: 'orderDate'
          }
          #swagger.parameters['sortOrder'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            enum: ['ASC', 'DESC'],
            default: 'DESC',
            description: 'Sort direction',
            example: 'DESC'
          }
          #swagger.parameters['timezone'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: true,
            description: 'IANA timezone override (defaults to APP_TZ)',
            example: 'Asia/Singapore'
          }
          #swagger.parameters['CustomerId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by customer ID',
            example: '01942b3a-aaaa-7def-8abc-customer0001'
          }
          #swagger.parameters['ProductMasterId'] = {
            in: 'query',
            required: false,
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Filter by product master ID (order-level existence filter)',
            example: '01942b3a-1234-7def-8abc-123456789abc'
          }

          #swagger.responses[200] = {
            description: 'Order history retrieved successfully',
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
                      description: "Paginated history response",
                      properties: {
                        count: {
                          type: "integer",
                          nullable: false,
                          description: "Total matching orders",
                          example: 612
                        },
                        records: {
                          type: "array",
                          nullable: false,
                          description: "Order history records",
                          items: {
                            type: "object",
                            properties: {
                              id: {
                                type: "integer",
                                nullable: false,
                                description: "Order numeric ID",
                                example: 46
                              },
                              orderCode: {
                                type: "string",
                                nullable: false,
                                description: "Order business code",
                                example: "CODEZERO/2026/05/000046"
                              },
                              orderDate: {
                                type: "string",
                                format: "date-time",
                                nullable: false,
                                description: "Order creation datetime in UTC",
                                example: "2024-12-12T09:30:00Z"
                              },
                              customer: {
                                type: "object",
                                nullable: false,
                                description: "Customer information",
                                properties: {
                                  id: {
                                    type: "string",
                                    format: "uuid",
                                    nullable: false,
                                    description: "Customer ID",
                                    example: "01942b3a-aaaa-7def-8abc-customer0001"
                                  },
                                  company: {
                                    type: "string",
                                    nullable: false,
                                    description: "Customer company name",
                                    example: "Lisa Construction Pte Ltd"
                                  },
                                  name: {
                                    type: "string",
                                    nullable: false,
                                    description: "Customer PIC name",
                                    example: "Lisa Wang"
                                  }
                                }
                              },
                              project: {
                                type: "object",
                                nullable: false,
                                description: "Project information",
                                properties: {
                                  id: {
                                    type: "string",
                                    format: "uuid",
                                    nullable: false,
                                    description: "Project ID",
                                    example: "01942b3a-aaaa-7def-8abc-project0001"
                                  },
                                  name: {
                                    type: "string",
                                    nullable: false,
                                    description: "Project name",
                                    example: "Sunset Residences"
                                  },
                                  code: {
                                    type: "string",
                                    nullable: false,
                                    description: "Project business code",
                                    example: "CODEZERO"
                                  }
                                }
                              },
                              products: {
                                type: "array",
                                nullable: false,
                                description: "Distinct ordered product names (PANEL items)",
                                items: {
                                  type: "string",
                                  nullable: false,
                                  example: "JOE Acryshield"
                                },
                                example: ["JOE Acryshield", "JOE Stonex"]
                              },
                              totalM2: {
                                type: "number",
                                nullable: false,
                                description: "Total ordered panel area in square meters",
                                example: 27
                              },
                              totalPieces: {
                                type: "integer",
                                nullable: false,
                                description: "Total ordered panel pieces",
                                example: 344
                              },
                              status: {
                                type: "string",
                                nullable: false,
                                enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'on_delivery', 'delivered'],
                                description: "Order status",
                                example: "order_confirmed"
                              },
                              deliveryStartDate: {
                                type: "string",
                                format: "date",
                                nullable: false,
                                description: "Requested delivery start date",
                                example: "2024-12-19"
                              },
                              deliveryEndDate: {
                                type: "string",
                                format: "date",
                                nullable: false,
                                description: "Requested delivery end date",
                                example: "2024-12-21"
                              }
                            }
                          }
                        },
                        page: {
                          type: "integer",
                          nullable: false,
                          description: "Current page",
                          example: 1
                        },
                        pageSize: {
                          type: "integer",
                          nullable: false,
                          description: "Page size",
                          example: 10
                        },
                        pageNum: {
                          type: "integer",
                          nullable: false,
                          description: "Total pages",
                          example: 62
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
        const data = await listOrderVolumeTrendHistoryUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }
}

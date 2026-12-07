/**
 * CustomerActivityReportController - Handles report endpoints for customer activity
 */
import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getCustomerActivitySummaryUseCase } from '../../usecases/reports/customerActivity/GetCustomerActivitySummaryUseCase'
import { getCustomerActivityTopCustomersUseCase } from '../../usecases/reports/customerActivity/GetCustomerActivityTopCustomersUseCase'
import { getCustomerActivityTrendUseCase } from '../../usecases/reports/customerActivity/GetCustomerActivityTrendUseCase'
import { listCustomerActivityUseCase } from '../../usecases/reports/customerActivity/ListCustomerActivityUseCase'

export default class CustomerActivityReportController {
  /**
   * Summary report handler.
   */
  async handleSummary(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Customer activity summary'
      #swagger.description = 'Returns summary metrics for customer activity based on PANEL orders within the given date range.'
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
        description: 'IANA timezone override (defaults to APP_TZ)',
        example: 'Asia/Singapore'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'on_delivery', 'delivered'],
        description: 'Order status filter',
        example: 'order_confirmed'
      }
      #swagger.parameters['ProductMasterId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by PANEL ProductMaster ID',
        example: '01942b3a-1234-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Summary retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  description: "Summary metrics",
                  properties: {
                    totalActiveCustomers: { type: "integer", example: 12, description: "Total customers with orders in range" },
                    topCustomerByM2: {
                      type: "object",
                      nullable: true,
                      description: "Top customer by total m² (null if no data)",
                      properties: {
                        id: { type: "string", format: "uuid", description: "Customer ID", example: "01942b3a-aaaa-7def-8abc-customer0001" },
                        company: { type: "string", description: "Customer company name", example: "Prime Build Co" },
                        name: { type: "string", description: "Customer PIC name", example: "Michael Chen" },
                        totalM2: { type: "number", description: "Total m² in range", example: 304.5 }
                      }
                    },
                    avgOrdersPerCustomer: { type: "number", example: 7.5, description: "Average orders per customer in range" }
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
    const data = await getCustomerActivitySummaryUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * Top customers report handler.
   */
  async handleTopCustomers(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Customer activity top customers'
      #swagger.description = 'Returns top customers ranked by selected metric (m² or pieces) for PANEL orders.'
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
      #swagger.parameters['metric'] = {
        in: 'query',
        required: true,
        type: 'string',
        enum: ['m2', 'pieces'],
        description: 'Metric for ranking top customers',
        example: 'm2'
      }
      #swagger.parameters['limit'] = {
        in: 'query',
        required: false,
        type: 'integer',
        description: 'Maximum number of customers to return',
        example: 10
      }
      #swagger.parameters['timezone'] = {
        in: 'query',
        required: false,
        type: 'string',
        description: 'IANA timezone override (defaults to APP_TZ)',
        example: 'Asia/Singapore'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'on_delivery', 'delivered'],
        description: 'Order status filter',
        example: 'order_confirmed'
      }
      #swagger.parameters['ProductMasterId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by PANEL ProductMaster ID',
        example: '01942b3a-1234-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Top customers retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "array",
                  description: "Top customers list",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", format: "uuid", description: "Customer ID", example: "01942b3a-aaaa-7def-8abc-customer0001" },
                      company: { type: "string", description: "Customer company name", example: "Prime Build Co" },
                      name: { type: "string", description: "Customer PIC name", example: "Michael Chen" },
                      value: { type: "number", description: "Metric value for ranking", example: 304.5 }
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
    const data = await getCustomerActivityTopCustomersUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * Trend report handler.
   */
  async handleTrend(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Customer activity monthly trend'
      #swagger.description = 'Returns monthly order counts for PANEL orders within the given date range. Missing months are returned with value 0.'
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
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by customer ID',
        example: '01942b3a-aaaa-7def-8abc-customer0001'
      }
      #swagger.parameters['timezone'] = {
        in: 'query',
        required: false,
        type: 'string',
        description: 'IANA timezone override (defaults to APP_TZ)',
        example: 'Asia/Singapore'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'on_delivery', 'delivered'],
        description: 'Order status filter',
        example: 'order_confirmed'
      }
      #swagger.parameters['ProductMasterId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by PANEL ProductMaster ID',
        example: '01942b3a-1234-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Trend retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "array",
                  description: "Monthly trend buckets",
                  items: {
                    type: "object",
                    properties: {
                      year: { type: "integer", description: "Year component", example: 2026 },
                      month: { type: "integer", description: "Month component (1-12)", example: 1 },
                      value: { type: "integer", description: "Order count in the month", example: 4 }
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
    const data = await getCustomerActivityTrendUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * List report handler.
   */
  async handleList(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Customer activity list'
      #swagger.description = 'Returns paginated customer activity with at-risk status based on last order date.'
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
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['atRiskDays'] = {
            in: 'query',
            required: false,
            type: 'integer',
            description: 'Threshold in days for marking At Risk',
            example: 30
          }
          #swagger.parameters['sortBy'] = {
            in: 'query',
            required: false,
            type: 'string',
            enum: ['lastOrderDate', 'totalOrders', 'totalM2', 'totalPieces', 'company', 'name'],
            description: 'Sort field',
            example: 'lastOrderDate'
          }
          #swagger.parameters['sortOrder'] = {
            in: 'query',
            required: false,
            type: 'string',
            enum: ['ASC', 'DESC'],
            description: 'Sort direction',
            example: 'DESC'
          }
      #swagger.parameters['timezone'] = {
        in: 'query',
        required: false,
        type: 'string',
        description: 'IANA timezone override (defaults to APP_TZ)',
        example: 'Asia/Singapore'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'on_delivery', 'delivered'],
        description: 'Order status filter',
        example: 'order_confirmed'
      }
      #swagger.parameters['ProductMasterId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by PANEL ProductMaster ID',
        example: '01942b3a-1234-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Customer activity list retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  description: "Paginated list",
                  properties: {
                    count: { type: "integer", description: "Total matching records", example: 24 },
                    records: {
                      type: "array",
                      description: "Customer activity rows",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Customer ID", example: "01942b3a-aaaa-7def-8abc-customer0001" },
                          company: { type: "string", description: "Customer company name", example: "Prime Build Co" },
                          name: { type: "string", description: "Customer PIC name", example: "Michael Chen" },
                          totalOrders: { type: "integer", description: "Total orders in range", example: 12 },
                          totalM2: { type: "number", description: "Total m² in range", example: 304.5 },
                          totalPieces: { type: "integer", description: "Total pieces in range", example: 3243 },
                          lastOrderDate: { type: "string", format: "date-time", nullable: true, description: "Last order createdAt in UTC", example: "2026-01-12T10:30:00Z" },
                          activityStatus: { type: "string", enum: ["ACTIVE", "AT_RISK"], description: "Activity status based on atRiskDays", example: "ACTIVE" }
                        }
                      }
                    },
                    page: { type: "integer", description: "Current page", example: 1 },
                    pageSize: { type: "integer", description: "Page size", example: 10 },
                    pageNum: { type: "integer", description: "Total pages", example: 3 }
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
    const data = await listCustomerActivityUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }
}

/**
 * ProductContributionReportController - Handles report endpoints for product contribution
 */
import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getProductContributionSummaryUseCase } from '../../usecases/reports/productContribution/GetProductContributionSummaryUseCase'
import { getProductContributionTopProductsUseCase } from '../../usecases/reports/productContribution/GetProductContributionTopProductsUseCase'
import { listProductContributionUseCase } from '../../usecases/reports/productContribution/ListProductContributionUseCase'

export default class ProductContributionReportController {
  async handleSummary(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Product contribution summary'
      #swagger.description = 'Returns summary metrics for product contribution based on PANEL orders with status order_confirmed within the given date range.'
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
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by customer ID',
        example: '01942b3a-aaaa-7def-8abc-customer0001'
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
                    totalProductsOrdered: { type: "integer", example: 12, description: "Total distinct products in range" },
                    topProductByM2: {
                      type: "object",
                      nullable: true,
                      description: "Top product by total m² (null if no data)",
                      properties: {
                        productName: { type: "string", description: "Product name (latest from product master)", example: "JOE Lightweight Panel" }
                      }
                    },
                    topProductByPieces: {
                      type: "object",
                      nullable: true,
                      description: "Top product by total pieces (null if no data)",
                      properties: {
                        productName: { type: "string", description: "Product name (latest from product master)", example: "JOE Gap Pump" }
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
    const data = await getProductContributionSummaryUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleTopProducts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Product contribution top products'
      #swagger.description = 'Returns top products ranked by selected metric with percentages and an optional Others bucket.'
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
        description: 'Metric for ranking products',
        example: 'm2'
      }
      #swagger.parameters['limit'] = {
        in: 'query',
        required: false,
        type: 'integer',
        description: 'Maximum number of products to return (default 10)',
        example: 10
      }
      #swagger.parameters['timezone'] = {
        in: 'query',
        required: false,
        type: 'string',
        description: 'IANA timezone override (defaults to APP_TZ)',
        example: 'Asia/Singapore'
      }
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by customer ID',
        example: '01942b3a-aaaa-7def-8abc-customer0001'
      }

      #swagger.responses[200] = {
        description: 'Top products retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  properties: {
                    items: {
                      type: "array",
                      description: "Top products by selected metric",
                      items: {
                        type: "object",
                        properties: {
                          productCode: { type: "string", description: "Product code (latest from product master)", example: "PX-100-600-7X64" },
                          productName: { type: "string", description: "Product name (latest from product master)", example: "JOE Lightweight Panel" },
                          value: { type: "number", description: "Metric value for ranking", example: 304.5 },
                          percentage: { type: "number", description: "Percentage of total metric", example: 12.3 }
                        }
                      }
                    },
                    others: {
                      type: "object",
                      nullable: true,
                      description: "Aggregated Others bucket (null if none)",
                      properties: {
                        productCode: { type: "string", description: "Others label", example: "OTHERS" },
                        productName: { type: "string", description: "Others label", example: "Others" },
                        value: { type: "number", description: "Others metric value", example: 120.5 },
                        percentage: { type: "number", description: "Others percentage of total metric", example: 18.7 }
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
    const data = await getProductContributionTopProductsUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  async handleList(req: Request, res: Response) {
    /*
      #swagger.tags = ['Reports']
      #swagger.summary = 'Product contribution list'
      #swagger.description = 'Returns paginated product contribution detail at item level with contribution percentage based on selected metric.'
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
        description: 'Metric for contribution percentage and default sort',
        example: 'pieces'
      }
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['sortBy'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['totalOrders', 'totalM2', 'totalPieces', 'productName', 'itemCode'],
        description: 'Sort field',
        example: 'totalPieces'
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
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        required: false,
        type: 'string',
        format: 'uuid',
        description: 'Filter by customer ID',
        example: '01942b3a-aaaa-7def-8abc-customer0001'
      }

      #swagger.responses[200] = {
        description: 'Product contribution list retrieved successfully',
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
                      description: "Product contribution rows",
                      items: {
                        type: "object",
                        properties: {
                          itemCode: { type: "string", description: "Item code (item level)", example: "PC0800500500025ON00" },
                          productName: { type: "string", description: "Product name (snapshot)", example: "JOE Lightweight Panel" },
                          totalOrders: { type: "integer", description: "Total orders in range", example: 12 },
                          totalM2: { type: "number", description: "Total m² in range", example: 304.5 },
                          totalPieces: { type: "integer", description: "Total pieces in range", example: 3243 },
                          contributionPercentage: { type: "number", description: "Contribution percentage based on selected metric", example: 12.3 }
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
    const data = await listProductContributionUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }
}

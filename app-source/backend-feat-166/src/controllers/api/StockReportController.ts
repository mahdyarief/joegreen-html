import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getStockReportSummaryUseCase } from '../../usecases/stockReport/GetStockReportSummaryUseCase'
import { listStockReportBatchesUseCase } from '../../usecases/stockReport/ListStockReportBatchesUseCase'

export default class StockReportController {
    /** Forward untrusted filters and trusted auth context separately; the use case owns report rules. */
    async handleSummary(req: Request, res: Response) {
        /*
          #swagger.tags = ['StockReport']
          #swagger.summary = 'Get Stock Report period summary'
          #swagger.description = 'Requires inventory.stock_report.read. Compares cutoff-eligible bundles created versus unique normal Stock In bundles scanned inside the selected period, including older batches and adjustment result batches. This is not same-batch completion or backlog. Scans undone and bundles invalidated by the end-date cutoff are excluded; events after cutoff do not rewrite earlier reports. Ordinary Stock Out does not erase Stock In. Do not sum daily cards to compute a range. Summary covers all matching data, independent of table pagination. Unknown query fields are ignored. No request body.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['dateFrom'] = { $ref: '#/components/parameters/stockReportDateFrom' }
          #swagger.parameters['dateTo'] = { $ref: '#/components/parameters/stockReportDateTo' }
          #swagger.parameters['timezone'] = { $ref: '#/components/parameters/stockReportTimezone' }
          #swagger.responses[200] = {
            description: 'Period summary, including zero-data success. Summary and batch list are independent live reads, not a shared atomic snapshot.',
            content: {
              'application/json': {
                schema: {
                  type: 'object', nullable: false, required: ['message', 'data'],
                  description: 'Stock Report summary success envelope',
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Localized success message', example: 'Data retrieved successfully' },
                    data: { $ref: '#/components/schemas/StockReportSummary' }
                  }
                },
                examples: {
                  overPlan: {
                    summary: 'Four planned bundles, six scans including older batches',
                    value: { message: 'Data retrieved successfully', data: { plannedBundles: 4, scannedInBundles: 6, notScannedBundles: 0, percentageScanned: 150 } }
                  },
                  noPlansWithScans: {
                    summary: 'Scans without new plans; percentage remains null',
                    value: { message: 'Data retrieved successfully', data: { plannedBundles: 0, scannedInBundles: 3, notScannedBundles: 0, percentageScanned: null } }
                  },
                  empty: {
                    summary: 'No eligible creation or Stock In activity',
                    value: { message: 'Data retrieved successfully', data: { plannedBundles: 0, scannedInBundles: 0, notScannedBundles: 0, percentageScanned: null } }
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
        const data = await getStockReportSummaryUseCase.execute({ query: req.query, actor: res.locals.userActive })
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }

    /** Preserve the paginated envelope without deriving card totals from the current page. */
    async handleBatches(req: Request, res: Response) {
        /*
          #swagger.tags = ['StockReport']
          #swagger.summary = 'List Stock Report batches'
          #swagger.description = 'Requires inventory.stock_report.read. One row per batch created OR with a qualifying normal Stock In within the selected period. Creation includes empty and all-invalid batches. Undo-only and source-adjustment-only events do not select a batch. Result batches can enter by creation. Rows show cumulative eligible unique-bundle/PCS progress through the period end, not only scans inside it. Later undo/invalidity does not change earlier cutoff reports. Last Scan is latest qualifying IN WITHIN the period; null if none, even with earlier cumulative progress. Original totals remain unchanged; valid/invalid counts use cutoff events. Ordered createdAt DESC, id DESC. No Yard/Lane, user/status filter or request body. Unknown query fields are ignored.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['dateFrom'] = { $ref: '#/components/parameters/stockReportDateFrom' }
          #swagger.parameters['dateTo'] = { $ref: '#/components/parameters/stockReportDateTo' }
          #swagger.parameters['timezone'] = { $ref: '#/components/parameters/stockReportTimezone' }
          #swagger.parameters['page'] = {
            in: 'query', required: false,
            description: 'One-based safe integer page. Offset (page - 1) * pageSize must be safe. Beyond-last pages return empty records and the actual total.', example: 1,
            '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 9007199254740991, default: 1, example: 1 }
          }
          #swagger.parameters['pageSize'] = {
            in: 'query', required: false,
            description: 'Number of unique batches per page; does not change summary population.', example: 10,
            '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 100, default: 10, example: 10 }
          }
          #swagger.responses[200] = {
            description: 'Paginated batches. Page/count and summary are live reads, not a guaranteed common snapshot during concurrent stock changes.',
            content: {
              'application/json': {
                schema: {
                  type: 'object', nullable: false, required: ['message', 'data'],
                  description: 'Stock Report batch list success envelope',
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Localized success message', example: 'Data retrieved successfully' },
                    data: { $ref: '#/components/schemas/StockReportBatchList' }
                  }
                },
                examples: {
                  noValidBundles: {
                    summary: 'Created in period but all five bundles are invalid by cutoff; N/A, not Full',
                    value: {
                      message: 'Data retrieved successfully',
                      data: {
                        count: 1, page: 1, pageSize: 10, pageNum: 1,
                        records: [{
                          id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001',
                          Item: {
                            id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC10064076003000W30',
                            ProductMasterId: '0198f2c1-9300-7000-8000-000000000005', lengthMm: 3000,
                            ProductMaster: { id: '0198f2c1-9300-7000-8000-000000000005', category: 'PANEL', name: 'Joe Green Wall Panel', displaySpecification: null }
                          },
                          createdAt: '2026-10-01T01:00:00.000Z', totalBundles: 5, totalPieces: 25,
                          validBundles: 0, validPieces: 0, invalidBundles: 5, invalidPieces: 25,
                          stockIn: { bundles: 0, pieces: 0, status: 'NOT_APPLICABLE', statusLabel: 'N/A' },
                          lastStockInAt: null
                        }]
                      }
                    }
                  },
                  empty: {
                    summary: 'No matching batches',
                    value: { message: 'Data retrieved successfully', data: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 } }
                  },
                  beyondLastPage: {
                    summary: 'Page outside matching records retains total',
                    value: { message: 'Data retrieved successfully', data: { count: 1, records: [], page: 2, pageSize: 10, pageNum: 1 } }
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
        const data = await listStockReportBatchesUseCase.execute({ query: req.query, actor: res.locals.userActive })
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }
}

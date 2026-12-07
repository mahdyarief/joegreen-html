import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { listScanHistoryUseCase } from '../../usecases/scanReport/ListScanHistoryUseCase'

export default class ScanReportController {
    /** Keep HTTP formatting here; the use case validates filters and enforces the trusted actor's scope. */
    async handleHistory(req: Request, res: Response) {
        /*
          #swagger.tags = ['ScanReport']
          #swagger.summary = 'List scan history per user'
          #swagger.description = 'Lists successful normal BATCH Stock In and manual Stock Out activities per bundle, newest first. Excludes compensation, adjustment and legacy order-linked movements. Original scans remain visible after undo without an undo marker. Requires inventory.scan_report.read_all or inventory.scan_report.read_own. Read All may select any historical actor; Read Own is always restricted to the authenticated account. Current names and roles are returned, including retained soft-deleted references; current bundle status does not filter history. Unknown query fields are ignored.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['dateFrom'] = {
            in: 'query', required: true,
            description: 'Inclusive start date in the requested timezone, YYYY-MM-DD, between 1001-01-01 and 9998-12-31. FE defaults to today. Range must not exceed 3 calendar months with month-end clamping.',
            example: '2026-10-18',
            '@schema': { type: 'string', format: 'date', nullable: false, example: '2026-10-18' }
          }
          #swagger.parameters['dateTo'] = {
            in: 'query', required: true,
            description: 'Inclusive end date in the requested timezone, YYYY-MM-DD, between 1001-01-01 and 9998-12-31. Must be on/after dateFrom and no later than dateFrom plus 3 calendar months. FE defaults to today.',
            example: '2026-10-18',
            '@schema': { type: 'string', format: 'date', nullable: false, example: '2026-10-18' }
          }
          #swagger.parameters['timezone'] = {
            in: 'query', required: false,
            description: 'Supported IANA timezone for local date boundaries. Trimmed; numeric offsets are rejected. Omitted uses APP_TZ (Asia/Singapore by default). Response timestamps remain UTC; FE formats them in this same timezone.',
            example: 'Asia/Jakarta',
            '@schema': { type: 'string', nullable: false, minLength: 1, maxLength: 100, example: 'Asia/Jakarta' }
          }
          #swagger.parameters['userId'] = {
            in: 'query', required: false,
            description: 'Actor account UUID. Read All: omitted means all actors, supplied means that actor, including historical actors no longer dropdown-eligible. Read Own: omitted or own UUID means self; another UUID returns 403. A well-formed unknown UUID returns an empty list for Read All.',
            example: '0198f2c1-9300-7000-8000-000000000001',
            '@schema': { type: 'string', format: 'uuid', nullable: false, example: '0198f2c1-9300-7000-8000-000000000001' }
          }
          #swagger.parameters['page'] = {
            in: 'query', required: false,
            description: 'One-based safe integer page. Computed (page - 1) * pageSize must also be a safe integer; unsafe offsets return 422. Beyond-last pages return empty records with the actual total.',
            example: 1,
            '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 9007199254740991, default: 1, example: 1 }
          }
          #swagger.parameters['pageSize'] = {
            in: 'query', required: false,
            description: 'Number of bundle activities per page, not movement headers or distinct bundles.',
            example: 10,
            '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 100, default: 10, example: 10 }
          }
          #swagger.responses[200] = {
            description: 'Paginated scan activities. Empty results remain a successful response. Page and count are live reads, not a guaranteed single snapshot during concurrent scans.',
            content: {
              'application/json': {
                examples: {
                  stockIn: {
                    summary: 'Stock In activity with current actor and role',
                    value: {
                      message: 'Data retrieved successfully',
                      data: {
                        count: 1, page: 1, pageSize: 10, pageNum: 1,
                        records: [{
                          activityId: 125, movementId: 50, createdAt: '2026-10-18T07:12:00.000Z', movementType: 'IN', piecesCount: 5,
                          user: { id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian', roleName: 'Production Leader' },
                          bundle: { id: '0198f2c1-9300-7000-8000-000000000002', bundleCode: 'PC20064146001000W60-0008' },
                          batch: { id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001' },
                          item: { id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC20064146001000W60', name: 'Joe Green Wall Panel' }
                        }]
                      }
                    }
                  },
                  legacyActor: {
                    summary: 'Stock Out activity without a recorded actor',
                    value: {
                      message: 'Data retrieved successfully',
                      data: {
                        count: 1, page: 1, pageSize: 10, pageNum: 1,
                        records: [{
                          activityId: 126, movementId: 51, createdAt: '2026-10-18T07:15:00.000Z', movementType: 'OUT', piecesCount: 5,
                          user: null,
                          bundle: { id: '0198f2c1-9300-7000-8000-000000000002', bundleCode: 'PC20064146001000W60-0008' },
                          batch: { id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001' },
                          item: { id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC20064146001000W60', name: 'Joe Green Wall Panel' }
                        }]
                      }
                    }
                  },
                  missingRole: {
                    summary: 'Recorded actor with unavailable current role',
                    value: {
                      message: 'Data retrieved successfully',
                      data: {
                        count: 1, page: 1, pageSize: 10, pageNum: 1,
                        records: [{
                          activityId: 125, movementId: 50, createdAt: '2026-10-18T07:12:00.000Z', movementType: 'IN', piecesCount: 5,
                          user: { id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian', roleName: null },
                          bundle: { id: '0198f2c1-9300-7000-8000-000000000002', bundleCode: 'PC20064146001000W60-0008' },
                          batch: { id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001' },
                          item: { id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC20064146001000W60', name: 'Joe Green Wall Panel' }
                        }]
                      }
                    }
                  },
                  empty: {
                    summary: 'No matching activities',
                    value: { message: 'Data retrieved successfully', data: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 } }
                  }
                },
                schema: {
                  type: 'object', nullable: false, required: ['message', 'data'],
                  description: 'Successful scan history response',
                  example: { message: 'Data retrieved successfully', data: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 } },
                  properties: {
                    message: {
                      type: 'string', nullable: false, description: 'Localized success message',
                      example: 'Data retrieved successfully'
                    },
                    data: {
                      type: 'object', nullable: false,
                      required: ['count', 'records', 'page', 'pageSize', 'pageNum'],
                      description: 'Bundle activity page and pagination metadata',
                      example: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 },
                      properties: {
                        count: {
                          type: 'integer', nullable: false, minimum: 0,
                          description: 'Total matching bundle activities across all pages; also used for Total scan activities. The same bundle can count more than once.',
                          example: 24
                        },
                        records: {
                          type: 'array', nullable: false,
                          description: 'Activity rows ordered by movement createdAt DESC, movement id DESC, detail id DESC',
                          example: [],
                          items: {
                            type: 'object', nullable: false,
                            required: ['activityId', 'movementId', 'createdAt', 'movementType', 'piecesCount', 'user', 'bundle', 'batch', 'item'],
                            description: 'One successfully recorded bundle activity',
                            example: {
                              activityId: 125, movementId: 50, createdAt: '2026-10-18T07:12:00.000Z', movementType: 'IN', piecesCount: 5,
                              user: { id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian', roleName: 'Production Leader' },
                              bundle: { id: '0198f2c1-9300-7000-8000-000000000002', bundleCode: 'PC20064146001000W60-0008' },
                              batch: { id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001' },
                              item: { id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC20064146001000W60', name: 'Joe Green Wall Panel' }
                            },
                            properties: {
                              activityId: {
                                type: 'integer', nullable: false, minimum: 1,
                                description: 'Stock Movement Bundle detail ID; stable table row identity', example: 125
                              },
                              movementId: {
                                type: 'integer', nullable: false, minimum: 1,
                                description: 'Parent Stock Movement numeric ID', example: 50
                              },
                              createdAt: {
                                type: 'string', format: 'date-time', nullable: false,
                                description: 'Movement recording time in UTC ISO, not the individual device scan time',
                                example: '2026-10-18T07:12:00.000Z'
                              },
                              movementType: {
                                type: 'string', nullable: false, enum: ['IN', 'OUT'],
                                description: 'Activity direction; FE displays Stock In or Stock Out', example: 'IN'
                              },
                              piecesCount: {
                                type: 'integer', nullable: false, minimum: 0, maximum: 65535,
                                description: 'Activity PCS snapshot from StockMovementBundle.piecesCount, not movement-header qty or current bundle quantity. FE Quantity column uses this value.', example: 5
                              },
                              user: {
                                type: 'object', nullable: true, required: ['id', 'fullName', 'roleName'],
                                description: 'Actor current persisted identity; null when no actor was recorded. Inactive or soft-deleted accounts remain historical actors.',
                                example: { id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian', roleName: 'Production Leader' },
                                properties: {
                                  id: {
                                    type: 'string', format: 'uuid', nullable: false,
                                    description: 'Actor account UUID', example: '0198f2c1-9300-7000-8000-000000000001'
                                  },
                                  fullName: {
                                    type: 'string', nullable: false, maxLength: 120,
                                    description: 'Current persisted actor full name', example: 'Rian'
                                  },
                                  roleName: {
                                    type: 'string', nullable: true, maxLength: 50,
                                    description: 'Current persisted role name, not a historical snapshot; null when unavailable', example: 'Production Leader'
                                  }
                                }
                              },
                              bundle: {
                                type: 'object', nullable: false, required: ['id', 'bundleCode'],
                                description: 'Bundle that participated in this activity',
                                example: { id: '0198f2c1-9300-7000-8000-000000000002', bundleCode: 'PC20064146001000W60-0008' },
                                properties: {
                                  id: { type: 'string', format: 'uuid', nullable: false, description: 'QR Bundle UUID', example: '0198f2c1-9300-7000-8000-000000000002' },
                                  bundleCode: { type: 'string', nullable: false, maxLength: 40, description: 'Bundle QR code', example: 'PC20064146001000W60-0008' }
                                }
                              },
                              batch: {
                                type: 'object', nullable: false, required: ['id', 'batchCode'],
                                description: 'QR Batch containing the bundle',
                                example: { id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001' },
                                properties: {
                                  id: { type: 'string', format: 'uuid', nullable: false, description: 'QR Batch UUID', example: '0198f2c1-9300-7000-8000-000000000003' },
                                  batchCode: { type: 'string', nullable: false, maxLength: 30, description: 'QR Batch display code', example: 'BATCH-26100001' }
                                }
                              },
                              item: {
                                type: 'object', nullable: false, required: ['id', 'itemCode', 'name'],
                                description: 'Stock item and current product name, including retained soft-deleted Product Master references',
                                example: { id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC20064146001000W60', name: 'Joe Green Wall Panel' },
                                properties: {
                                  id: { type: 'string', format: 'uuid', nullable: false, description: 'Item UUID', example: '0198f2c1-9300-7000-8000-000000000004' },
                                  itemCode: { type: 'string', nullable: false, maxLength: 40, description: 'Concrete stock item code', example: 'PC20064146001000W60' },
                                  name: { type: 'string', nullable: false, maxLength: 150, description: 'Current Product Master name', example: 'Joe Green Wall Panel' }
                                }
                              }
                            }
                          }
                        },
                        page: { type: 'integer', nullable: false, minimum: 1, description: 'Requested one-based page', example: 1 },
                        pageSize: { type: 'integer', nullable: false, minimum: 1, maximum: 100, description: 'Requested or default activity page size', example: 10 },
                        pageNum: { type: 'integer', nullable: false, minimum: 0, description: 'Ceiling of count divided by pageSize; zero when count is zero', example: 3 }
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
        const data = await listScanHistoryUseCase.execute({
            query: req.query,
            actor: res.locals.userActive,
        })
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }
}

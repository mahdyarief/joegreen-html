import { Request, Response } from "express";

import ApiController from "../../core/ApiController";
import { langHelper } from "../../helpers/LangHelper";
import { serviceUnavailable } from "../../helpers/ErrorHelper";
import {
    enqueueBcBsoPullSyncUseCase,
    enqueueBcCustomerImportUseCase,
    enqueueBcCustomerPullSyncUseCase,
    enqueueBcItemImportUseCase,
    enqueueBcItemPullSyncUseCase,
    enqueueBcProjectImportUseCase,
    getBcIntegrationLogDetailUseCase,
    getBcIntegrationLogSummaryUseCase,
    getBcBsoPullSyncStatusUseCase,
    getBcCustomerImportStatusUseCase,
    getBcCustomerPullSyncStatusUseCase,
    getBcItemImportStatusUseCase,
    getBcItemPullSyncStatusUseCase,
    getBcProjectImportStatusUseCase,
    getBcProdOrderPullSyncStatusUseCase,
    listBcIntegrationLogsUseCase,
    retryBcIntegrationLogUseCase,
    searchBcItemsUseCase,
    searchBcProjectsUseCase,
    searchBcCustomersUseCase,
} from "../../usecases/bcIntegration";

export class BcIntegrationController extends ApiController {
    async handleListBcIntegrationLogs(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'List BC integration logs'
      #swagger.description = 'Returns paginated run-level integration logs for Settings > BC Integration Logs. Retry actions also consider current outbox eligibility for relevant push sources using bounded page-level enrichment. Cancelled outboxes and already-undone Stock Movement sources cannot be retried; action field shapes are unchanged.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['page'] = { in: 'query', required: false, type: 'integer', nullable: false, minimum: 1, default: 1, example: 1, description: 'Page number.' }
      #swagger.parameters['pageSize'] = { in: 'query', required: false, type: 'integer', nullable: false, minimum: 1, maximum: 100, default: 10, example: 10, description: 'Number of records per page.' }
      #swagger.parameters['search'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 150, example: 'SO-00001', description: 'Optional keyword for run id, source id, reference id, queue job id, error code, or error message.' }
      #swagger.parameters['searchField'] = { in: 'query', required: false, description: 'Limits keyword matching to one operational field. ALL preserves the broad search behavior.', schema: { '@enum': ['ALL', 'RUN_ID', 'SOURCE_ID', 'REFERENCE_ID', 'QUEUE_JOB_ID', 'ERROR'], default: 'ALL', example: 'SOURCE_ID' } }
      #swagger.parameters['direction'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['BC_TO_EORDERING', 'EORDERING_TO_BC'], example: 'BC_TO_EORDERING', description: 'Integration data direction.' }
      #swagger.parameters['domain'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['CUSTOMER', 'ITEM', 'BLANKET_SALES_ORDER', 'PRODUCTION_ORDER', 'RESOURCE', 'INVENTORY_BALANCE', 'SO_STAGING', 'PRODUCTION_ENTRY', 'SYSTEM'], example: 'CUSTOMER', description: 'Business domain being synchronized.' }
      #swagger.parameters['action'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['PULL', 'IMPORT', 'PUSH'], example: 'PULL', description: 'Integration action type.' }
      #swagger.parameters['status'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['PENDING', 'PROCESSING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED'], example: 'FAILED', description: 'Persisted run status.' }
      #swagger.parameters['triggerType'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['MANUAL', 'SCHEDULED', 'EVENT', 'RETRY'], example: 'MANUAL', description: 'How the integration run was started.' }
      #swagger.parameters['retryable'] = { in: 'query', required: false, type: 'boolean', nullable: true, example: true, description: 'Filter retryable or non-retryable runs.' }
      #swagger.parameters['createdFrom'] = { in: 'query', required: false, type: 'string', format: 'date-time', nullable: true, example: '2026-07-01T00:00:00.000Z', description: 'Inclusive created-at lower bound.' }
      #swagger.parameters['createdTo'] = { in: 'query', required: false, type: 'string', format: 'date-time', nullable: true, example: '2026-07-31T23:59:59.999Z', description: 'Inclusive created-at upper bound.' }
      #swagger.responses[200] = {
        description: 'BC integration logs retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Paginated BC integration log result.",
                  properties: {
                    count: { type: "integer", nullable: false, example: 25, description: "Total number of matching run records." },
                    records: {
                      type: "array",
                      nullable: false,
                      description: "Current page of run-level integration logs.",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", nullable: false, example: "123", description: "Integration run ID." },
                          direction: { type: "string", nullable: false, enum: ["BC_TO_EORDERING", "EORDERING_TO_BC"], example: "BC_TO_EORDERING", description: "Integration data direction." },
                          directionLabel: { type: "string", nullable: false, example: "BC to E-Ordering", description: "Admin-friendly direction label." },
                          domain: { type: "string", nullable: false, enum: ["CUSTOMER", "ITEM", "BLANKET_SALES_ORDER", "PRODUCTION_ORDER", "RESOURCE", "INVENTORY_BALANCE", "SO_STAGING", "PRODUCTION_ENTRY", "SYSTEM"], example: "CUSTOMER", description: "Business domain." },
                          domainLabel: { type: "string", nullable: false, example: "Customer", description: "Admin-friendly domain label." },
                          action: { type: "string", nullable: false, enum: ["PULL", "IMPORT", "PUSH"], example: "PULL", description: "Integration action." },
                          actionLabel: { type: "string", nullable: false, example: "Pull", description: "Admin-friendly action label." },
                          activityLabel: { type: "string", nullable: false, example: "Pull Customer", description: "Combined action and domain label for list display." },
                          triggerType: { type: "string", nullable: false, enum: ["MANUAL", "SCHEDULED", "EVENT", "RETRY"], example: "MANUAL", description: "Run trigger source." },
                          triggerTypeLabel: { type: "string", nullable: false, example: "Manual", description: "Admin-friendly trigger label." },
                          status: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"], example: "FAILED", description: "Persisted run status." },
                          statusLabel: { type: "string", nullable: false, example: "Failed", description: "Admin-friendly persisted status label." },
                          displayStatus: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED", "STALE"], example: "FAILED", description: "Status shown to admin; stale is derived for old pending/processing runs." },
                          displayStatusLabel: { type: "string", nullable: false, example: "Failed", description: "Admin-friendly display status label." },
                          sourceType: { type: "string", nullable: true, example: "ORDER", description: "Local source entity type when available." },
                          sourceId: { type: "string", nullable: true, example: "10001", description: "Local source entity ID when available." },
                          referenceType: { type: "string", nullable: true, enum: ["OUTBOX"], example: "OUTBOX", description: "Detail reference type when the run links to another integration table." },
                          referenceId: { type: "string", nullable: true, example: "321", description: "Detail reference ID, such as outbox ID." },
                          queueName: { type: "string", nullable: true, example: "BC_MASTER_PULL_SYNC", description: "BullMQ queue name." },
                          queueJobId: { type: "string", nullable: true, example: "456", description: "BullMQ job ID." },
                          totalCount: { type: "integer", nullable: false, example: 10, description: "Total processed item count for this run." },
                          successCount: { type: "integer", nullable: false, example: 8, description: "Number of successful items." },
                          failedCount: { type: "integer", nullable: false, example: 2, description: "Number of failed items." },
                          skippedCount: { type: "integer", nullable: false, example: 0, description: "Number of skipped items." },
                          retryable: { type: "boolean", nullable: false, example: true, description: "Whether the latest failure is retryable." },
                          retryCount: { type: "integer", nullable: false, example: 0, description: "Number of retry attempts recorded on the run." },
                          lastErrorCode: { type: "string", nullable: true, example: "BC_TIMEOUT", description: "Latest sanitized error code." },
                          lastErrorMessage: { type: "string", nullable: true, example: "Business Central request timed out", description: "Latest sanitized error message." },
                          startedAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-17T01:00:10.000Z", description: "Timestamp when processing started." },
                          finishedAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-17T01:00:40.000Z", description: "Timestamp when processing finished." },
                          createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T01:00:00.000Z", description: "Run creation timestamp." },
                          updatedAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T01:00:40.000Z", description: "Run last update timestamp." },
                          actions: {
                            type: "object",
                            nullable: false,
                            description: "Available admin actions for this run.",
                            properties: {
                              canRetry: { type: "boolean", nullable: false, example: true, description: "True when retry is available from Log Center." },
                              retryDisabledReason: { type: "string", nullable: true, example: null, description: "Reason retry is unavailable, or null when retry is available." }
                            }
                          }
                        }
                      }
                    },
                    page: { type: "integer", nullable: false, example: 1, description: "Current page number." },
                    pageSize: { type: "integer", nullable: false, example: 10, description: "Applied page size." },
                    pageNum: { type: "integer", nullable: false, example: 3, description: "Total number of pages." }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await listBcIntegrationLogsUseCase.execute(req.query);

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleGetBcIntegrationLogSummary(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC integration log summary'
      #swagger.description = 'Returns lightweight aggregate counts for Settings > BC Integration Logs using the same filters as the list endpoint.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 150, example: 'SO-00001', description: 'Optional keyword using the same search behavior as list logs.' }
      #swagger.parameters['searchField'] = { in: 'query', required: false, description: 'Limits keyword matching to one operational field. ALL preserves the broad search behavior.', schema: { '@enum': ['ALL', 'RUN_ID', 'SOURCE_ID', 'REFERENCE_ID', 'QUEUE_JOB_ID', 'ERROR'], default: 'ALL', example: 'SOURCE_ID' } }
      #swagger.parameters['direction'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['BC_TO_EORDERING', 'EORDERING_TO_BC'], example: 'BC_TO_EORDERING', description: 'Integration data direction.' }
      #swagger.parameters['domain'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['CUSTOMER', 'ITEM', 'BLANKET_SALES_ORDER', 'PRODUCTION_ORDER', 'RESOURCE', 'INVENTORY_BALANCE', 'SO_STAGING', 'PRODUCTION_ENTRY', 'SYSTEM'], example: 'CUSTOMER', description: 'Business domain being synchronized.' }
      #swagger.parameters['action'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['PULL', 'IMPORT', 'PUSH'], example: 'PULL', description: 'Integration action type.' }
      #swagger.parameters['status'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['PENDING', 'PROCESSING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED'], example: 'FAILED', description: 'Persisted run status.' }
      #swagger.parameters['triggerType'] = { in: 'query', required: false, type: 'string', nullable: true, enum: ['MANUAL', 'SCHEDULED', 'EVENT', 'RETRY'], example: 'MANUAL', description: 'How the integration run was started.' }
      #swagger.parameters['retryable'] = { in: 'query', required: false, type: 'boolean', nullable: true, example: true, description: 'Filter retryable or non-retryable runs.' }
      #swagger.parameters['createdFrom'] = { in: 'query', required: false, type: 'string', format: 'date-time', nullable: true, example: '2026-07-01T00:00:00.000Z', description: 'Inclusive created-at lower bound.' }
      #swagger.parameters['createdTo'] = { in: 'query', required: false, type: 'string', format: 'date-time', nullable: true, example: '2026-07-31T23:59:59.999Z', description: 'Inclusive created-at upper bound.' }
      #swagger.responses[200] = {
        description: 'BC integration log summary retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Aggregate summary for the selected filters.",
                  properties: {
                    totalCount: { type: "integer", nullable: false, example: 25, description: "Total matching run records." },
                    pendingCount: { type: "integer", nullable: false, example: 1, description: "Number of pending runs." },
                    processingCount: { type: "integer", nullable: false, example: 2, description: "Number of processing runs." },
                    successCount: { type: "integer", nullable: false, example: 18, description: "Number of successful runs." },
                    partialSuccessCount: { type: "integer", nullable: false, example: 1, description: "Number of partially successful runs." },
                    failedCount: { type: "integer", nullable: false, example: 2, description: "Number of failed runs." },
                    retryScheduledCount: { type: "integer", nullable: false, example: 1, description: "Number of retry-scheduled runs." },
                    cancelledCount: { type: "integer", nullable: false, example: 0, description: "Number of cancelled or skipped runs." },
                    retryableCount: { type: "integer", nullable: false, example: 3, description: "Number of runs marked retryable." },
                    byStatus: {
                      type: "array",
                      nullable: false,
                      description: "Grouped run counts by persisted status.",
                      items: {
                        type: "object",
                        properties: {
                          status: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"], example: "SUCCESS", description: "Persisted run status." },
                          count: { type: "integer", nullable: false, example: 18, description: "Number of runs for this status." }
                        }
                      }
                    },
                    byDomain: {
                      type: "array",
                      nullable: false,
                      description: "Grouped run counts by business domain.",
                      items: {
                        type: "object",
                        properties: {
                          domain: { type: "string", nullable: false, enum: ["CUSTOMER", "ITEM", "BLANKET_SALES_ORDER", "PRODUCTION_ORDER", "RESOURCE", "INVENTORY_BALANCE", "SO_STAGING", "PRODUCTION_ENTRY", "SYSTEM"], example: "CUSTOMER", description: "Business domain." },
                          count: { type: "integer", nullable: false, example: 10, description: "Number of runs for this domain." }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await getBcIntegrationLogSummaryUseCase.execute(
            req.query,
        );

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleGetBcIntegrationLogDetail(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC integration log detail'
      #swagger.description = 'Returns one run-level log plus bounded detail rows. Pull/import details come from tb_bc_sync_logs; push SO details come from outbox and SO staging entry logs. Retry actions also use current outbox eligibility; cancelled outboxes and already-undone Stock Movement sources cannot be retried. Action field shapes remain unchanged.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['runId'] = { in: 'path', required: true, type: 'integer', nullable: false, minimum: 1, example: 123, description: 'Integration run ID.' }
      #swagger.responses[200] = {
        description: 'BC integration log detail retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Integration run detail.",
                  properties: {
                    run: {
                      type: "object",
                      nullable: false,
                      description: "Run-level summary and admin display fields.",
                      properties: {
                        id: { type: "string", nullable: false, example: "123", description: "Integration run ID." },
                        activityLabel: { type: "string", nullable: false, example: "Push Sales Order", description: "Combined admin-friendly activity label." },
                        direction: { type: "string", nullable: false, enum: ["BC_TO_EORDERING", "EORDERING_TO_BC"], example: "EORDERING_TO_BC", description: "Integration data direction." },
                        directionLabel: { type: "string", nullable: false, example: "E-Ordering to BC", description: "Admin-friendly direction label." },
                        domain: { type: "string", nullable: false, enum: ["CUSTOMER", "ITEM", "BLANKET_SALES_ORDER", "PRODUCTION_ORDER", "RESOURCE", "INVENTORY_BALANCE", "SO_STAGING", "PRODUCTION_ENTRY", "SYSTEM"], example: "SO_STAGING", description: "Business domain." },
                        domainLabel: { type: "string", nullable: false, example: "Sales Order", description: "Admin-friendly domain label." },
                        action: { type: "string", nullable: false, enum: ["PULL", "IMPORT", "PUSH"], example: "PUSH", description: "Integration action." },
                        actionLabel: { type: "string", nullable: false, example: "Push", description: "Admin-friendly action label." },
                        triggerType: { type: "string", nullable: false, enum: ["MANUAL", "SCHEDULED", "EVENT", "RETRY"], example: "EVENT", description: "Run trigger source." },
                        triggerTypeLabel: { type: "string", nullable: false, example: "System Event", description: "Admin-friendly trigger label." },
                        status: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"], example: "FAILED", description: "Persisted run status." },
                        statusLabel: { type: "string", nullable: false, example: "Failed", description: "Admin-friendly persisted status label." },
                        displayStatus: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "PARTIAL_SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED", "STALE"], example: "FAILED", description: "Admin display status." },
                        displayStatusLabel: { type: "string", nullable: false, example: "Failed", description: "Admin-friendly display status label." },
                        sourceType: { type: "string", nullable: true, example: "ORDER", description: "Local source entity type." },
                        sourceId: { type: "string", nullable: true, example: "10001", description: "Local source entity ID." },
                        referenceType: { type: "string", nullable: true, enum: ["OUTBOX"], example: "OUTBOX", description: "Reference type for technical detail lookup." },
                        referenceId: { type: "string", nullable: true, example: "321", description: "Reference ID for technical detail lookup." },
                        queueName: { type: "string", nullable: true, example: "BC_PUSH_OUTBOX", description: "BullMQ queue name." },
                        queueJobId: { type: "string", nullable: true, example: "456", description: "BullMQ job ID." },
                        totalCount: { type: "integer", nullable: false, example: 4, description: "Total processed item count." },
                        successCount: { type: "integer", nullable: false, example: 3, description: "Successful item count." },
                        failedCount: { type: "integer", nullable: false, example: 1, description: "Failed item count." },
                        skippedCount: { type: "integer", nullable: false, example: 0, description: "Skipped item count." },
                        retryable: { type: "boolean", nullable: false, example: true, description: "Whether latest failure is retryable." },
                        retryCount: { type: "integer", nullable: false, example: 0, description: "Retry attempts recorded on this run." },
                        lastErrorCode: { type: "string", nullable: true, example: "BC_VALIDATION_ERROR", description: "Latest sanitized error code." },
                        lastErrorMessage: { type: "string", nullable: true, example: "Blanket order line is closed", description: "Latest sanitized error message." },
                        startedAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-17T02:00:10.000Z", description: "Processing start timestamp." },
                        finishedAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-17T02:00:30.000Z", description: "Processing finish timestamp." },
                        createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:00.000Z", description: "Run creation timestamp." },
                        updatedAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:30.000Z", description: "Run last update timestamp." },
                        context: { type: "object", nullable: true, example: { customerNos: ["C-00001"] }, description: "Small retry metadata only; never raw BC payload." },
                        createdBy: { type: "string", format: "uuid", nullable: true, example: "01942b3a-1234-7def-8abc-user00001", description: "Account ID that created the run, when available." },
                        actions: {
                          type: "object",
                          nullable: false,
                          description: "Available admin actions.",
                          properties: {
                            canRetry: { type: "boolean", nullable: false, example: true, description: "True when retry is available." },
                            retryDisabledReason: { type: "string", nullable: true, example: null, description: "Reason retry is unavailable, or null when retry is available." }
                          }
                        }
                      }
                    },
                    details: {
                      type: "object",
                      nullable: false,
                      description: "Bounded detail rows for the selected run.",
                      properties: {
                        syncLogs: {
                          type: "array",
                          nullable: false,
                          description: "Pull/import anomaly or row-level detail logs.",
                          items: {
                            type: "object",
                            properties: {
                              id: { type: "integer", nullable: false, example: 9001, description: "Sync log row ID." },
                              entityType: { type: "string", nullable: false, enum: ["CUSTOMER", "ITEM", "BLANKET_SALES_ORDER"], example: "CUSTOMER", description: "Synced entity type." },
                              externalKey: { type: "string", nullable: false, example: "BC:CUSTOMER:C-00001", description: "External key used for matching." },
                              externalNo: { type: "string", nullable: true, example: "C-00001", description: "Business Central number/code." },
                              status: { type: "string", nullable: false, enum: ["SYNCED", "MERGED", "CONFLICT", "FAILED", "SKIPPED"], example: "FAILED", description: "Row-level sync status." },
                              reasonCode: { type: "string", nullable: true, example: "MISSING_CUSTOMER_NO", description: "Machine-readable reason code." },
                              message: { type: "string", nullable: true, example: "Customer No. is missing", description: "Human-readable row-level message." },
                              localEntityId: { type: "string", nullable: true, example: "01942b3a-1234-7def-8abc-customer1", description: "Local entity ID when linked." },
                              createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:00.000Z", description: "Detail creation timestamp." },
                              updatedAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:00.000Z", description: "Detail last update timestamp." }
                            }
                          }
                        },
                        outbox: {
                          type: "object",
                          nullable: true,
                          description: "Outbox detail for push flows. Null for pull/import runs.",
                          properties: {
                            id: { type: "integer", nullable: false, example: 321, description: "Outbox row ID." },
                            flowType: { type: "string", nullable: false, enum: ["SO_STAGING", "PRODUCTION_ENTRY", "PRODUCTION_ORDER_CREATE"], example: "PRODUCTION_ORDER_CREATE", description: "Outbox flow type." },
                            sourceType: { type: "string", nullable: false, enum: ["ORDER", "ORDER_ITEM", "QR_BATCH", "STOCK_MOVEMENT"], example: "ORDER", description: "Local source type." },
                            sourceId: { type: "string", nullable: false, example: "10001", description: "Local source ID." },
                            idempotencyKey: { type: "string", nullable: false, example: "SO_STAGING:ORDER:10001", description: "Outbox idempotency key." },
                            status: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"], example: "FAILED", description: "Outbox processing status." },
                            attemptCount: { type: "integer", nullable: false, example: 1, description: "Number of outbox processing attempts." },
                            nextRetryAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-17T02:10:00.000Z", description: "Next retry timestamp if scheduled." },
                            lastErrorCode: { type: "string", nullable: true, example: "BC_VALIDATION_ERROR", description: "Latest outbox error code." },
                            lastErrorMessage: { type: "string", nullable: true, example: "Blanket order line is closed", description: "Latest outbox error message." },
                            bcDocumentNo: { type: "string", nullable: true, example: "SO-BC-00001", description: "Created BC document number when available." },
                            bcEntryNo: { type: "string", nullable: true, example: "1000", description: "BC staging entry number when available." },
                            processedAt: { type: "string", format: "date-time", nullable: true, example: null, description: "Outbox processed timestamp." },
                            createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:00.000Z", description: "Outbox creation timestamp." },
                            updatedAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:30.000Z", description: "Outbox last update timestamp." }
                          }
                        },
                        soStagingEntries: {
                          type: "array",
                          nullable: false,
                          description: "SO staging item-level push details.",
                          items: {
                            type: "object",
                            properties: {
                              id: { type: "integer", nullable: false, example: 7001, description: "SO staging entry log ID." },
                              OrderId: { type: "integer", nullable: false, example: 10001, description: "Local order ID." },
                              OrderItemId: { type: "string", format: "uuid", nullable: false, example: "01942b3a-1234-7def-8abc-orderitem1", description: "Local order item ID." },
                              externalDocumentNo: { type: "string", nullable: false, example: "EO-00001", description: "External document number sent to BC." },
                              blanketOrderNo: { type: "string", nullable: false, example: "BSO-00001", description: "BC Blanket Sales Order number." },
                              blanketOrderLineNo: { type: "integer", nullable: false, example: 10000, description: "BC Blanket Sales Order line number." },
                              bcStagingId: { type: "string", nullable: true, example: "STG-00001", description: "BC staging entry ID when posted." },
                              status: { type: "string", nullable: false, enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED"], example: "FAILED", description: "Item-level staging status." },
                              attemptCount: { type: "integer", nullable: false, example: 1, description: "Number of item-level post attempts." },
                              lastErrorCode: { type: "string", nullable: true, example: "BC_VALIDATION_ERROR", description: "Latest item-level error code." },
                              lastErrorMessage: { type: "string", nullable: true, example: "Line quantity is invalid", description: "Latest item-level error message." },
                              postedAt: { type: "string", format: "date-time", nullable: true, example: null, description: "Timestamp when item was posted to BC staging." },
                              processedAt: { type: "string", format: "date-time", nullable: true, example: null, description: "Timestamp when item was processed into BC SO." },
                              createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:00.000Z", description: "Entry log creation timestamp." },
                              updatedAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-17T02:00:30.000Z", description: "Entry log last update timestamp." }
                            }
                          }
                        },
                        detailLimit: { type: "integer", nullable: false, example: 200, description: "Maximum number of detail rows returned per detail collection." }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await getBcIntegrationLogDetailUseCase.execute(
            req.params,
        );

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleRetryBcIntegrationLog(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Retry a failed BC integration log'
      #swagger.description = 'Retries a failed or retry-scheduled integration event by dispatching to the existing pull/import/outbox retry flow. Production Entry retries additionally reject cancelled outboxes and already-undone Stock Movement sources. Existing request, response, and permission shapes remain unchanged.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['runId'] = { in: 'path', required: true, type: 'integer', nullable: false, minimum: 1, example: 123, description: 'Original integration run ID to retry.' }
      #swagger.responses[202] = {
        description: 'BC integration retry accepted',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data saved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Retry dispatch result.",
                  properties: {
                    originalRunId: { type: "string", nullable: false, example: "123", description: "Original failed or retry-scheduled run ID." },
                    retry: {
                      type: "object",
                      nullable: false,
                      description: "Result returned by the existing retry/enqueue flow. Shape depends on domain/action.",
                      properties: {
                        runId: { type: "string", nullable: false, example: "124", description: "New or active retry run ID." },
                        queueName: { type: "string", nullable: true, enum: ["BC_MASTER_PULL_SYNC", "BC_CUSTOMER_IMPORT", "BC_ITEM_IMPORT", "BC_BSO_PULL_SYNC", "BC_PROD_ORDER_PULL_SYNC", "BC_PUSH_OUTBOX"], example: "BC_PUSH_OUTBOX", description: "Queue used for the retry job." },
                        jobId: { type: "string", nullable: true, example: "789", description: "BullMQ job ID when available." },
                        triggerType: { type: "string", nullable: true, enum: ["MANUAL", "RETRY"], example: "MANUAL", description: "Retry trigger type returned by the underlying flow." },
                        deduplicationId: { type: "string", nullable: true, example: "bc-push-outbox:321", description: "BullMQ deduplication ID when available." },
                        reusedActiveRun: { type: "boolean", nullable: true, example: false, description: "True when an existing active run was reused." }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const userActive = res.locals.userActive;
        const result = await retryBcIntegrationLogUseCase.execute({
            routeParams: req.params,
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    async handleSearchBcCustomers(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Search Business Central customers'
      #swagger.description = 'Searches Business Central customers on demand for manual import. FE sends explicit search fields; backend keeps BC credentials private and annotates each row with local import status using one bulk DB lookup.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['customerNo'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 20, example: 'C-00001', description: 'Business Central Customer No. Prefix match when provided.' }
      #swagger.parameters['customerName'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 120, example: 'Acme Glass', description: 'Business Central customer name. Case-insensitive partial search using BC @ wildcard pattern on name.' }
      #swagger.parameters['businessRegistrationNumber'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 50, example: '202401234H', description: 'Business Registration No. search field. Searches BC gstUEN case-insensitively using BC @ wildcard pattern; response keeps the local field name businessRegistrationNumber.' }
      #swagger.parameters['limit'] = { in: 'query', required: false, type: 'integer', nullable: false, minimum: 1, maximum: 100, example: 50, description: 'Maximum BC rows to return.' }

      #swagger.responses[200] = {
        description: 'BC customers retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "BC customer search result.",
                  properties: {
                    count: { type: "integer", nullable: false, example: 1, description: "Number of items returned in this response." },
                    hasMore: { type: "boolean", nullable: false, example: false, description: "True when BC returned more rows than the requested limit." },
                    limit: { type: "integer", nullable: false, example: 50, description: "Applied result limit." },
                    items: {
                      type: "array",
                      nullable: false,
                      description: "Matched BC customers.",
                      items: {
                        type: "object",
                        properties: {
                          no: { type: "string", nullable: false, maxLength: 20, example: "C-00001", description: "BC Customer No.; maps to local Customer No." },
                          name: { type: "string", nullable: true, maxLength: 120, example: "Acme Glass", description: "BC customer name." },
                          businessRegistrationNumber: { type: "string", nullable: true, maxLength: 50, example: "202401234H", description: "Business Registration No. sourced from BC gstUEN; used for print order Registration Number display." },
                          address: { type: "string", nullable: true, maxLength: 100, example: "10 Main Road", description: "BC address line 1." },
                          address2: { type: "string", nullable: true, maxLength: 50, example: "Unit 02-01", description: "BC address line 2." },
                          postCode: { type: "string", nullable: true, maxLength: 20, example: "408600", description: "BC postal code." },
                          phoneNo: { type: "string", nullable: true, maxLength: 30, example: "+65 6123 4567", description: "BC phone number." },
                          email: { type: "string", nullable: true, maxLength: 254, example: "buyer@example.com", description: "BC email address." },
                          localStatus: {
                            type: "object",
                            nullable: false,
                            description: "Local import/link status from tb_customer.",
                            properties: {
                              isImported: { type: "boolean", nullable: false, example: true, description: "True when a local customer already exists by Customer No. or external key." },
                              customerId: { type: "string", nullable: true, format: "uuid", example: "01942b3a-9999-7def-8abc-customeridxx", description: "Local customer ID when found." },
                              externalKey: { type: "string", nullable: true, example: "BC:CUSTOMER:C-00001", description: "Local external key when found." },
                              deletedAt: { type: "string", nullable: true, format: "date-time", example: null, description: "Soft-delete timestamp when the local row is deleted." }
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
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await searchBcCustomersUseCase.execute(req.query);

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleEnqueueBcCustomerImport(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Import selected Business Central customers'
      #swagger.description = 'Queues one manual import job for up to 5 selected Business Central Customer Nos. The worker fetches and upserts the selected customers.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["customerNos"],
              properties: {
                customerNos: {
                  type: "array",
                  nullable: false,
                  minItems: 1,
                  maxItems: 5,
                  description: "Selected BC Customer Nos. Max 5 per import action.",
                  items: { type: "string", nullable: false, maxLength: 20, example: "C-00001", description: "BC Customer No." }
                }
              }
            },
            example: { customerNos: ["C-00001", "C-00002"] }
          }
        }
      }

      #swagger.responses[202] = {
        description: 'BC customer import job accepted',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data saved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Import job metadata for FE polling.",
                  properties: {
                    queueName: { type: "string", enum: ["BC_CUSTOMER_IMPORT"], nullable: false, example: "BC_CUSTOMER_IMPORT", description: "BullMQ queue name." },
                    jobId: { type: "string", nullable: false, example: "12345", description: "BullMQ job ID used by the status endpoint." },
                    triggerType: { type: "string", enum: ["MANUAL"], nullable: false, example: "MANUAL", description: "Import trigger source." },
                    customerNos: { type: "array", nullable: false, description: "Normalized selected Customer Nos.", items: { type: "string", nullable: false, example: "C-00001" } },
                    deduplicationId: { type: "string", nullable: false, example: "bc-customer-import:C-00001,C-00002", description: "Deterministic deduplication key for the selected batch." }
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
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const userActive = res.locals.userActive;
        const result = await enqueueBcCustomerImportUseCase.execute({
            data: req.body,
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    async handleGetBcCustomerImportStatus(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC customer import job status'
      #swagger.description = 'Reads BullMQ/Redis state for a manual BC customer import job. Used by FE polling every 5 seconds up to 60 seconds.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['jobId'] = { in: 'path', required: true, type: 'string', nullable: false, example: '12345', description: 'BullMQ job ID returned by the import enqueue endpoint.' }

      #swagger.responses[200] = {
        description: 'BC customer import job status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Import job status.",
                  properties: {
                    queueName: { type: "string", enum: ["BC_CUSTOMER_IMPORT"], nullable: false, example: "BC_CUSTOMER_IMPORT", description: "BullMQ queue name." },
                    jobId: { type: "string", nullable: false, example: "12345", description: "BullMQ job ID." },
                    state: { type: "string", enum: ["waiting", "active", "delayed", "completed", "failed", "unknown"], nullable: false, example: "active", description: "Current BullMQ job state." },
                    isProcessing: { type: "boolean", nullable: false, example: true, description: "True for waiting/active/delayed jobs." },
                    isFinished: { type: "boolean", nullable: false, example: false, description: "True for completed/failed/unknown jobs." },
                    progress: { nullable: true, example: 50, description: "Worker-reported progress payload or percentage." },
                    result: { nullable: true, example: null, description: "Worker return value when job is completed." },
                    failedReason: { type: "string", nullable: true, example: null, description: "Failure reason when job failed." }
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
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await getBcCustomerImportStatusUseCase.execute(
            req.params,
        );

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleGetCustomerPullSyncStatus(_req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC customer pull sync queue status'
      #swagger.description = 'Returns customer-only BullMQ queue state for BC customer pull sync. Used by FE to disable the Sync From BC button while a customer sync job is waiting or active. Delayed jobs are counted for visibility but do not disable manual sync.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'BC customer pull sync status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Customer pull sync queue status.",
                  properties: {
                    queueName: { type: "string", enum: ["BC_MASTER_PULL_SYNC"], nullable: false, example: "BC_MASTER_PULL_SYNC", description: "BullMQ queue name used for BC master pull sync jobs." },
                    syncDomain: { type: "string", enum: ["CUSTOMER"], nullable: false, example: "CUSTOMER", description: "Master data domain checked for queued/running jobs." },
                    isQueuedOrRunning: { type: "boolean", nullable: false, example: true, description: "True when a CUSTOMER sync job is waiting or active. Delayed scheduler jobs do not disable manual sync." },
                    counts: {
                      type: "object",
                      nullable: false,
                      description: "Customer-only job counts by BullMQ status.",
                      properties: {
                        waiting: { type: "integer", nullable: false, example: 1, description: "Number of waiting CUSTOMER sync jobs." },
                        active: { type: "integer", nullable: false, example: 0, description: "Number of active CUSTOMER sync jobs." },
                        delayed: { type: "integer", nullable: false, example: 0, description: "Number of delayed CUSTOMER sync jobs." }
                      }
                    }
                  }
                }
              }
            },
            example: {
              message: "Data retrieved successfully",
              data: {
                queueName: "BC_MASTER_PULL_SYNC",
                syncDomain: "CUSTOMER",
                isQueuedOrRunning: true,
                counts: {
                  waiting: 1,
                  active: 0,
                  delayed: 0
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
        const result = await getBcCustomerPullSyncStatusUseCase.execute();

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleEnqueueCustomerPullSync(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Enqueue BC customer pull sync'
      #swagger.description = 'Queues a manual Business Central customer pull sync. Job payload is small and deduplicated per CUSTOMER domain.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[202] = {
        description: 'BC customer pull sync enqueued',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data saved successfully", description: "Success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Queued BC customer pull sync job metadata.",
                  properties: {
                    queueName: { type: "string", enum: ["BC_MASTER_PULL_SYNC"], nullable: false, example: "BC_MASTER_PULL_SYNC", description: "BullMQ queue name used for BC master pull sync jobs." },
                    syncDomain: { type: "string", enum: ["CUSTOMER"], nullable: false, example: "CUSTOMER", description: "Master data domain queued for synchronization." },
                    triggerType: { type: "string", enum: ["MANUAL"], nullable: false, example: "MANUAL", description: "Trigger source for this enqueue request." },
                    deduplicationId: { type: "string", nullable: false, example: "bc-pull-sync:CUSTOMER", description: "Deterministic BullMQ deduplication ID for customer pull sync." }
                  }
                }
              }
            },
            example: {
              message: "Data saved successfully",
              data: {
                queueName: "BC_MASTER_PULL_SYNC",
                syncDomain: "CUSTOMER",
                triggerType: "MANUAL",
                deduplicationId: "bc-pull-sync:CUSTOMER"
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const userActive = res.locals.userActive;
        const result = await enqueueBcCustomerPullSyncUseCase.execute({
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    /**
     * Return queue-only status for manual BC Item pull sync controls.
     */
    async handleGetItemPullSyncStatus(_req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC item pull sync queue status'
      #swagger.description = 'Returns item-only BullMQ queue state for BC Item + Item UOM pull sync. This endpoint reads queue state only and does not scan sync tables.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'BC item pull sync status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Localized success message",
                  example: "Data retrieved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Queue-only status for BC Item pull sync",
                  properties: {
                    queueName: {
                      type: "string",
                      nullable: false,
                      enum: ["BC_MASTER_PULL_SYNC"],
                      description: "BullMQ queue name used for BC master pull sync jobs",
                      example: "BC_MASTER_PULL_SYNC"
                    },
                    syncDomain: {
                      type: "string",
                      nullable: false,
                      enum: ["ITEM"],
                      description: "BC master sync domain represented by this status response",
                      example: "ITEM"
                    },
                    isQueuedOrRunning: {
                      type: "boolean",
                      nullable: false,
                      description: "Whether an ITEM sync job is currently waiting, active, or delayed",
                      example: true
                    },
                    counts: {
                      type: "object",
                      nullable: false,
                      description: "ITEM job counts grouped by BullMQ state",
                      properties: {
                        waiting: {
                          type: "integer",
                          nullable: false,
                          description: "Number of ITEM sync jobs currently waiting",
                          example: 1
                        },
                        active: {
                          type: "integer",
                          nullable: false,
                          description: "Number of ITEM sync jobs currently running",
                          example: 0
                        },
                        delayed: {
                          type: "integer",
                          nullable: false,
                          description: "Number of ITEM sync jobs currently delayed",
                          example: 0
                        }
                      }
                    }
                  }
                }
              }
            },
            example: {
              message: "Data retrieved successfully",
              data: {
                queueName: "BC_MASTER_PULL_SYNC",
                syncDomain: "ITEM",
                isQueuedOrRunning: true,
                counts: { waiting: 1, active: 0, delayed: 0 }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        // Step 1: read bounded BullMQ state through the usecase.
        const result = await getBcItemPullSyncStatusUseCase.execute();

        // Step 2: keep the API response compact; sync details live in logs/reference tables.
        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    /**
     * Enqueue a manual BC Item + Item UOM pull sync job.
     */
    async handleEnqueueItemPullSync(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Enqueue BC item pull sync'
      #swagger.description = 'Queues a manual Business Central Item + Item UOM pull sync. Job payload is small and deduplicated per ITEM domain.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[202] = {
        description: 'BC item pull sync enqueued',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Localized success message",
                  example: "Data saved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Metadata for the enqueued BC Item pull sync job",
                  properties: {
                    queueName: {
                      type: "string",
                      nullable: false,
                      enum: ["BC_MASTER_PULL_SYNC"],
                      description: "BullMQ queue name used for BC master pull sync jobs",
                      example: "BC_MASTER_PULL_SYNC"
                    },
                    syncDomain: {
                      type: "string",
                      nullable: false,
                      enum: ["ITEM"],
                      description: "BC master sync domain enqueued by this request",
                      example: "ITEM"
                    },
                    triggerType: {
                      type: "string",
                      nullable: false,
                      enum: ["MANUAL"],
                      description: "How the sync job was triggered",
                      example: "MANUAL"
                    },
                    deduplicationId: {
                      type: "string",
                      nullable: false,
                      description: "BullMQ deduplication id used to collapse duplicate pending ITEM sync jobs",
                      example: "bc-pull-sync:ITEM"
                    }
                  }
                }
              }
            },
            example: {
              message: "Data saved successfully",
              data: {
                queueName: "BC_MASTER_PULL_SYNC",
                syncDomain: "ITEM",
                triggerType: "MANUAL",
                deduplicationId: "bc-pull-sync:ITEM"
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        // Step 1: pass only caller metadata to the queue; worker fetches BC data.
        const userActive = res.locals.userActive;
        const result = await enqueueBcItemPullSyncUseCase.execute({
            triggeredByAccountId: userActive.id,
        });

        // Step 2: respond 202 because the actual sync runs asynchronously in worker.
        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    async handleSearchItems(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Search BC items for Product Master import'
      #swagger.description = 'Searches Business Central Item master data with bounded OData filters. At least one search field is required. FE uses this endpoint for Product Master Import From BC; FE never calls BC directly.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['no'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 20, description: 'BC Item No. prefix search using startswith(no, value). Supports PANEL prefixes and confirmed ACCESSORY no pattern 2 + 7 digits.', example: 'PC' } 
      #swagger.parameters['description'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 100, description: 'BC item description case-insensitive partial search using BC @ wildcard pattern.', example: 'Panel' } 
      #swagger.parameters['thickness'] = { in: 'query', required: false, type: 'integer', nullable: true, minimum: 0, maximum: 999, description: 'BC thickness filter in millimeters. Positive values are PANEL candidates; zero/non-positive rows may still be ACCESSORY only when Item No matches 2 + 7 digits.', example: 70 } 
      #swagger.parameters['hollow'] = { in: 'query', required: false, type: 'integer', nullable: true, minimum: 0, maximum: 255, description: 'BC hollow count filter for PANEL dimension search.', example: 8 } 
      #swagger.parameters['diameter'] = { in: 'query', required: false, type: 'integer', nullable: true, minimum: 0, maximum: 255, description: 'BC hollow diameter filter in millimeters for PANEL dimension search.', example: 40 } 
      #swagger.parameters['width'] = { in: 'query', required: false, type: 'integer', nullable: true, minimum: 0, maximum: 999, description: 'BC width filter in millimeters for PANEL dimension search.', example: 600 } 
      #swagger.parameters['length'] = { in: 'query', required: false, type: 'integer', nullable: true, minimum: 0, maximum: 65535, description: 'BC item length filter in millimeters for concrete PANEL item search.', example: 100 } 
      #swagger.parameters['wiredNonWired'] = { in: 'query', required: false, type: 'string', nullable: true, maxLength: 20, description: 'BC wired/non-wired text filter. Local wire type is still normalized from the BC Item No tail.', example: 'Non-Wired' } 
      #swagger.parameters['limit'] = { in: 'query', required: false, type: 'integer', nullable: false, minimum: 1, maximum: 50, default: 20, description: 'Maximum result count. Defaults to 20 and caps at 50.', example: 20 } 

      #swagger.responses[200] = {
        description: 'BC item search result retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Localized success message.", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Bounded BC item search result with local import status.",
                  properties: {
                    count: { type: "integer", nullable: false, description: "Number of returned rows.", example: 1 },
                    hasMore: { type: "boolean", nullable: false, description: "True when BC returned more rows than the requested limit.", example: false },
                    limit: { type: "integer", nullable: false, description: "Applied result limit.", example: 20 },
                    items: {
                      type: "array",
                      nullable: false,
                      description: "BC item rows plus local status. Raw externalKey is intentionally not exposed.",
                      items: {
                        type: "object",
                        properties: {
                          no: { type: "string", nullable: false, maxLength: 20, description: "BC Item No. Primary key for import selection.", example: "PC07040086000100N00" }, 
                          description: { type: "string", nullable: true, description: "BC item description.", example: "Joe Green Wall Panel" }, 
                          description2: { type: "string", nullable: true, description: "BC item secondary description.", example: "Panel 100" }, 
                          baseUOM: { type: "string", nullable: true, description: "BC base UOM.", example: "M2" }, 
                          uom2nd: { type: "string", nullable: true, description: "BC secondary UOM code.", example: "PC" }, 
                          thickness: { type: "number", nullable: true, description: "BC thickness value in millimeters. Positive values are PANEL candidates before prefix/wire validation.", example: 70 }, 
                          hollow: { type: "number", nullable: true, description: "BC hollow count value for PANEL dimension normalization.", example: 8 }, 
                          diameter: { type: "number", nullable: true, description: "BC hollow diameter value in millimeters.", example: 40 }, 
                          width: { type: "number", nullable: true, description: "BC width value in millimeters.", example: 600 }, 
                          length: { type: "number", nullable: true, description: "BC concrete item length value in millimeters.", example: 100 }, 
                          wiredNonWired: { type: "string", nullable: true, description: "BC wired/non-wired display value. Local wire type is derived from Item No tail.", example: "Non-Wired" }, 
                          kgPerM2: { type: "number", nullable: true, description: "BC weight value. PANEL imports use it as dryWeightPerM2; ACCESSORY imports use it as unitWeightKg.", example: 137.3 }, 
                          panel: { type: "string", nullable: true, description: "BC panel metadata value from Item API.", example: "U8004" }, 
                          remarks: { type: "string", nullable: true, description: "BC remarks copied into local notes when imported.", example: "3mm wired <5.2m" }, 
                          normalizedProductCode: { type: "string", nullable: true, description: "Generated local Product Master code for supported PANEL preview, based on BC dimension fields. Null for ACCESSORY, unsupported non-panel, or unresolved PANEL rows.", example: "PX2000000600XXXXW60" }, 
                          normalizedItemCode: { type: "string", nullable: true, description: "Generated local Item code for supported PANEL preview, based on BC dimension fields and length. Null for ACCESSORY, unsupported non-panel, or unresolved PANEL rows.", example: "PC20000006006500W60" }, 
                          hasDimensionMismatch: { type: "boolean", nullable: false, description: "True when BC Item No fixed-position dimensions differ from BC dimension fields. Import still uses BC fields as source of truth.", example: true }, 
                          localStatus: { 
                            type: "object",
                            nullable: false,
                            description: "Local import status computed from set-based local lookup.",
                            properties: {
                              status: { type: "string", nullable: false, enum: ["NEW", "IMPORTED", "CONFLICT", "SKIPPED"], description: "Whether this BC item is new, already imported, conflicted, or skipped locally. Unsupported non-panel rows and unresolved PANEL rows are SKIPPED.", example: "NEW" }, 
                              productMasterId: { type: "string", nullable: true, description: "Local Product Master id when applicable.", example: null }, 
                              itemId: { type: "string", nullable: true, description: "Local Item id when applicable for panel rows.", example: null }, 
                              deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft delete timestamp when the matching Product Master is deleted.", example: null } 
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
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await searchBcItemsUseCase.execute(req.query);

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleEnqueueItemImport(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Import selected BC items'
      #swagger.description = 'Enqueues one selected Business Central Item/Product Master import job. Payload contains only selected Item Nos; worker refetches BC Item and Item UOM data.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["itemNos"],
              properties: {
                itemNos: { 
                  type: "array", 
                  nullable: false, 
                  minItems: 1, 
                  maxItems: 5, 
                  description: "Selected BC Item Nos to import. Max 5 per action.", 
                  items: { type: "string", nullable: false, maxLength: 20, description: "BC Item No. selected for import. Supported rows are validated again by the worker.", example: "PC07040086000100N00" } 
                } 
              }
            },
            example: { itemNos: ["PC07040086000100N00", "20000015"] } 
          }
        }
      }

      #swagger.responses[202] = {
        description: 'BC item import enqueued',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Localized success message.", example: "Data saved successfully" },
                data: { 
                  type: "object", 
                  nullable: false, 
                  description: "Queue metadata returned after accepting the selected BC Item/Product Master import job.", 
                  properties: { 
                    queueName: { type: "string", nullable: false, enum: ["BC_ITEM_IMPORT"], description: "BullMQ queue name for selected BC item imports.", example: "BC_ITEM_IMPORT" },
                    jobId: { type: "string", nullable: false, description: "BullMQ job id used by FE polling.", example: "123" },
                    triggerType: { type: "string", nullable: false, enum: ["MANUAL"], description: "Trigger source.", example: "MANUAL" },
                    itemNos: { type: "array", nullable: false, description: "Normalized selected Item Nos.", items: { type: "string", nullable: false, maxLength: 20, description: "BC Item No. selected for import.", example: "20000015" }, example: ["20000015", "PC07040086000100N00"] }, 
                    deduplicationId: { type: "string", nullable: false, description: "Deterministic BullMQ deduplication id.", example: "bc-item-import:20000015,PC07040086000100N00" } 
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
        const userActive = res.locals.userActive;
        const result = await enqueueBcItemImportUseCase.execute({
            data: req.body,
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    async handleGetItemImportStatus(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC item import job status'
      #swagger.description = 'Returns BullMQ/Redis status for a selected BC Item/Product Master import job. FE polls this endpoint every 5 seconds for up to 60 seconds.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['jobId'] = { in: 'path', required: true, type: 'string', description: 'BullMQ job id returned by import enqueue.', example: '123' }

      #swagger.responses[200] = {
        description: 'BC item import status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Localized success message.", example: "Data retrieved successfully" },
                data: { 
                  type: "object", 
                  nullable: false, 
                  description: "Current BullMQ status for a selected BC Item/Product Master import job.", 
                  properties: { 
                    queueName: { type: "string", nullable: false, enum: ["BC_ITEM_IMPORT"], description: "BullMQ queue name.", example: "BC_ITEM_IMPORT" },
                    jobId: { type: "string", nullable: false, description: "BullMQ job id.", example: "123" },
                    state: { type: "string", nullable: false, enum: ["waiting", "active", "delayed", "completed", "failed", "unknown"], description: "Normalized BullMQ job state.", example: "active" },
                    isProcessing: { type: "boolean", nullable: false, description: "True while the job is waiting, delayed, or active.", example: true },
                    isFinished: { type: "boolean", nullable: false, description: "True for completed, failed, or unknown expired jobs.", example: false },
                    progress: { type: "object", nullable: true, description: "Worker progress payload, if available.", example: { state: "fetching", selected: 2 } }, 
                    result: { type: "object", nullable: true, description: "Worker return value after completion, if available.", example: null }, 
                    failedReason: { type: "string", nullable: true, description: "Failure reason or null.", example: null }
                  }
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
        const result = await getBcItemImportStatusUseCase.execute({
            jobId: req.params.jobId,
        });

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleSearchBcProjects(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Search BC projects from BSO'
      #swagger.description = 'Searches Business Central Blanket Sales Orders as importable Projects. This endpoint reads BC directly, does not write local rows, and annotates rows with local import status using one bulk Project lookup.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['codePrefix'] = { in: 'query', required: false, type: 'string', maxLength: 20, nullable: true, example: 'JOE/QF/2896/FR1.6/C', description: 'Search by BC projectcode prefix using startswith(projectcode, ...). This becomes local Project.code after import/sync.' }
      #swagger.parameters['bsoNoPrefix'] = { in: 'query', required: false, type: 'string', maxLength: 20, nullable: true, example: 'BSO-JGMPL18', description: 'Search by BC BSO No. prefix using startswith(no, ...). This is the import selection key and local Project.bcBlanketOrderNo.' }
      #swagger.parameters['projectName'] = { in: 'query', required: false, type: 'string', maxLength: 50, nullable: true, example: 'HAMPTON COURT', description: 'Search by BSO projectName using case-insensitive partial BC @ wildcard pattern. Double quotes are safe as normal JSON/query text.' }
      #swagger.parameters['customerNoPrefix'] = { in: 'query', required: false, type: 'string', maxLength: 20, nullable: true, example: 'C-00217', description: 'Search by BC sell-to customer no prefix using startswith(sellToCustomerNo, ...).' }
      #swagger.parameters['limit'] = { in: 'query', required: false, type: 'integer', minimum: 1, maximum: 100, default: 50, example: 50, description: 'Bounded BC page size. Backend fetches one extra row to derive hasMore.' }

      #swagger.responses[200] = {
        description: 'BC projects retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Localized success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Search result for BC Blanket Sales Orders represented as importable Projects.",
                  properties: {
                    items: {
                      type: "array",
                      nullable: false,
                      description: "Current bounded page of BC BSO rows matching the search filters.",
                      items: {
                        type: "object",
                        description: "One BC BSO candidate that can be imported as a local Project.",
                        properties: {
                          no: { type: "string", nullable: false, maxLength: 20, example: "BSO-JGMPL18-00084", description: "BC BSO No. Import selection key. Stored locally as Project.bcBlanketOrderNo and Project.externalKey = BC:BSO:{no}." },
                          projectCode: { type: "string", nullable: true, maxLength: 20, example: "JOE/QF/2896/FR1.6/C", description: "BC projectcode. This becomes local Project.code after import/sync. Blank values are skipped by worker materialization." },
                          projectName: { type: "string", nullable: true, maxLength: 50, example: "2 DRAYCOTT PARK \" HAMPTON COURT\"", description: "BC projectName. Project name falls back to projectCode, then BSO No. when blank." },
                          displayName: { type: "string", nullable: false, example: "2 DRAYCOTT PARK \" HAMPTON COURT\"", description: "Frontend display name, resolved as projectName, then projectCode, then BSO No." },
                          sellToCustomerNo: { type: "string", nullable: true, example: "C-00217", description: "BC sell-to customer no. used to resolve or auto-import the local Customer during worker import." },
                          status: { type: "string", nullable: true, example: "Open", description: "BC BSO status snapshot for audit only." },
                          bsoStatus: { type: "string", nullable: true, enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status derived from BC. New manual Project import is allowed only for IN_PROGRESS; COMPLETED and unknown values are disabled by FE and skipped by worker create flow." },
                          localStatus: {
                            type: "object",
                            nullable: false,
                            description: "Local Project import status resolved from tb_project.externalKey using BC:BSO:{no}.",
                            properties: {
                              isImported: { type: "boolean", nullable: false, example: false, description: "True when a local Project already exists for this BSO." },
                              projectId: { type: "string", format: "uuid", nullable: true, example: null, description: "Local Project ID when already imported; null for new candidates." },
                              externalKey: { type: "string", nullable: true, example: null, description: "Local Project external key, expected format BC:BSO:{no}, when available." },
                              status: { type: "string", nullable: true, enum: ["ACTIVE", "INACTIVE"], example: null, description: "Local Project status when already imported." },
                              deletedAt: { type: "string", format: "date-time", nullable: true, example: null, description: "Local Project soft-delete timestamp when imported but deleted; null otherwise." }
                            }
                          }
                        }
                      }
                    },
                    count: { type: "integer", nullable: false, example: 1, description: "Number of returned items after normalization." },
                    hasMore: { type: "boolean", nullable: false, example: false, description: "True when BC returned more rows than the current bounded result." },
                    limit: { type: "integer", nullable: false, example: 50, description: "Applied BC search limit." }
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
        const result = await searchBcProjectsUseCase.execute(req.query);

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    async handleEnqueueBcProjectImport(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Import selected BC projects'
      #swagger.description = 'Enqueues selected Business Central BSO Nos to be imported as Projects. Payload stays small; worker refetches BSO header and lines before DB writes.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["bsoNos"],
              properties: {
                bsoNos: {
                  type: "array",
                  nullable: false,
                  minItems: 1,
                  maxItems: 5,
                  description: "Selected BC BSO Nos to import as Projects. Max 5 per action.",
                  items: { type: "string", nullable: false, maxLength: 20, example: "BSO-JGMPL18-00084", description: "BC Blanket Sales Order No. selected from search results." }
                }
              }
            },
            example: { bsoNos: ["BSO-JGMPL18-00084"] }
          }
        }
      }
      #swagger.responses[202] = {
        description: 'BC project import enqueued',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data saved successfully", description: "Localized success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Queue metadata returned after accepting the selected Project import job.",
                  properties: {
                    runId: { type: "string", nullable: false, example: "123", description: "BC Integration Run ID used by Log Center." },
                    queueName: { type: "string", nullable: false, enum: ["BC_PROJECT_IMPORT"], example: "BC_PROJECT_IMPORT", description: "BullMQ queue name for selected BC Project imports." },
                    jobId: { type: "string", nullable: false, example: "456", description: "BullMQ job ID used by FE polling." },
                    triggerType: { type: "string", nullable: false, enum: ["MANUAL"], example: "MANUAL", description: "Import trigger source." },
                    bsoNos: { type: "array", nullable: false, description: "Normalized and de-duplicated selected BSO Nos.", items: { type: "string", nullable: false, example: "BSO-JGMPL18-00084", description: "BC Blanket Sales Order No. queued for Project import." }, example: ["BSO-JGMPL18-00084"] },
                    deduplicationId: { type: "string", nullable: false, example: "bc-project-import:BSO-JGMPL18-00084", description: "Deterministic BullMQ deduplication ID for this selected import batch." },
                    reusedActiveRun: { type: "boolean", nullable: false, example: false, description: "True when an identical active import run already exists and was reused." }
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
        const userActive = res.locals.userActive;
        const result = await enqueueBcProjectImportUseCase.execute({
            data: req.body,
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    async handleGetBcProjectImportStatus(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC project import job status'
      #swagger.description = 'Returns BullMQ/Redis status for selected BC Project/BSO import. FE polls this endpoint after enqueue.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['jobId'] = { in: 'path', required: true, type: 'string', description: 'BullMQ job id returned by import enqueue.', example: '456' }
      #swagger.responses[200] = {
        description: 'BC project import status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Localized success message." },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Current BullMQ status for a selected BC Project import job.",
                  properties: {
                    queueName: { type: "string", nullable: false, enum: ["BC_PROJECT_IMPORT"], example: "BC_PROJECT_IMPORT", description: "BullMQ queue name for selected BC Project imports." },
                    jobId: { type: "string", nullable: false, example: "456", description: "BullMQ job ID returned by the import enqueue endpoint." },
                    state: { type: "string", nullable: false, enum: ["waiting", "active", "delayed", "completed", "failed", "unknown"], example: "active", description: "Normalized BullMQ job state." },
                    isProcessing: { type: "boolean", nullable: false, example: true, description: "True while the job is waiting, delayed, or active." },
                    isFinished: { type: "boolean", nullable: false, example: false, description: "True for completed, failed, or unknown expired jobs." },
                    progress: { type: "object", nullable: true, example: { state: "fetching", selected: 1 }, description: "Worker progress payload when available; null before the worker reports progress." },
                    result: { type: "object", nullable: true, example: null, description: "Worker return summary after completion; null while processing or when unavailable." },
                    failedReason: { type: "string", nullable: true, example: null, description: "BullMQ failure reason when the job failed; null otherwise." }
                  }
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
        const result = await getBcProjectImportStatusUseCase.execute({
            jobId: req.params.jobId,
        });

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    /**
     * Return queue-only status for manual BC BSO pull sync controls.
     */
    async handleGetBsoPullSyncStatus(_req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC BSO pull sync queue status'
      #swagger.description = 'Returns BullMQ queue state for BC Blanket Sales Order pull sync. This endpoint reads queue state only and does not scan BSO reference tables.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'BC BSO pull sync status retrieved',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Localized success message",
                  example: "Data retrieved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Queue-only status for BC BSO pull sync",
                  properties: {
                    queueName: {
                      type: "string",
                      nullable: false,
                      enum: ["BC_BSO_PULL_SYNC"],
                      description: "BullMQ queue name used for BC BSO pull sync jobs",
                      example: "BC_BSO_PULL_SYNC"
                    },
                    isQueuedOrRunning: {
                      type: "boolean",
                      nullable: false,
                      description: "Whether a BSO sync job is currently waiting or active",
                      example: true
                    },
                    counts: {
                      type: "object",
                      nullable: false,
                      description: "BSO job counts grouped by BullMQ state",
                      properties: {
                        waiting: {
                          type: "integer",
                          nullable: false,
                          description: "Number of BSO sync jobs currently waiting",
                          example: 1
                        },
                        active: {
                          type: "integer",
                          nullable: false,
                          description: "Number of BSO sync jobs currently running",
                          example: 0
                        },
                        delayed: {
                          type: "integer",
                          nullable: false,
                          description: "Number of BSO sync jobs currently delayed",
                          example: 0
                        }
                      }
                    }
                  }
                }
              }
            },
            example: {
              message: "Data retrieved successfully",
              data: {
                queueName: "BC_BSO_PULL_SYNC",
                isQueuedOrRunning: true,
                counts: { waiting: 1, active: 0, delayed: 0 }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await getBcBsoPullSyncStatusUseCase.execute();

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    /**
     * Enqueue a manual BC Blanket Sales Order pull sync job.
     */
    async handleEnqueueBsoPullSync(req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Enqueue BC BSO pull sync'
      #swagger.description = 'Queues a manual Business Central Blanket Sales Order pull sync. Job payload is small and deduplicated per BSO pull domain.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[202] = {
        description: 'BC BSO pull sync enqueued',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Localized success message",
                  example: "Data saved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Metadata for the enqueued BC BSO pull sync job",
                  properties: {
                    queueName: {
                      type: "string",
                      nullable: false,
                      enum: ["BC_BSO_PULL_SYNC"],
                      description: "BullMQ queue name used for BC BSO pull sync jobs",
                      example: "BC_BSO_PULL_SYNC"
                    },
                    triggerType: {
                      type: "string",
                      nullable: false,
                      enum: ["MANUAL"],
                      description: "How the sync job was triggered",
                      example: "MANUAL"
                    },
                    deduplicationId: {
                      type: "string",
                      nullable: false,
                      description: "BullMQ deduplication id used to collapse duplicate pending BSO sync jobs",
                      example: "bc-pull-sync:BLANKET_SALES_ORDER"
                    }
                  }
                }
              }
            },
            example: {
              message: "Data saved successfully",
              data: {
                queueName: "BC_BSO_PULL_SYNC",
                triggerType: "MANUAL",
                deduplicationId: "bc-pull-sync:BLANKET_SALES_ORDER"
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const userActive = res.locals.userActive;
        const result = await enqueueBcBsoPullSyncUseCase.execute({
            triggeredByAccountId: userActive.id,
        });

        res.status(202).json({
            message: langHelper.t("DataSavedSuccessfully"),
            data: result,
        });
    }

    /**
     * Get queue status for BC Production Order pull sync.
     */
    async handleGetProdOrderPullSyncStatus(_req: Request, res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Get BC Production Order pull sync status'
      #swagger.description = 'Returns lightweight BullMQ status for the BC Released Production Order and Resource pull sync queue.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.responses[200] = {
        description: 'BC Production Order pull sync status retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Success response message",
                  example: "Data retrieved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Production Order pull sync queue status",
                  properties: {
                    queueName: {
                      type: "string",
                      enum: ["BC_PROD_ORDER_PULL_SYNC"],
                      nullable: false,
                      description: "BullMQ queue name for BC Released Production Order pull sync",
                      example: "BC_PROD_ORDER_PULL_SYNC"
                    },
                    isQueuedOrRunning: {
                      type: "boolean",
                      nullable: false,
                      description: "Whether the queue currently has waiting or active jobs. Delayed scheduler jobs are counted for visibility but do not disable manual sync.",
                      example: false
                    },
                    counts: {
                      type: "object",
                      nullable: false,
                      description: "Lightweight job counts by BullMQ state",
                      properties: {
                        waiting: { type: "integer", nullable: false, description: "Number of waiting jobs", example: 0 },
                        active: { type: "integer", nullable: false, description: "Number of active jobs", example: 0 },
                        delayed: { type: "integer", nullable: false, description: "Number of delayed jobs", example: 0 }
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
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
        const result = await getBcProdOrderPullSyncStatusUseCase.execute();

        res.json({
            message: langHelper.t("DataRetrievedSuccessfully"),
            data: result,
        });
    }

    /**
     * Reject the retired full PO pull HTTP action; other trigger retirement follows A3/W3.
     */
    async handleEnqueueProdOrderPullSync(_req: Request, _res: Response) {
        /*
      #swagger.tags = ['BcIntegration']
      #swagger.summary = 'Full BC Production Order pull is disabled'
      #swagger.description = 'Disabled full Released Production Order pull. Use Resource Sync for Yard and Actual Resource references. Historical status remains readable; PO creation and targeted readback are separate. Scheduler/worker/retry retirement is completed by A3/W3 and the owner cutover gate.'
      #swagger.deprecated = true
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.autoBody = false
      #swagger.autoQuery = false
      #swagger.responses[503] = { description: 'Full Production Order pull is disabled', content: { 'application/json': { schema: { $ref: '#/components/schemas/YardErrorResponse' }, example: { message: 'Full Production Order pull is disabled. Sync Resources through Yard Configuration.' } } } }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
    */
        throw serviceUnavailable("BcProdOrderPullDisabled");
    }
}

export const bcIntegrationController = new BcIntegrationController();

/**
 * StockMovementController - REST API Controller for Stock Movement
 */
import { Request, Response } from "express";
import { langHelper } from "../../helpers/LangHelper";
import {
  listStockMovementsUseCase,
  stockInUseCase,
  stockOutUseCase,
  stockOutManualUseCase,
  retryBcProductionEntryUseCase,
  previewStockMovementUndoUseCase,
  undoStockMovementUseCase,
  backfillStockMovementCodesUseCase,
} from "../../usecases/stockMovement";

export default class StockMovementController {
  /**
   * GET /stock-movements
   * List stock movements with pagination and filters
   */
  async handleReadAll(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'List stock movements'
          #swagger.description = 'Get paginated stock movements ordered by createdAt DESC, id DESC. Requires inventory.stock_movement.read. actions.undo is preliminary only; preview and submission perform complete validation. Movement-code search uses literal exact/prefix matching; other search keeps reference contains matching.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['search'] = {
              "in": "query",
              "description": "MOV-... uses literal movement-code exact/prefix matching without a leading wildcard. Other input searches reference code by contains match.",
              "example": "MOV-2610-",
              "@schema": {
                  "type": "string",
                  "nullable": false,
                  "example": "MOV-2610-",
                  "description": "MOV-... uses literal movement-code exact/prefix matching without a leading wildcard. Other input searches reference code by contains match."
              }
          }
          #swagger.parameters['ItemId'] = {
              "in": "query",
              "description": "Filter by Item ID",
              "example": "01947b99-4444-7890-a1b2-c3d4e5f67890",
              "@schema": {
                  "type": "string",
                  "format": "uuid",
                  "nullable": false,
                  "example": "01947b99-4444-7890-a1b2-c3d4e5f67890",
                  "description": "Filter by Item ID"
              }
          }
          #swagger.parameters['movementType'] = {
              "in": "query",
              "description": "Filter by movement type",
              "example": "IN",
              "@schema": {
                  "type": "string",
                  "nullable": false,
                  "enum": [
                      "IN",
                      "OUT"
                  ],
                  "example": "IN",
                  "description": "Filter by movement type"
              }
          }
          #swagger.parameters['refType'] = {
              "in": "query",
              "description": "Filter by reference type",
              "example": "BATCH",
              "@schema": {
                  "type": "string",
                  "nullable": false,
                  "enum": [
                      "BATCH",
                      "ORDER_ITEM",
                      "MANUAL",
                      "REPACKING"
                  ],
                  "example": "BATCH",
                  "description": "Filter by reference type"
              }
          }
          #swagger.parameters['RefId'] = {
              "in": "query",
              "description": "Filter by reference ID (UUID or BIGINT as string)",
              "example": "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
              "@schema": {
                  "type": "string",
                  "nullable": false,
                  "example": "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                  "description": "Filter by reference ID (UUID or BIGINT as string)"
              }
          }
          #swagger.parameters['createdAt'] = {
              "in": "query",
              "description": "Filter by createdAt date (YYYY-MM-DD, business calendar)",
              "example": "2026-01-20",
              "@schema": {
                  "type": "string",
                  "format": "date",
                  "nullable": false,
                  "example": "2026-01-20",
                  "description": "Filter by createdAt date (YYYY-MM-DD, business calendar)"
              }
          }
          #swagger.parameters['timezone'] = {
              "in": "query",
              "description": "Timezone for createdAt filter (IANA). Defaults to business TZ (Asia/Singapore)",
              "example": "Asia/Singapore",
              "@schema": {
                  "type": "string",
                  "nullable": false,
                  "example": "Asia/Singapore",
                  "description": "Timezone for createdAt filter (IANA). Defaults to business TZ (Asia/Singapore)"
              }
          }

          #swagger.responses[200] = {
              description: 'Stock movements retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          nullable: false,
                          description: "Stock movement history response envelope",
                          example: { message: "Data retrieved successfully", data: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 } },
                          properties: {
                              message: { type: "string", nullable: false, description: "Localized response message", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  nullable: false,
                                  description: "Paginated stock movement history",
                                  example: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 },
                                  properties: {
                                      count: { type: "integer", nullable: false, description: "Total records", example: 2 },
                                      records: {
                                          type: "array",
                                          nullable: false,
                                          description: "Movement records on the requested page",
                                          example: [],
                                          items: {
                                              type: "object",
                                              nullable: false,
                                              description: "Movement ledger record with preliminary undo actions",
                                              example: { id: 123, movementCode: "MOV-2610-00001", undoOf: null, undoneBy: null, undoReasonCode: null, undoNote: null, actions: { undo: { canPreview: true, blockedReasonCode: null, blockedReasonMessage: null } } },
                                              required: ["movementCode", "undoOf", "undoneBy", "undoReasonCode", "undoNote", "actions"],
                                              properties: {
                                                  id: { type: "integer", nullable: false, description: "Stock movement ID", example: 1 },
                                                  movementCode: { type: "string", nullable: true, maxLength: 30, description: "Permanent movement code; null until legacy backfill", example: "MOV-2610-00001" },
                                                  undoOf: {
                                                      "type": "object",
                                                      "nullable": true,
                                                      "description": "Related movement; null when no relation exists",
                                                      "required": [
                                                          "id",
                                                          "movementCode"
                                                      ],
                                                      "properties": {
                                                          "id": {
                                                              "type": "integer",
                                                              "nullable": false,
                                                              "minimum": 1,
                                                              "description": "Numeric Stock Movement ID",
                                                              "example": 123
                                                          },
                                                          "movementCode": {
                                                              "type": "string",
                                                              "nullable": true,
                                                              "maxLength": 30,
                                                              "description": "Permanent monthly movement code",
                                                              "example": "MOV-2610-00001"
                                                          }
                                                      },
                                                      "example": {
                                                          "id": 123,
                                                          "movementCode": "MOV-2610-00001"
                                                      }
                                                  },
                                                  undoneBy: {
                                                      "type": "object",
                                                      "nullable": true,
                                                      "description": "Related movement; null when no relation exists",
                                                      "required": [
                                                          "id",
                                                          "movementCode"
                                                      ],
                                                      "properties": {
                                                          "id": {
                                                              "type": "integer",
                                                              "nullable": false,
                                                              "minimum": 1,
                                                              "description": "Numeric Stock Movement ID",
                                                              "example": 123
                                                          },
                                                          "movementCode": {
                                                              "type": "string",
                                                              "nullable": true,
                                                              "maxLength": 30,
                                                              "description": "Permanent monthly movement code",
                                                              "example": "MOV-2610-00001"
                                                          }
                                                      },
                                                      "example": {
                                                          "id": 123,
                                                          "movementCode": "MOV-2610-00001"
                                                      }
                                                  },
                                                  undoReasonCode: {
                                                      "type": "string",
                                                      "enum": [
                                                          "WRONG_ITEM_SCANNED",
                                                          "WRONG_QUANTITY",
                                                          "DUPLICATE_ENTRY",
                                                          "DELIVERY_CANCELLED",
                                                          "OTHER",
                                                          null
                                                      ],
                                                      "nullable": true,
                                                      "description": "Compensation reason; null for normal movements",
                                                      "example": null
                                                  },
                                                  undoNote: { type: "string", nullable: true, maxLength: 255, description: "Complete optional compensation note; null for normal movements", example: null },
                                                  actions: {
                                                      type: "object",
                                                      nullable: false,
                                                      required: ["undo"],
                                                      description: "Permission and preliminary business action availability",
                                                      example: { undo: { canPreview: true, blockedReasonCode: null, blockedReasonMessage: null } },
                                                      properties: { undo: {
                                                          "type": "object",
                                                          "nullable": false,
                                                          "description": "Preliminary undo action eligibility",
                                                          "required": [
                                                              "canPreview",
                                                              "blockedReasonCode",
                                                              "blockedReasonMessage"
                                                          ],
                                                          "properties": {
                                                              "canPreview": {
                                                                  "type": "boolean",
                                                                  "nullable": false,
                                                                  "description": "Permission and preliminary list eligibility only; not a complete bundle audit",
                                                                  "example": true
                                                              },
                                                              "blockedReasonCode": {
                                                                  "type": "string",
                                                                  "enum": [
                                                                      "UNDO_PERMISSION_REQUIRED",
                                                                      "UNSUPPORTED_MOVEMENT",
                                                                      "ALREADY_UNDONE",
                                                                      "MOVEMENT_CODE_MISSING",
                                                                      "INSUFFICIENT_STOCK",
                                                                      "STOCK_LIMIT_EXCEEDED",
                                                                      "BUNDLE_DATA_MISMATCH",
                                                                      "BUNDLE_STATUS_MISMATCH",
                                                                      "BC_UNDO_BLOCKED",
                                                                      "SUBSEQUENT_BC_UNDO_BLOCKED",
                                                                      null
                                                                  ],
                                                                  "nullable": true,
                                                                  "description": "One primary machine-readable blocker; null when allowed",
                                                                  "example": null
                                                              },
                                                              "blockedReasonMessage": {
                                                                  "type": "string",
                                                                  "nullable": true,
                                                                  "description": "Localized blocker explanation; null when allowed",
                                                                  "example": null
                                                              }
                                                          },
                                                          "example": {
                                                              "canPreview": true,
                                                              "blockedReasonCode": null,
                                                              "blockedReasonMessage": null
                                                          }
                                                      } }
                                                  },
                                                  ItemId: { type: "string", nullable: false, format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                                  CreatedByAccountId: { type: "string", format: "uuid", nullable: true, description: "Account ID that created the stock movement. Null for historical rows.", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                                  CreatedByAccount: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "Stock movement creator summary. Null for historical rows.",
                                                      example: { id: "01947b99-3333-7890-a1b2-c3d4e5f67890", fullName: "Warehouse Staff" },
                                                      properties: {
                                                          id: { type: "string", nullable: false, format: "uuid", description: "Creator account ID", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                                          fullName: { type: "string", nullable: false, description: "Creator account full name", example: "Warehouse Staff" }
                                                      }
                                                  },
                                                  movementType: { type: "string", nullable: false, enum: ["IN", "OUT"], description: "Movement type", example: "IN" },
                                                  qty: { type: "integer", nullable: false, description: "Moved quantity (pcs)", example: 10 },
                                                  qtyBefore: { type: "integer", nullable: false, description: "Quantity before movement", example: 100 },
                                                  qtyAfter: { type: "integer", nullable: false, description: "Quantity after movement", example: 110 },
                                                  refType: { type: "string", nullable: false, enum: ["BATCH", "ORDER_ITEM", "MANUAL", "REPACKING"], description: "Reference type", example: "BATCH" },
                                                  refId: { type: "string", nullable: false, description: "Reference ID (UUID or BIGINT as string)", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                                  refCode: { type: "string", nullable: false, description: "Reference code (e.g., batchCode, orderCode)", example: "BATCH-26010001" },
                                                  bcProductionEntryOutbox: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "BC Production Entry outbox summary for Stock In movements. Null when the movement is not linked to BC Production Output.",
                                                      example: { id: 321, status: "PENDING", attemptCount: 0, lastErrorCode: null, lastErrorMessage: null, bcDocumentNo: null, bcEntryNo: null, processedAt: null },
                                                      properties: {
                                                          id: { type: "integer", nullable: false, description: "BC Integration Outbox ID", example: 321 },
                                                          status: { type: "string", enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"], nullable: false, description: "BC Production Entry outbox status", example: "FAILED" },
                                                          attemptCount: { type: "integer", nullable: false, description: "Number of worker push attempts", example: 1 },
                                                          lastErrorCode: { type: "string", nullable: true, description: "Last BC or worker error code", example: "BC_POST_FAILED" },
                                                          lastErrorMessage: { type: "string", nullable: true, description: "Last BC or worker error message", example: "BC rejected Production Entry payload" },
                                                          bcDocumentNo: { type: "string", nullable: true, description: "BC document number returned by Production Entry push", example: "RPO-JGP26-00001" },
                                                          bcEntryNo: { type: "string", nullable: true, description: "BC Production Entry No. returned by BC", example: "1042" },
                                                          processedAt: { type: "string", format: "date-time", nullable: true, description: "Timestamp when the outbox was successfully processed", example: "2026-07-17T08:15:30Z" }
                                                      }
                                                  },
                                                  createdAt: { type: "string", nullable: false, format: "date-time", description: "Creation timestamp (UTC)", example: "2026-01-20T10:15:00Z" },
                                                  updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp (UTC)", example: "2026-01-21T11:00:00Z" }
                                              }
                                          }
                                      },
                                      page: { type: "integer", nullable: false, description: "Current page", example: 1 },
                                      pageSize: { type: "integer", nullable: false, description: "Items per page", example: 10 },
                                      pageNum: { type: "integer", nullable: false, description: "Total pages", example: 1 }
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
    const result = await listStockMovementsUseCase.execute(
      req.query,
      res.locals.userActive,
    );

    res.json({
      message: langHelper.t("DataRetrievedSuccessfully"),
      data: result,
    });
  }

  async handleUndoPreview(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Preview whole-movement undo'
          #swagger.description = 'Requires inventory.stock_movement.undo. Returns HTTP 200 for found movements even when business eligibility is blocked. Read-only: no stock reservation, code allocation, or outbox cancellation. Checks complete bundle snapshots/status, current Item stock, target Production Entry safety and subsequent Stock In BC exposure. Submission revalidates under locks; preview is not a reservation.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['stockMovementId'] = { in: 'path', required: true, '@schema': { type: 'integer', nullable: false, minimum: 1, description: 'Positive numeric original movement ID, not its display code', example: 123 }, description: 'Positive numeric original movement ID, not its display code', example: 123 }
          #swagger.responses[200] = {
              description: 'Observed projection and complete eligibility, including blocked business cases',
              content: { 'application/json': {
                  schema: {
                      "type": "object",
                      "nullable": false,
                      "description": "Standard success envelope",
                      "required": [
                          "message",
                          "data"
                      ],
                      "properties": {
                          "message": {
                              "type": "string",
                              "nullable": false,
                              "description": "Localized response message",
                              "example": "Data retrieved successfully"
                          },
                          "data": {
                              "type": "object",
                              "nullable": false,
                              "description": "Preview result, including blocked business cases",
                              "required": [
                                  "movement",
                                  "undo",
                                  "eligibility"
                              ],
                              "properties": {
                                  "movement": {
                                      "type": "object",
                                      "nullable": false,
                                      "description": "Original movement summary",
                                      "required": [
                                          "id",
                                          "movementCode",
                                          "ItemId",
                                          "movementType",
                                          "qty",
                                          "refType",
                                          "refId",
                                          "refCode",
                                          "createdAt",
                                          "CreatedByAccount"
                                      ],
                                      "properties": {
                                          "id": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "description": "Numeric Stock Movement ID",
                                              "example": 123
                                          },
                                          "movementCode": {
                                              "type": "string",
                                              "nullable": true,
                                              "maxLength": 30,
                                              "description": "Permanent monthly movement code",
                                              "example": "MOV-2610-00001"
                                          },
                                          "ItemId": {
                                              "type": "string",
                                              "nullable": false,
                                              "format": "uuid",
                                              "description": "Item identifier",
                                              "example": "01947b99-4444-7890-a1b2-c3d4e5f67890"
                                          },
                                          "movementType": {
                                              "type": "string",
                                              "nullable": false,
                                              "enum": [
                                                  "IN",
                                                  "OUT"
                                              ],
                                              "description": "Stock movement direction",
                                              "example": "IN"
                                          },
                                          "qty": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "maximum": 4294967295,
                                              "description": "Complete movement quantity in pieces",
                                              "example": 10
                                          },
                                          "refType": {
                                              "type": "string",
                                              "nullable": false,
                                              "enum": [
                                                  "BATCH",
                                                  "ORDER_ITEM",
                                                  "MANUAL",
                                                  "REPACKING"
                                              ],
                                              "description": "Original reference classification",
                                              "example": "BATCH"
                                          },
                                          "refId": {
                                              "type": "string",
                                              "nullable": false,
                                              "description": "Original reference ID",
                                              "example": "01947b99-aaa1-7890-a1b2-c3d4e5f67890"
                                          },
                                          "refCode": {
                                              "type": "string",
                                              "nullable": false,
                                              "description": "Original reference display code",
                                              "example": "BATCH-26100001"
                                          },
                                          "createdAt": {
                                              "type": "string",
                                              "nullable": false,
                                              "format": "date-time",
                                              "description": "Original creation timestamp in UTC",
                                              "example": "2026-10-13T01:00:00Z"
                                          },
                                          "CreatedByAccount": {
                                              "type": "object",
                                              "nullable": true,
                                              "description": "Creator summary; null for historical rows",
                                              "required": [
                                                  "id",
                                                  "fullName"
                                              ],
                                              "properties": {
                                                  "id": {
                                                      "type": "string",
                                                      "nullable": false,
                                                      "format": "uuid",
                                                      "description": "Creator account ID",
                                                      "example": "01947b99-3333-7890-a1b2-c3d4e5f67890"
                                                  },
                                                  "fullName": {
                                                      "type": "string",
                                                      "nullable": false,
                                                      "description": "Creator full name",
                                                      "example": "Warehouse Staff"
                                                  }
                                              },
                                              "example": {
                                                  "id": "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                                  "fullName": "Warehouse Staff"
                                              }
                                          }
                                      },
                                      "example": {
                                          "id": 123,
                                          "movementCode": "MOV-2610-00001",
                                          "ItemId": "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                          "movementType": "IN",
                                          "qty": 10,
                                          "refType": "BATCH",
                                          "refId": "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                                          "refCode": "BATCH-26100001",
                                          "createdAt": "2026-10-13T01:00:00Z",
                                          "CreatedByAccount": {
                                              "id": "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                              "fullName": "Warehouse Staff"
                                          }
                                      }
                                  },
                                  "undo": {
                                      "type": "object",
                                      "nullable": false,
                                      "description": "Read-only inverse projection; not a reservation",
                                      "required": [
                                          "movementType",
                                          "qty",
                                          "qtyBefore",
                                          "qtyAfter"
                                      ],
                                      "properties": {
                                          "movementType": {
                                              "type": "string",
                                              "nullable": false,
                                              "enum": [
                                                  "IN",
                                                  "OUT"
                                              ],
                                              "description": "Inverse of the original direction",
                                              "example": "OUT"
                                          },
                                          "qty": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "maximum": 4294967295,
                                              "description": "Complete movement quantity in pieces",
                                              "example": 10
                                          },
                                          "qtyBefore": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 0,
                                              "maximum": 4294967295,
                                              "description": "Current observed Item stock",
                                              "example": 20
                                          },
                                          "qtyAfter": {
                                              "type": "integer",
                                              "nullable": false,
                                              "description": "Signed projected Item stock; may be negative when blocked",
                                              "example": 10
                                          }
                                      },
                                      "example": {
                                          "movementType": "OUT",
                                          "qty": 10,
                                          "qtyBefore": 20,
                                          "qtyAfter": 10
                                      }
                                  },
                                  "eligibility": {
                                      "type": "object",
                                      "nullable": false,
                                      "description": "Complete eligibility for this read",
                                      "required": [
                                          "canUndo",
                                          "blockedReasonCode",
                                          "blockedReasonMessage"
                                      ],
                                      "properties": {
                                          "canUndo": {
                                              "type": "boolean",
                                              "nullable": false,
                                              "description": "Complete observed business eligibility; submission revalidates",
                                              "example": true
                                          },
                                          "blockedReasonCode": {
                                              "type": "string",
                                              "enum": [
                                                  "UNDO_PERMISSION_REQUIRED",
                                                  "UNSUPPORTED_MOVEMENT",
                                                  "ALREADY_UNDONE",
                                                  "MOVEMENT_CODE_MISSING",
                                                  "INSUFFICIENT_STOCK",
                                                  "STOCK_LIMIT_EXCEEDED",
                                                  "BUNDLE_DATA_MISMATCH",
                                                  "BUNDLE_STATUS_MISMATCH",
                                                  "BC_UNDO_BLOCKED",
                                                  "SUBSEQUENT_BC_UNDO_BLOCKED",
                                                  null
                                              ],
                                              "nullable": true,
                                              "description": "One primary machine-readable blocker; null when allowed",
                                              "example": null
                                          },
                                          "blockedReasonMessage": {
                                              "type": "string",
                                              "nullable": true,
                                              "description": "Localized blocker explanation; null when allowed",
                                              "example": null
                                          }
                                      },
                                      "example": {
                                          "canUndo": true,
                                          "blockedReasonCode": null,
                                          "blockedReasonMessage": null
                                      }
                                  }
                              },
                              "example": {
                                  "movement": {
                                      "id": 123,
                                      "movementCode": "MOV-2610-00001",
                                      "ItemId": "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                      "movementType": "IN",
                                      "qty": 10,
                                      "refType": "BATCH",
                                      "refId": "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                                      "refCode": "BATCH-26100001",
                                      "createdAt": "2026-10-13T01:00:00Z",
                                      "CreatedByAccount": {
                                          "id": "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                          "fullName": "Warehouse Staff"
                                      }
                                  },
                                  "undo": {
                                      "movementType": "OUT",
                                      "qty": 10,
                                      "qtyBefore": 20,
                                      "qtyAfter": 10
                                  },
                                  "eligibility": {
                                      "canUndo": true,
                                      "blockedReasonCode": null,
                                      "blockedReasonMessage": null
                                  }
                              }
                          }
                      },
                      "example": {
                          "message": "Data retrieved successfully",
                          "data": {
                              "movement": {
                                  "id": 123,
                                  "movementCode": "MOV-2610-00001",
                                  "ItemId": "01947b99-4444-7890-a1b2-c3d4e5f67890",
                                  "movementType": "IN",
                                  "qty": 10,
                                  "refType": "BATCH",
                                  "refId": "01947b99-aaa1-7890-a1b2-c3d4e5f67890",
                                  "refCode": "BATCH-26100001",
                                  "createdAt": "2026-10-13T01:00:00Z",
                                  "CreatedByAccount": {
                                      "id": "01947b99-3333-7890-a1b2-c3d4e5f67890",
                                      "fullName": "Warehouse Staff"
                                  }
                              },
                              "undo": {
                                  "movementType": "OUT",
                                  "qty": 10,
                                  "qtyBefore": 20,
                                  "qtyAfter": 10
                              },
                              "eligibility": {
                                  "canUndo": true,
                                  "blockedReasonCode": null,
                                  "blockedReasonMessage": null
                              }
                          }
                      }
                  },
                  examples: {
                      allowed: { summary: 'Eligible Stock In undo', value: {
                          message: 'Data retrieved successfully',
                          data: {
                              movement: { id: 123, movementCode: 'MOV-2610-00001', ItemId: '01947b99-4444-7890-a1b2-c3d4e5f67890', movementType: 'IN', qty: 10, refType: 'BATCH', refId: '01947b99-aaa1-7890-a1b2-c3d4e5f67890', refCode: 'BATCH-26100001', createdAt: '2026-10-13T01:00:00Z', CreatedByAccount: { id: '01947b99-3333-7890-a1b2-c3d4e5f67890', fullName: 'Warehouse Staff' } },
                              undo: { movementType: 'OUT', qty: 10, qtyBefore: 20, qtyAfter: 10 },
                              eligibility: { canUndo: true, blockedReasonCode: null, blockedReasonMessage: null }
                          }
                      } },
                      blocked: { summary: 'Insufficient current stock; signed projection', value: {
                          message: 'Data retrieved successfully',
                          data: {
                              movement: { id: 123, movementCode: 'MOV-2610-00001', ItemId: '01947b99-4444-7890-a1b2-c3d4e5f67890', movementType: 'IN', qty: 10, refType: 'BATCH', refId: '01947b99-aaa1-7890-a1b2-c3d4e5f67890', refCode: 'BATCH-26100001', createdAt: '2026-10-13T01:00:00Z', CreatedByAccount: null },
                              undo: { movementType: 'OUT', qty: 10, qtyBefore: 5, qtyAfter: -5 },
                              eligibility: { canUndo: false, blockedReasonCode: 'INSUFFICIENT_STOCK', blockedReasonMessage: 'Undo would make Item stock negative.' }
                          }
                      } }
                  }
              } }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    const result = await previewStockMovementUndoUseCase.execute({
      stockMovementId: req.params.stockMovementId,
      actor: res.locals.userActive,
    });
    res.json({
      message: langHelper.t("DataRetrievedSuccessfully"),
      data: result,
    });
  }

  async handleUndo(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Undo a whole stock movement'
          #swagger.description = 'Requires inventory.stock_movement.undo. Supports normal IN/OUT with BATCH reference only; adjustments, replacement/order-linked movements, and compensations cannot be undone. Revalidates current stock, complete bundle snapshots/status, and BC safety inside one transaction. Appends one coded compensation and cancels only eligible target outboxes; no compensation BC outbox is created. Only reasonCode and optional note are accepted. Already-undone targets return ALREADY_UNDONE with HTTP 409.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['stockMovementId'] = { in: 'path', required: true, '@schema': { type: 'integer', nullable: false, minimum: 1, description: 'Positive original movement ID', example: 123 }, description: 'Positive original movement ID', example: 123 }
          #swagger.requestBody = {
              required: true,
              content: { 'application/json': {
                  schema: {
                      "type": "object",
                      "nullable": false,
                      "description": "Only the reason and note are client-controlled",
                      "required": [
                          "reasonCode"
                      ],
                      "properties": {
                          "reasonCode": {
                              "type": "string",
                              "nullable": false,
                              "enum": [
                                  "WRONG_ITEM_SCANNED",
                                  "WRONG_QUANTITY",
                                  "DUPLICATE_ENTRY",
                                  "DELIVERY_CANCELLED",
                                  "OTHER"
                              ],
                              "description": "Approved compensation reason",
                              "example": "WRONG_ITEM_SCANNED"
                          },
                          "note": {
                              "type": "string",
                              "nullable": true,
                              "maxLength": 255,
                              "description": "Optional note, trimmed; omitted/null/blank is stored as null, including OTHER",
                              "example": "Wrong bundle scanned"
                          }
                      },
                      "example": {
                          "reasonCode": "WRONG_ITEM_SCANNED",
                          "note": "Wrong bundle scanned"
                      },
                      "additionalProperties": false
                  },
                  examples: {
                      wrongItem: { summary: 'Wrong bundle scanned', value: { reasonCode: 'WRONG_ITEM_SCANNED', note: 'Wrong bundle scanned' } },
                      other: { summary: 'OTHER without a note is valid', value: { reasonCode: 'OTHER', note: null } }
                  }
              } }
          }
          #swagger.responses[201] = {
              description: 'Committed compensation and original identity; both movement codes are non-null',
              content: { 'application/json': {
                  schema: {
                      "type": "object",
                      "nullable": false,
                      "description": "Standard success envelope",
                      "required": [
                          "message",
                          "data"
                      ],
                      "properties": {
                          "message": {
                              "type": "string",
                              "nullable": false,
                              "description": "Localized response message",
                              "example": "Data saved successfully"
                          },
                          "data": {
                              "type": "object",
                              "nullable": false,
                              "description": "Committed whole-movement undo result",
                              "required": [
                                  "movement",
                                  "undoOf"
                              ],
                              "properties": {
                                  "movement": {
                                      "type": "object",
                                      "nullable": false,
                                      "description": "Committed compensation",
                                      "required": [
                                          "id",
                                          "movementCode",
                                          "movementType",
                                          "qty",
                                          "qtyBefore",
                                          "qtyAfter"
                                      ],
                                      "properties": {
                                          "id": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "description": "Numeric Stock Movement ID",
                                              "example": 124
                                          },
                                          "movementCode": {
                                              "type": "string",
                                              "nullable": false,
                                              "maxLength": 30,
                                              "description": "Permanent monthly movement code",
                                              "example": "MOV-2610-00002"
                                          },
                                          "movementType": {
                                              "type": "string",
                                              "nullable": false,
                                              "enum": [
                                                  "IN",
                                                  "OUT"
                                              ],
                                              "description": "Stock movement direction",
                                              "example": "OUT"
                                          },
                                          "qty": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "maximum": 4294967295,
                                              "description": "Complete movement quantity in pieces",
                                              "example": 10
                                          },
                                          "qtyBefore": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 0,
                                              "maximum": 4294967295,
                                              "description": "Item stock in pieces",
                                              "example": 20
                                          },
                                          "qtyAfter": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 0,
                                              "maximum": 4294967295,
                                              "description": "Item stock in pieces",
                                              "example": 10
                                          }
                                      },
                                      "example": {
                                          "id": 124,
                                          "movementCode": "MOV-2610-00002",
                                          "movementType": "OUT",
                                          "qty": 10,
                                          "qtyBefore": 20,
                                          "qtyAfter": 10
                                      }
                                  },
                                  "undoOf": {
                                      "type": "object",
                                      "nullable": false,
                                      "description": "Original identity with a non-null code",
                                      "required": [
                                          "id",
                                          "movementCode"
                                      ],
                                      "properties": {
                                          "id": {
                                              "type": "integer",
                                              "nullable": false,
                                              "minimum": 1,
                                              "description": "Numeric Stock Movement ID",
                                              "example": 123
                                          },
                                          "movementCode": {
                                              "type": "string",
                                              "nullable": false,
                                              "maxLength": 30,
                                              "description": "Permanent monthly movement code",
                                              "example": "MOV-2610-00001"
                                          }
                                      },
                                      "example": {
                                          "id": 123,
                                          "movementCode": "MOV-2610-00001"
                                      }
                                  }
                              },
                              "example": {
                                  "movement": {
                                      "id": 124,
                                      "movementCode": "MOV-2610-00002",
                                      "movementType": "OUT",
                                      "qty": 10,
                                      "qtyBefore": 20,
                                      "qtyAfter": 10
                                  },
                                  "undoOf": {
                                      "id": 123,
                                      "movementCode": "MOV-2610-00001"
                                  }
                              }
                          }
                      },
                      "example": {
                          "message": "Data saved successfully",
                          "data": {
                              "movement": {
                                  "id": 124,
                                  "movementCode": "MOV-2610-00002",
                                  "movementType": "OUT",
                                  "qty": 10,
                                  "qtyBefore": 20,
                                  "qtyAfter": 10
                              },
                              "undoOf": {
                                  "id": 123,
                                  "movementCode": "MOV-2610-00001"
                              }
                          }
                      }
                  },
                  example: { message: 'Data saved successfully', data: { movement: { id: 124, movementCode: 'MOV-2610-00002', movementType: 'OUT', qty: 10, qtyBefore: 20, qtyAfter: 10 }, undoOf: { id: 123, movementCode: 'MOV-2610-00001' } } }
              } }
          }
          #swagger.responses[400] = { description: 'Business blocker with a stable code, or JSON parser rejection with message only', content: { 'application/json': { schema: {
              type: 'object', nullable: false, description: 'Business rejection or invalid JSON body',
              oneOf: [{
              "type": "object",
              "nullable": false,
              "description": "HTTP 400 submission business error",
              "required": [
                  "message",
                  "code"
              ],
              "properties": {
                  "message": {
                      "type": "string",
                      "nullable": false,
                      "description": "Localized business rejection",
                      "example": "Undo would make Item stock negative."
                  },
                  "code": {
                      "type": "string",
                      "nullable": false,
                      "enum": [
                          "UNSUPPORTED_MOVEMENT",
                          "MOVEMENT_CODE_MISSING",
                          "INSUFFICIENT_STOCK",
                          "STOCK_LIMIT_EXCEEDED",
                          "BUNDLE_DATA_MISMATCH",
                          "BUNDLE_STATUS_MISMATCH",
                          "BC_UNDO_BLOCKED",
                          "SUBSEQUENT_BC_UNDO_BLOCKED"
                      ],
                      "description": "Business blocker; FE must not parse the message",
                      "example": "INSUFFICIENT_STOCK"
                  }
              },
              "example": {
                  "message": "Undo would make Item stock negative.",
                  "code": "INSUFFICIENT_STOCK"
              }
          }, {
              type: 'object', nullable: false, description: 'JSON syntax or strict-mode parser rejection before schema validation',
              required: ['message'], additionalProperties: false,
              properties: { message: { type: 'string', nullable: false, description: 'Localized parser rejection without the original body', example: 'Invalid JSON body. Send a JSON object or array.' } },
              example: { message: 'Invalid JSON body. Send a JSON object or array.' }
          }],
              example: {"message":"Undo would make Item stock negative.","code":"INSUFFICIENT_STOCK"}
          } } } }
          #swagger.responses[409] = { description: 'Already undone, including concurrent duplicate submission', content: { 'application/json': { schema: {
              "type": "object",
              "nullable": false,
              "description": "HTTP 409 already-undone or concurrent duplicate undo",
              "required": [
                  "message",
                  "code"
              ],
              "properties": {
                  "message": {
                      "type": "string",
                      "nullable": false,
                      "description": "Localized conflict explanation",
                      "example": "This stock movement has already been undone."
                  },
                  "code": {
                      "type": "string",
                      "nullable": false,
                      "enum": [
                          "ALREADY_UNDONE"
                      ],
                      "description": "Stable duplicate undo code",
                      "example": "ALREADY_UNDONE"
                  }
              },
              "example": {
                  "message": "This stock movement has already been undone.",
                  "code": "ALREADY_UNDONE"
              }
          } } } }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    const result = await undoStockMovementUseCase.execute({
      stockMovementId: req.params.stockMovementId,
      data: req.body,
      actor: res.locals.userActive,
    });
    res
      .status(201)
      .json({ message: langHelper.t("DataSavedSuccessfully"), data: result });
  }

  async handleBackfillCodes(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Backfill legacy movement codes'
          #swagger.description = 'Developer-operated, authenticated and explicitly Admin-only; no new permission or FE action. Processes only null codes, ID ascending, using historical createdAt month in APP_TZ. Repeat until processedCount is zero. Business data and timestamps are preserved. Concurrently changed candidate batches return a retry error, never a false successful zero. Deploy all code-generating writers and apply migrations before using this endpoint.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.requestBody = { required: false, content: { 'application/json': { schema: {
              "type": "object",
              "nullable": false,
              "description": "Optional bounded developer-operated batch size",
              "required": [],
              "properties": {
                  "limit": {
                      "type": "integer",
                      "nullable": false,
                      "minimum": 1,
                      "maximum": 500,
                      "default": 100,
                      "description": "Maximum null-code rows to process in this call",
                      "example": 100
                  }
              },
              "example": {
                  "limit": 100
              },
              "additionalProperties": false
          }, example: { limit: 100 } } } }
          #swagger.responses[200] = {
              description: 'Committed bounded processing, including an empty batch',
              content: { 'application/json': {
                  schema: {
                      "type": "object",
                      "nullable": false,
                      "description": "Standard success envelope",
                      "required": [
                          "message",
                          "data"
                      ],
                      "properties": {
                          "message": {
                              "type": "string",
                              "nullable": false,
                              "description": "Localized response message",
                              "example": "Data saved successfully"
                          },
                          "data": {
                              "type": "object",
                              "nullable": false,
                              "description": "Bounded backfill result; no total count or cursor",
                              "required": [
                                  "processedCount"
                              ],
                              "properties": {
                                  "processedCount": {
                                      "type": "integer",
                                      "nullable": false,
                                      "minimum": 0,
                                      "maximum": 500,
                                      "description": "Committed processed rows; repeat until zero",
                                      "example": 100
                                  }
                              },
                              "example": {
                                  "processedCount": 100
                              }
                          }
                      },
                      "example": {
                          "message": "Data saved successfully",
                          "data": {
                              "processedCount": 100
                          }
                      }
                  },
                  examples: {
                      processed: { value: { message: 'Data saved successfully', data: { processedCount: 100 } } },
                      complete: { value: { message: 'Data saved successfully', data: { processedCount: 0 } } }
                  }
              } }
          }
          #swagger.responses[400] = {
              description: 'Invalid JSON syntax or primitive JSON body rejected before schema validation',
              content: { 'application/json': { schema: {
                  type: 'object', nullable: false, description: 'Safe parser rejection', required: ['message'],
                  properties: { message: { type: 'string', nullable: false, description: 'Localized parser rejection without the original body', example: 'Invalid JSON body. Send a JSON object or array.' } },
                  example: { message: 'Invalid JSON body. Send a JSON object or array.' }
              } } }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[403] = { $ref: '#/components/responses/403' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    const result = await backfillStockMovementCodesUseCase.execute({
      data: req.body,
      actor: res.locals.userActive,
    });
    res.json({ message: langHelper.t("DataSavedSuccessfully"), data: result });
  }

  /**
   * POST /stock-movements/stock-in
   * Stock in bundles by QR scanning
   */
  async handleStockIn(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Stock in bundles'
          #swagger.description = 'Stock in bundles by QR scanning. Accepts bundles with QR_GENERATED or STOCK_OUT status. Partial success is supported. Permanent movement codes are allocated internally; scan request and response shapes remain unchanged.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["bundleIds"],
                          properties: {
                              bundleIds: {
                                  type: "array",
                                  description: "List of QR bundle IDs (max 100)",
                                  items: {
                                      type: "string",
                                      format: "uuid",
                                      description: "QR bundle ID",
                                      nullable: false,
                                      example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890"
                                  },
                                  example: [
                                      "01947b99-aaa2-7890-a1b2-c3d4e5f67890",
                                      "01947b99-aaa3-7890-a1b2-c3d4e5f67890"
                                  ],
                                  nullable: false
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"bundleIds":["01947b99-aaa2-7890-a1b2-c3d4e5f67890","01947b99-aaa3-7890-a1b2-c3d4e5f67890"]}
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Stock in result summary',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", nullable: false, description: "Localized response message" },
                              data: {
                                  type: "object",
                                  properties: {
                                      total: { type: "integer", description: "Total bundles processed", example: 2, nullable: false },
                                      successCount: { type: "integer", description: "Number of successful bundles", example: 1, nullable: false },
                                      failedCount: { type: "integer", description: "Number of failed bundles", example: 1, nullable: false },
                                      results: {
                                          type: "array",
                                          description: "Per-bundle result",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  bundleId: { type: "string", format: "uuid", description: "Bundle ID", example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890", nullable: false },
                                                  status: { type: "string", enum: ["SUCCESS", "FAILED"], description: "Result status", example: "FAILED", nullable: false },
                                                  reason: { type: "string", nullable: true, enum: ["ALREADY_IN_STOCK", "INVALID_STATUS", "NOT_FOUND", "BC_MAPPING_INCOMPLETE", "BC_PC_UOM_MISSING", "SYSTEM_ERROR"], description: "Failure reason (only if FAILED)", example: "BC_MAPPING_INCOMPLETE" }
                                              },
                                              nullable: false,
                                              description: "Processing outcome for one scanned bundle",
                                              example: {"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"BC_MAPPING_INCOMPLETE"}
                                          },
                                          nullable: false,
                                          example: [{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"BC_MAPPING_INCOMPLETE"}]
                                      }
                                  },
                                  nullable: false,
                                  description: "Stock movement operation result",
                                  example: {"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"BC_MAPPING_INCOMPLETE"}]}
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"message":"Data retrieved successfully","data":{"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"BC_MAPPING_INCOMPLETE"}]}}
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    // Movement authors must come from the authenticated context, never request data.
    const result = await stockInUseCase.execute({
      data: req.body,
      CreatedByAccountId: res.locals.userActive.id,
    });

    res.json({
      message: langHelper.t("DataRetrievedSuccessfully"),
      data: result,
    });
  }

  /**
   * POST /stock-movements/:stockMovementId/bc-production-entry/retry
   * Retry BC Production Entry push for one Stock Movement
   */
  async handleRetryBcProductionEntry(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Retry BC Production Entry sync'
          #swagger.description = 'Requeues Business Central Production Entry push when the current outbox is retryable. Cancelled outboxes and already-undone source movements cannot be retried. Response and permission requirements remain unchanged.'
          #swagger.security = [{ bearerAuth: [] }]
          #swagger.parameters['stockMovementId'] = {
              "in": "path",
              "required": true,
              "description": "Stock Movement ID linked to a BC Production Entry outbox",
              "example": 123,
              "@schema": {
                  "type": "integer",
                  "nullable": false,
                  "example": 123,
                  "description": "Stock Movement ID linked to a BC Production Entry outbox"
              }
          }
          #swagger.responses[202] = {
              description: 'BC Production Entry retry enqueued',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", nullable: false, description: "Success response message", example: "Data saved successfully" },
                              data: {
                                  type: "object",
                                  nullable: false,
                                  description: "Retry enqueue result for BC Production Entry push",
                                  properties: {
                                      outboxId: { type: "string", nullable: false, description: "BC Integration Outbox ID that will be retried", example: "321" },
                                      runId: { type: "string", nullable: false, description: "BC Integration Run ID used by Log Center for this retry", example: "654" },
                                      queueName: { type: "string", enum: ["BC_PUSH_OUTBOX"], nullable: false, description: "BullMQ queue name for BC outbox push jobs", example: "BC_PUSH_OUTBOX" },
                                      triggerType: { type: "string", enum: ["MANUAL_RETRY"], nullable: false, description: "Retry trigger type", example: "MANUAL_RETRY" },
                                      deduplicationId: { type: "string", nullable: false, description: "BullMQ deduplication ID for this outbox retry job", example: "bc-push-outbox:321" }
                                  },
                                  example: {"outboxId":"321","runId":"654","queueName":"BC_PUSH_OUTBOX","triggerType":"MANUAL_RETRY","deduplicationId":"bc-push-outbox:321"}
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"message":"Data saved successfully","data":{"outboxId":"321","runId":"654","queueName":"BC_PUSH_OUTBOX","triggerType":"MANUAL_RETRY","deduplicationId":"bc-push-outbox:321"}}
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
    const result = await retryBcProductionEntryUseCase.execute({
      stockMovementId: req.params.stockMovementId,
    });

    res.status(202).json({
      message: langHelper.t("DataSavedSuccessfully"),
      data: result,
    });
  }

  /**
   * POST /stock-movements/stock-out
   * Stock out bundles by QR scanning (order-linked)
   */
  async handleStockOut(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Stock out bundles'
          #swagger.description = 'Deprecated: Order-linked stock-out by QR scanning. Partial success is supported. Use /stock-movements/stock-out-manual for new manual flow. Permanent codes are allocated internally without changing this payload; order-linked movements are not undo-enabled.'
          #swagger.deprecated = true
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["orderId", "bundleIds"],
                          properties: {
                              orderId: {
                                  type: "integer",
                                  description: "Order ID (must be order_confirmed)",
                                  example: 123,
                                  nullable: false
                              },
                              bundleIds: {
                                  type: "array",
                                  description: "List of QR bundle IDs (max 100)",
                                  items: {
                                      type: "string",
                                      format: "uuid",
                                      description: "QR bundle ID",
                                      nullable: false,
                                      example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890"
                                  },
                                  example: [
                                      "01947b99-aaa2-7890-a1b2-c3d4e5f67890",
                                      "01947b99-aaa3-7890-a1b2-c3d4e5f67890"
                                  ],
                                  nullable: false
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"orderId":123,"bundleIds":["01947b99-aaa2-7890-a1b2-c3d4e5f67890","01947b99-aaa3-7890-a1b2-c3d4e5f67890"]}
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Stock out result summary',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", nullable: false, description: "Localized response message" },
                              data: {
                                  type: "object",
                                  properties: {
                                      total: { type: "integer", description: "Total bundles processed", example: 2, nullable: false },
                                      successCount: { type: "integer", description: "Number of successful bundles", example: 1, nullable: false },
                                      failedCount: { type: "integer", description: "Number of failed bundles", example: 1, nullable: false },
                                      results: {
                                          type: "array",
                                          description: "Per-bundle result",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  bundleId: { type: "string", format: "uuid", description: "Bundle ID", example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890", nullable: false },
                                                  status: { type: "string", enum: ["SUCCESS", "FAILED"], description: "Result status", example: "FAILED", nullable: false },
                                                  reason: { type: "string", nullable: true, enum: ["ORDER_NOT_ALLOWED", "BUNDLE_NOT_FOUND", "INVALID_BUNDLE_STATUS", "ITEM_NOT_IN_ORDER", "QTY_EXCEEDED", "SYSTEM_ERROR"], description: "Failure reason (only if FAILED)", example: "QTY_EXCEEDED" }
                                              },
                                              nullable: false,
                                              description: "Processing outcome for one scanned bundle",
                                              example: {"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"QTY_EXCEEDED"}
                                          },
                                          nullable: false,
                                          example: [{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"QTY_EXCEEDED"}]
                                      }
                                  },
                                  nullable: false,
                                  description: "Stock movement operation result",
                                  example: {"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"QTY_EXCEEDED"}]}
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"message":"Data retrieved successfully","data":{"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"QTY_EXCEEDED"}]}}
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    // Preserve author tracing while this deprecated endpoint remains callable.
    const result = await stockOutUseCase.execute({
      data: req.body,
      CreatedByAccountId: res.locals.userActive.id,
    });

    res.json({
      message: langHelper.t("DataRetrievedSuccessfully"),
      data: result,
    });
  }

  /**
   * POST /stock-movements/stock-out-manual
   * Stock out bundles by QR scanning (manual)
   */
  async handleStockOutManual(req: Request, res: Response) {
    /*
          #swagger.tags = ['StockMovement']
          #swagger.summary = 'Stock out bundles (manual)'
          #swagger.description = 'Manual stock-out by QR scanning. Partial success is supported. Permanent movement codes are allocated internally; scan request and response shapes remain unchanged.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          description: "Manual stock-out request payload",
                          required: ["bundleIds"],
                          properties: {
                              bundleIds: {
                                  type: "array",
                                  description: "List of QR bundle IDs (max 100)",
                                  items: {
                                      type: "string",
                                      format: "uuid",
                                      description: "QR bundle ID",
                                      nullable: false,
                                      example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890"
                                  },
                                  example: [
                                      "01947b99-aaa2-7890-a1b2-c3d4e5f67890",
                                      "01947b99-aaa3-7890-a1b2-c3d4e5f67890"
                                  ],
                                  nullable: false
                              }
                          },
                          nullable: false,
                          example: {"bundleIds":["01947b99-aaa2-7890-a1b2-c3d4e5f67890","01947b99-aaa3-7890-a1b2-c3d4e5f67890"]}
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Stock out (manual) result summary',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Response message", example: "Data retrieved successfully", nullable: false },
                              data: {
                                  type: "object",
                                  description: "Stock-out summary",
                                  properties: {
                                      total: { type: "integer", description: "Total bundles processed", example: 2, nullable: false },
                                      successCount: { type: "integer", description: "Number of successful bundles", example: 1, nullable: false },
                                      failedCount: { type: "integer", description: "Number of failed bundles", example: 1, nullable: false },
                                      results: {
                                          type: "array",
                                          description: "Per-bundle result",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  bundleId: { type: "string", format: "uuid", description: "Bundle ID", example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890", nullable: false },
                                                  status: { type: "string", enum: ["SUCCESS", "FAILED"], description: "Result status", example: "FAILED", nullable: false },
                                                  reason: { type: "string", nullable: true, enum: ["BUNDLE_NOT_FOUND", "INVALID_BUNDLE_STATUS", "SYSTEM_ERROR"], description: "Failure reason (only if FAILED)", example: "INVALID_BUNDLE_STATUS" }
                                              },
                                              nullable: false,
                                              description: "Processing outcome for one scanned bundle",
                                              example: {"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"INVALID_BUNDLE_STATUS"}
                                          },
                                          nullable: false,
                                          example: [{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"INVALID_BUNDLE_STATUS"}]
                                      }
                                  },
                                  nullable: false,
                                  example: {"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"INVALID_BUNDLE_STATUS"}]}
                              }
                          },
                          nullable: false,
                          description: "Stock movement operation payload",
                          example: {"message":"Data retrieved successfully","data":{"total":2,"successCount":1,"failedCount":1,"results":[{"bundleId":"01947b99-aaa3-7890-a1b2-c3d4e5f67890","status":"SUCCESS"},{"bundleId":"01947b99-aaa2-7890-a1b2-c3d4e5f67890","status":"FAILED","reason":"INVALID_BUNDLE_STATUS"}]}}
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
    // Movement authors must come from the authenticated context, never request data.
    const result = await stockOutManualUseCase.execute({
      data: req.body,
      CreatedByAccountId: res.locals.userActive.id,
    });

    res.json({
      message: langHelper.t("DataRetrievedSuccessfully"),
      data: result,
    });
  }
}

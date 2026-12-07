import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
  createOrderReplacementClaimUseCase,
  listOrderReplacementClaimsUseCase,
  getOrderReplacementClaimUseCase,
  approveOrderReplacementClaimUseCase,
} from '../../usecases/orderReplacementClaim'

/**
 * OrderReplacementClaimController
 */
export class OrderReplacementClaimController {
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order Replacement Claim']
      #swagger.summary = 'Create replacement claim'
      #swagger.description = 'Create a physical replacement or credit claim for a confirmed order. Each item requires one reason code valid for its stored order-item category. Others is available only for accessories and needs no free text. Item display order follows payload input.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["OrderId", "type", "items"],
              properties: {
                OrderId: { type: "integer", description: "Target order ID (must be confirmed)", example: 31 },
                type: {
                  type: "string",
                  nullable: false,
                  enum: ["PHYSICAL_REPLACEMENT", "CREDIT"],
                  description: "Replacement claim type",
                  example: "PHYSICAL_REPLACEMENT"
                },
                items: {
                  type: "array",
                  description: "Claimed order items (at least 1 item)",
                  items: {
                    type: "object",
                    required: ["OrderItemId", "claimQty", "displayOrder", "reasonCode"],
                    properties: {
                      OrderItemId: { type: "string", format: "uuid", description: "Order item ID", example: "01942b3a-2222-7def-8abc-123456789abc" },
                      claimQty: { type: "integer", description: "Claim quantity (must be <= ordered quantity)", example: 2 },
                      displayOrder: { type: "integer", description: "Display sequence per claim (must be unique)", example: 1 },
                      reasonCode: {
                        type: "string",
                        nullable: false,
                        enum: ["CRACK_BROKEN_PANEL", "SURFACE_FLATNESS", "CHIPPED_EDGES", "POROUS_SURFACE", "STAINED_SURFACE", "TOO_COARSE", "NOT_STICKY", "SLOW_SETTING", "OTHERS"],
                        description: "Required reason code. PANEL: CRACK_BROKEN_PANEL, SURFACE_FLATNESS, CHIPPED_EDGES, POROUS_SURFACE, STAINED_SURFACE. ACCESSORY: TOO_COARSE, NOT_STICKY, SLOW_SETTING, OTHERS.",
                        example: "CRACK_BROKEN_PANEL"
                      },
                      photoUploadIds: {
                        type: "array",
                        nullable: false,
                        description: "Optional photo upload IDs for this claim item (max 5, unique)",
                        items: {
                          type: "string",
                          format: "uuid",
                          description: "Upload ID from upload flow",
                          example: "01942b3a-eeee-7def-8abc-123456789abc"
                        },
                        example: [
                          "01942b3a-eeee-7def-8abc-123456789abc",
                          "01942b3a-ffff-7def-8abc-123456789abc"
                        ]
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Create Claim": {
                summary: "Create physical replacement claim for panel and accessory items",
                value: {
                  OrderId: 31,
                  type: "PHYSICAL_REPLACEMENT",
                  items: [
                    {
                      OrderItemId: "01942b3a-2222-7def-8abc-123456789abc",
                      claimQty: 2,
                      displayOrder: 1,
                      reasonCode: "CRACK_BROKEN_PANEL",
                      photoUploadIds: [
                        "01942b3a-eeee-7def-8abc-123456789abc",
                        "01942b3a-ffff-7def-8abc-123456789abc"
                      ]
                    },
                    {
                      OrderItemId: "01942b3a-3333-7def-8abc-987654321abc",
                      claimQty: 1,
                      displayOrder: 2,
                      reasonCode: "OTHERS"
                    }
                  ]
                }
              },
              "Credit Claim": {
                summary: "Create credit claim for an accessory item",
                value: {
                  OrderId: 31,
                  type: "CREDIT",
                  items: [{
                    OrderItemId: "01942b3a-3333-7def-8abc-987654321abc",
                    claimQty: 1,
                    displayOrder: 1,
                    reasonCode: "TOO_COARSE"
                  }]
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Replacement claim created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data created successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                    OrderId: { type: "integer", description: "Related order ID", example: 31 },
                    type: {
                      type: "string",
                      nullable: false,
                      enum: ["PHYSICAL_REPLACEMENT", "CREDIT"],
                      description: "Replacement claim type",
                      example: "PHYSICAL_REPLACEMENT"
                    },
                    status: { type: "string", nullable: false, enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"], description: "Claim status", example: "SUBMITTED" },
                    code: { type: "string", nullable: true, description: "Generated claim code (filled on approve)", example: null },
                    totalItems: { type: "integer", description: "Total claimed line items", example: 2 }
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive
    const result = await createOrderReplacementClaimUseCase.execute({
      data: req.body,
      CreatedByAccountId: userActive.id,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      actorRole: userActive.roleName,
    })

    res.status(201).json({
      message: langHelper.t('DataCreatedSuccessfully'),
      data: result,
    })
  }

  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order Replacement Claim']
      #swagger.summary = 'List replacement claims'
      #swagger.description = 'List replacement claims with optional search by orderCode, PO number filter, status filter, and pagination.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Search by order code', example: 'CODEZERO/2026/05/000031' }
      #swagger.parameters['poNumber'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Filter by customer PO number using partial match',
        example: 'PO-2026-001'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'],
        description: 'Replacement claim status filter',
        example: 'SUBMITTED'
      }
      #swagger.parameters['type'] = {
        in: 'query',
        type: 'string',
        enum: ['PHYSICAL_REPLACEMENT', 'CREDIT'],
        description: 'Replacement claim type filter',
        example: 'PHYSICAL_REPLACEMENT'
      }
      #swagger.parameters['projectName'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Filter by project name using partial match',
        example: 'Project Alpha'
      }
      #swagger.parameters['companyName'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Filter by customer company name using partial match',
        example: 'PT Alpha Build'
      }
      #swagger.parameters['sortBy'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['createdAt', 'projectName', 'companyName'],
        description: 'Sort field',
        example: 'companyName'
      }
      #swagger.parameters['sortOrder'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['ASC', 'DESC'],
        description: 'Sort direction',
        example: 'DESC'
      }

      #swagger.responses[200] = {
        description: 'Replacement claims retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total records", example: 1 },
                    records: {
                      type: "array",
                      description: "Replacement claim records",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                          OrderId: { type: "integer", description: "Related order ID", example: 31 },
                          code: { type: "string", nullable: true, description: "Generated claim code", example: "RPLC-CODEZERO/2026/05/000031-1" },
                          type: {
                            type: "string",
                            nullable: false,
                            enum: ["PHYSICAL_REPLACEMENT", "CREDIT"],
                            description: "Replacement claim type",
                            example: "PHYSICAL_REPLACEMENT"
                          },
                          status: { type: "string", nullable: false, enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"], description: "Claim status", example: "UNDER_REVIEW" },
                          createdAt: { type: "string", format: "date-time", nullable: false, description: "Claim creation timestamp", example: "2026-02-26T02:00:00Z" },
                          permissions: {
                            type: "object",
                            nullable: false,
                            description: "Replacement-claim action permissions for the current user",
                            properties: {
                              canMarkUnderReview: { type: "boolean", nullable: false, description: "Whether current user can mark this claim as under review", example: true },
                              canApprove: { type: "boolean", nullable: false, description: "Whether current user can approve this claim", example: true },
                              canReject: { type: "boolean", nullable: false, description: "Whether current user can reject this claim", example: true }
                            }
                          },
                          Order: {
                            type: "object",
                            description: "Order summary",
                            properties: {
                              id: { type: "integer", description: "Order ID", example: 31 },
                              orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000031" },
                              fulfillmentMethod: { type: "string", enum: ["DELIVERY", "SELF_COLLECTION"], description: "Fulfillment method", example: "DELIVERY" },
                              customerPoNumber: { type: "string", nullable: true, description: "Customer PO number", example: "PO-2026-001" },
                              ProjectId: { type: "string", format: "uuid", description: "Project ID", example: "01942b3a-aaaa-7def-8abc-123456789abc" },
                              TruckId: { type: "string", format: "uuid", nullable: true, description: "Truck ID", example: "01942b3a-bbbb-7def-8abc-123456789abc" },
                              truckCount: { type: "integer", nullable: true, description: "Truck count", example: 2 },
                              CreatedByAccountId: { type: "string", format: "uuid", description: "Order creator account ID", example: "01942b3a-cccc-7def-8abc-123456789abc" },
                              status: {
                                type: "string",
                                enum: ["order_created", "order_rejected_by_customer", "order_sent", "order_rejected_by_admin", "order_confirmed", "order_cancelled", "on_delivery", "delivered"],
                                description: "Order status",
                                example: "order_confirmed"
                              },
                              isFulfilled: { type: "boolean", nullable: false, description: "Compatibility fulfillment flag. Fulfillment is handled outside the order backend, so this value is kept true for existing readers.", example: true },
                              createdAt: { type: "string", format: "date-time", description: "Order creation timestamp", example: "2026-02-25T01:30:00Z" },
                              deliveryStartDate: { type: "string", format: "date", description: "Delivery start date", example: "2026-02-28" },
                              deliveryEndDate: { type: "string", format: "date", description: "Delivery end date", example: "2026-03-02" },
                              truckSize: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], nullable: true, description: "Truck size snapshot", example: "MEDIUM" },
                              truckMaxLoadTon: { type: "number", nullable: true, description: "Truck max load snapshot in ton", example: 8.5 },
                              Project: {
                                type: "object",
                                nullable: true,
                                description: "Project summary",
                                properties: {
                                  id: { type: "string", format: "uuid", description: "Project ID", example: "019c9df0-3f2f-771d-a94f-5a39cb54de09" },
                                  code: { type: "string", nullable: false, description: "Project code", example: "CODEZERO" },
                                  name: { type: "string", nullable: false, description: "Project name", example: "Project A" },
                                  Customer: {
                                    type: "object",
                                    description: "Customer details",
                                    properties: {
                                      id: { type: "string", format: "uuid", description: "Customer ID", example: "01942b3a-6666-7def-8abc-customeridxx" },
                                      name: { type: "string", description: "Customer PIC name", example: "John Doe" },
                                      company: { type: "string", description: "Customer company name", example: "PT ABC Corp" }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    },
                    page: { type: "integer", description: "Current page", example: 1 },
                    pageSize: { type: "integer", description: "Items per page", example: 10 },
                    pageNum: { type: "integer", description: "Total pages", example: 1 }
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
    const result = await listOrderReplacementClaimsUseCase.execute({
      query: req.query,
      roleId: userActive.RoleId,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  async handleReadOne(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order Replacement Claim']
      #swagger.summary = 'Get replacement claim detail'
      #swagger.description = 'Get single replacement claim detail by replacementClaimId, including claim item reason codes, order-item snapshot, and flattened photo uploads.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['replacementClaimId'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Replacement claim ID',
        example: '01942b3a-4444-7def-8abc-111122223333'
      }

      #swagger.responses[200] = {
        description: 'Replacement claim detail retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                    OrderId: { type: "integer", description: "Related order ID", example: 31 },
                    code: { type: "string", nullable: true, description: "Generated replacement claim code (available after approve)", example: "RPLC-CODEZERO/2026/05/000031-1" },
                    type: {
                      type: "string",
                      nullable: false,
                      enum: ["PHYSICAL_REPLACEMENT", "CREDIT"],
                      description: "Replacement claim type",
                      example: "PHYSICAL_REPLACEMENT"
                    },
                    status: {
                      type: "string",
                      nullable: false,
                      enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"],
                      description: "Replacement claim status",
                      example: "UNDER_REVIEW"
                    },
                    CreatedByAccountId: { type: "string", format: "uuid", nullable: false, description: "Claim creator account ID", example: "01942b3a-aaaa-7def-8abc-111122223333" },
                    ReviewedByAccountId: { type: "string", format: "uuid", nullable: true, description: "Reviewer account ID", example: "01942b3a-bbbb-7def-8abc-111122223333" },
                    reviewedAt: { type: "string", format: "date-time", nullable: true, description: "Review timestamp", example: "2026-02-27T03:15:00Z" },
                    rejectReason: { type: "string", nullable: true, description: "Reject reason if status is REJECTED", example: null },
                    approvalSequence: { type: "integer", nullable: true, description: "Per-order approval sequence, set on approve", example: 1 },
                    createdAt: { type: "string", format: "date-time", nullable: false, description: "Claim creation timestamp", example: "2026-02-26T02:00:00Z" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Claim update timestamp", example: "2026-02-27T03:15:00Z" },
                    permissions: {
                      type: "object",
                      nullable: false,
                      description: "Replacement-claim action permissions for the current user",
                      properties: {
                        canMarkUnderReview: { type: "boolean", nullable: false, description: "Whether current user can mark this claim as under review", example: false },
                        canApprove: { type: "boolean", nullable: false, description: "Whether current user can approve this claim", example: true },
                        canReject: { type: "boolean", nullable: false, description: "Whether current user can reject this claim", example: true }
                      }
                    },
                    Order: {
                      type: "object",
                      nullable: true,
                      description: "Order summary for this claim",
                      properties: {
                        id: { type: "integer", nullable: false, description: "Order ID", example: 31 },
                        orderCode: { type: "string", nullable: false, description: "Order code", example: "CODEZERO/2026/05/000031" },
                        ProjectId: { type: "string", format: "uuid", nullable: false, description: "Order project ID", example: "01942b3a-aaaa-7def-8abc-123456789abc" }
                      }
                    },
                    items: {
                      type: "array",
                      description: "Replacement claim items ordered by displayOrder",
                      items: {
                        type: "object",
                        required: ["reasonCode"],
                        properties: {
                          id: { type: "string", format: "uuid", nullable: false, description: "Claim item ID", example: "01942b3a-5555-7def-8abc-111122223333" },
                          OrderReplacementClaimId: { type: "string", format: "uuid", nullable: false, description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                          OrderItemId: { type: "string", format: "uuid", nullable: false, description: "Order item ID", example: "01942b3a-2222-7def-8abc-123456789abc" },
                          claimQty: { type: "integer", nullable: false, description: "Claimed quantity", example: 2 },
                          approvedQty: { type: "integer", nullable: false, description: "Approved quantity", example: 2 },
                          displayOrder: { type: "integer", nullable: false, description: "Display order within claim", example: 1 },
                          reasonCode: {
                            type: "string",
                            nullable: false,
                            enum: ["CRACK_BROKEN_PANEL", "SURFACE_FLATNESS", "CHIPPED_EDGES", "POROUS_SURFACE", "STAINED_SURFACE", "TOO_COARSE", "NOT_STICKY", "SLOW_SETTING", "OTHERS"],
                            description: "Selected reason code for the claim item.",
                            example: "CRACK_BROKEN_PANEL"
                          },
                          createdAt: { type: "string", format: "date-time", nullable: false, description: "Claim item creation timestamp", example: "2026-02-26T02:00:00Z" },
                          Photos: {
                            type: "array",
                            description: "Flattened upload objects linked to this claim item",
                            items: {
                              type: "object",
                              properties: {
                                id: { type: "string", format: "uuid", nullable: false, description: "Upload ID", example: "01942b3a-eeee-7def-8abc-123456789abc" },
                                objectKey: { type: "string", nullable: false, description: "Storage object key", example: "permanent/orders/31/replacement-claims/photos/01942b3a-eeee-7def-8abc-123456789abc.jpg" },
                                isPublic: { type: "boolean", nullable: false, description: "Whether upload is publicly accessible", example: false },
                                originalName: { type: "string", nullable: true, description: "Original uploaded file name", example: "crack-front-view.jpg" },
                                url: { type: "string", nullable: true, description: "Resolved read URL (public/signed)", example: "https://storage.example.com/.../crack-front-view.jpg" }
                              }
                            }
                          },
                          OrderItem: {
                            type: "object",
                            nullable: true,
                            description: "Order item snapshot linked to this claim item",
                            properties: {
                              id: { type: "string", format: "uuid", nullable: false, description: "Order item ID", example: "01942b3a-2222-7def-8abc-123456789abc" },
                            itemCode: { type: "string", nullable: true, description: "Generated item code used for traceability and item binding", example: "PS10064076003000" },
                            ItemId: { type: "string", format: "uuid", nullable: true, description: "Inventory item ID. Required for confirmed panel items; null is allowed for accessories.", example: "01942b3a-cccc-7def-8abc-123456789abc" },
                              snapProductCode: { type: "string", nullable: false, description: "Snapshot product code", example: "PX1006407600XXXXW30" },
                              snapProductName: { type: "string", nullable: false, description: "Snapshot product name", example: "Panel X3 3000mm" },
                              snapDisplaySpecification: { type: "string", nullable: true, description: "Snapshot display specification", example: "100x640x3000" },
                              category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Snapshot product category", example: "PANEL" },
                              lengthMm: { type: "integer", nullable: true, description: "Ordered panel length in mm", example: 3000 },
                              quantity: { type: "integer", nullable: false, description: "Original ordered quantity", example: 5 }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Approved Claim Detail": {
                summary: "Get approved replacement claim detail",
                value: {
                  message: "Data retrieved successfully",
                  data: {
                    id: "01942b3a-4444-7def-8abc-111122223333",
                    OrderId: 31,
                    code: "RPLC-CODEZERO/2026/05/000031-1",
                    type: "PHYSICAL_REPLACEMENT",
                    status: "APPROVED",
                    CreatedByAccountId: "01942b3a-aaaa-7def-8abc-111122223333",
                    ReviewedByAccountId: "01942b3a-bbbb-7def-8abc-111122223333",
                    reviewedAt: "2026-02-27T03:15:00Z",
                    rejectReason: null,
                    approvalSequence: 1,
                    createdAt: "2026-02-26T02:00:00Z",
                    updatedAt: "2026-02-27T03:15:00Z",
                    permissions: {
                      canMarkUnderReview: false,
                      canApprove: false,
                      canReject: false
                    },
                    Order: {
                      id: 31,
                      orderCode: "CODEZERO/2026/05/000031",
                      ProjectId: "01942b3a-aaaa-7def-8abc-123456789abc"
                    },
                    items: [
                      {
                        id: "01942b3a-5555-7def-8abc-111122223333",
                        OrderReplacementClaimId: "01942b3a-4444-7def-8abc-111122223333",
                        OrderItemId: "01942b3a-2222-7def-8abc-123456789abc",
                        claimQty: 2,
                        approvedQty: 2,
                        displayOrder: 1,
                        reasonCode: "CRACK_BROKEN_PANEL",
                        createdAt: "2026-02-26T02:00:00Z",
                        Photos: [
                          {
                            id: "01942b3a-eeee-7def-8abc-123456789abc",
                            objectKey: "permanent/orders/31/replacement-claims/photos/01942b3a-eeee-7def-8abc-123456789abc.jpg",
                            isPublic: false,
                            originalName: "crack-front-view.jpg",
                            url: "https://storage.example.com/.../crack-front-view.jpg"
                          }
                        ],
                        OrderItem: {
                          id: "01942b3a-2222-7def-8abc-123456789abc",
                          itemCode: "PS10064076003000",
                          ItemId: "01942b3a-cccc-7def-8abc-123456789abc",
                          snapProductCode: "PX1006407600XXXXW30",
                          snapProductName: "Panel X3 3000mm",
                          snapDisplaySpecification: "100x640x3000",
                          category: "PANEL",
                          lengthMm: 3000,
                          quantity: 5
                        }
                      }
                    ]
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive
    const result = await getOrderReplacementClaimUseCase.execute({
      replacementClaimId: req.params.replacementClaimId,
      roleId: userActive.RoleId,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  async handleApproval(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order Replacement Claim']
      #swagger.summary = 'Mark under review, approve, or reject replacement claim'
      #swagger.description = 'Review a replacement claim. Under review is optional: admin may approve/reject directly from SUBMITTED, or approve/reject after UNDER_REVIEW. Code is generated only when action is approve.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['replacementClaimId'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Replacement claim ID',
        example: '01942b3a-4444-7def-8abc-111122223333'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["action"],
              properties: {
                action: { type: "string", nullable: false, enum: ["under_review", "approve", "reject"], description: "Review action. under_review requires no items or note.", example: "under_review" },
                note: { type: "string", nullable: true, description: "Required when action is reject", example: "Claim photos are unclear" },
                items: {
                  type: "array",
                  nullable: true,
                  description: "Required when action is approve. Must include all claim items with approved quantity per item, and at least one item must have approvedQty > 0.",
                  items: {
                    type: "object",
                    required: ["id", "approvedQty"],
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Replacement claim item ID", example: "01942b3a-5555-7def-8abc-111122223333" },
                      approvedQty: { type: "integer", nullable: false, description: "Approved quantity (0..claimQty). At least one item in request must be > 0.", example: 2 }
                    }
                  }
                }
              }
            },
            examples: {
              "Under Review": {
                summary: "Mark claim as under review",
                value: {
                  action: "under_review"
                }
              },
              "Approve": {
                summary: "Approve claim",
                value: {
                  action: "approve",
                  items: [
                    {
                      id: "01942b3a-5555-7def-8abc-111122223333",
                      approvedQty: 2
                    }
                  ]
                }
              },
              "Reject": {
                summary: "Reject claim",
                value: {
                  action: "reject",
                  note: "Claim photos are unclear"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Replacement claim reviewed successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", nullable: false, description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                    status: { type: "string", nullable: false, enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"], description: "Updated claim status", example: "UNDER_REVIEW" },
                    code: { type: "string", nullable: true, description: "Generated code when approved", example: "RPLC-CODEZERO/2026/05/000031-1" }
                  }
                }
              }
            },
            examples: {
              "Under Review": {
                summary: "Claim marked under review",
                value: {
                  message: "Data updated successfully",
                  data: {
                    id: "01942b3a-4444-7def-8abc-111122223333",
                    status: "UNDER_REVIEW",
                    code: null
                  }
                }
              },
              "Approved": {
                summary: "Claim approved",
                value: {
                  message: "Data updated successfully",
                  data: {
                    id: "01942b3a-4444-7def-8abc-111122223333",
                    status: "APPROVED",
                    code: "RPLC-CODEZERO/2026/05/000031-1"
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive
    const result = await approveOrderReplacementClaimUseCase.execute({
      replacementClaimId: req.params.replacementClaimId,
      ReviewedByAccountId: userActive.id,
      data: req.body,
      actorRole: userActive.roleName,
    })

    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }
}

export const orderReplacementClaimController = new OrderReplacementClaimController()

import { Request, Response, NextFunction } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import { validate } from '../../helpers/ZodHelper'
import { PERMISSION_CODE } from '../../constants/permissions'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { listAvailableProductsUseCase, createOrderUseCase, listOrdersUseCase, getOrderUseCase, getOrderConfigUseCase, updateOrderUseCase, allowCustomerEditUseCase, cancelOrderUseCase, updateOrderShippingAddressUseCase, printOrderPdfUseCase, customerApprovalUseCase, adminApprovalUseCase, markOnDeliveryUseCase, markDeliveredUseCase, retryBcSoStagingUseCase, getBcSoStagingStatusUseCase } from '../../usecases/order'
import { listOrderStatusLogsUseCase } from '../../usecases/orderStatusLog'
import { listOrderReplacementClaimsByOrderUseCase } from '../../usecases/orderReplacementClaim'
import { OrderPrintPdfQuerySchema } from '../../schemas/OrderSchema'
import { buildOrderPrintPdfFilename } from '../../usecases/order/helpers/OrderPrintFilenameHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { accessDenied, badRequest } from '../../helpers/ErrorHelper'
import config from '../../config/AllConfig'

/**
 * OrderController - Order management endpoints
 */
export default class OrderController extends ApiController {
  /**
   * GET /orders/config
   */
  async handleGetConfig(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Get order configuration'
      #swagger.description = 'Returns business time configuration for ordering (timezone, delivery/self-collection lead times, earliest selectable dates, and blackout dates).'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'Order config retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    timezone: { type: "string", description: "Business timezone", example: "Asia/Singapore" },
                    currentDateBusiness: { type: "string", description: "Current business datetime (SG)", example: "Fri Feb 06 2026 10:30:00 GMT+0800 (Singapore Standard Time)" },
                    leadTimeDays: { type: "integer", description: "Backward-compatible alias for delivery lead time (days)", example: 7 },
                    deliveryLeadTimeDays: { type: "integer", description: "Minimum lead time (days) for DELIVERY orders", example: 7 },
                    collectionLeadTimeDays: { type: "integer", description: "Minimum lead time (days) for SELF_COLLECTION orders", example: 0 },
                    earliestDeliveryDate: { type: "string", format: "date", description: "Earliest selectable date for DELIVERY (SG date-only)", example: "2026-02-13" },
                    earliestCollectionDate: { type: "string", format: "date", description: "Earliest selectable date for SELF_COLLECTION (SG date-only)", example: "2026-02-06" },
                    BlackoutDates: {
                      type: "array",
                      description: "Active blackout ranges (endDate >= todaySg). Used for date validation when blackout validation is enabled.",
                      items: {
                        type: "object",
                        properties: {
                          startDate: { type: "string", format: "date", description: "Blackout start date (inclusive)", example: "2026-02-04" },
                          endDate: { type: "string", format: "date", description: "Blackout end date (inclusive)", example: "2026-02-06" },
                          type: { type: "string", enum: ["HOLIDAY", "OPERATIONAL"], description: "Blackout type", example: "HOLIDAY" },
                          reason: { type: "string", nullable: true, description: "Reason note", example: "Public holiday" }
                        }
                      }
                    }
                  }
                }
              },
              example: {
                message: "Data retrieved successfully",
                data: {
                  timezone: "Asia/Singapore",
                  currentDateBusiness: "Fri Feb 06 2026 10:30:00 GMT+0800 (Singapore Standard Time)",
                  leadTimeDays: 7,
                  deliveryLeadTimeDays: 7,
                  collectionLeadTimeDays: 0,
                  earliestDeliveryDate: "2026-02-13",
                  earliestCollectionDate: "2026-02-06",
                  BlackoutDates: [
                    {
                      startDate: "2026-02-10",
                      endDate: "2026-02-11",
                      type: "HOLIDAY",
                      reason: "Public holiday"
                    }
                  ]
                }
              }
            }
          }
        }
      }
    */
    const data = await getOrderConfigUseCase.execute()
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }
  /**
   * POST /orders
   */
  async handleCreate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Create a new order'
      #swagger.description = 'Creates orders atomically. DELIVERY defaults to COMBINE (Individual loads): one order with truckCount trucks and quantities as submitted. REPEAT also creates one order with truckCount trucks: the client submits final quantities after multiplying each per-load quantity by truckCount once; the server never multiplies them again. SPLIT creates truckCount independent orders with one truck each, copying the full submitted quantities, not dividing them. Truck count is 1..20; items contain at most 50 panel/accessory rows combined. Maximum weight is (maxLoadTon + aboveToleranceTon) * effectiveTruckCount * 1,000 kg; effectiveTruckCount is 1 for SPLIT, otherwise truckCount. Delivery mode is persisted on each resulting order. Optional deliveryPeriod is DAY (same date), WEEK (start + 6 days), or MONTH (start + 1 calendar month, clamped to month end, no day subtraction). Both date endpoints are inclusive and use Asia/Singapore business dates. Omitted/null period preserves legacy arbitrary valid ranges without an inferred period or new maximum range. Period/date mismatch returns 422 on deliveryEndDate. Existing lead time and rejection of any active blackout overlap remain unchanged. SELF_COLLECTION creates one order, rejects REPEAT/SPLIT, ignores any valid deliveryPeriod selection, and stores both metadata fields null; collection dates and eligibility retain existing rules. Customer users use their active project and start at order_created; internal create-any users provide ProjectId and start at order_sent with customer approval passed. customerPoBase remains trimmed and case-preserved, max 25; blank/null means no PO. Server-owned final PO/suffix inputs are ignored. Success returns only order IDs/codes. Creation does not reserve stock or change the existing BC flow. Panel length follows Product Master minLengthMm, maxLengthMm, and lengthStepMm using (lengthMm - minLengthMm) % lengthStepMm = 0. Project-linked BSO header is required, but BSO lines are resolved only at admin confirm; a valid length can be saved before its BSO mapping exists. No live BC availability check is performed during creation.'
      #swagger.security = [{ bearerAuth: [] }]
      
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Order input payload.",
              example: {"fulfillmentMethod":"DELIVERY","orderCreationMode":"COMBINE","TruckId":"05f18bb2-aa8c-414e-89b3-333a679123d0","truckCount":3,"lorryCrane":false,"deliveryStartDate":"2026-02-01","deliveryEndDate":"2026-02-05","shippingName":"JABIR SECURITY 8621 8560 / RAY 8491 0154","shippingCompany":"PT ABC","shippingPhone":"+62812345678","shippingAddress":"Jl. Contoh No. 123","postalCode":"12345","shippingOtherDetails":"Gate opens at 08:00","customerPoBase":"PO-2026-001","items":[{"ProductMasterId":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","lengthMm":3000,"quantity":10,"displayOrder":1},{"ProductMasterId":"e93a0dce-b485-4bc4-831e-cd909567562b","quantity":25,"displayOrder":2}]},
              required: ["deliveryStartDate", "deliveryEndDate", "items"],
              properties: {
                ProjectId: { type: "string", format: "uuid", nullable: false, description: "Project ID. Required for internal users with create-any permission. Customer users are scoped to their active project; if provided, it must match the active project. Internal-created orders skip customer approval and continue from order_sent.", example: "77b90238-15dc-4984-8a9a-4ed2b204bbc6" },
                fulfillmentMethod: { type: "string", nullable: false, enum: ["DELIVERY", "SELF_COLLECTION"], default: "DELIVERY", description: "Fulfillment method. DELIVERY requires truck fields. SELF_COLLECTION ignores truck fields and only allows products that are allowed for the resolved project and have self collection enabled.", example: "DELIVERY" },
                orderCreationMode: { type: "string", nullable: false, enum: ["COMBINE", "REPEAT", "SPLIT"], default: "COMBINE", description: "Optional create-only selection, persisted as delivery metadata. COMBINE/REPEAT create one order with truckCount loads; REPEAT quantities are already multiplied by the client and are never multiplied again by the server. SPLIT creates truckCount one-load orders, each with full submitted quantities and SPLIT metadata. SELF_COLLECTION accepts omission/COMBINE for compatibility, rejects REPEAT/SPLIT, and stores null.", example: "REPEAT" },
                deliveryPeriod: { type: "string", nullable: true, enum: ["DAY", "WEEK", "MONTH"], description: "Optional delivery period. Omitted/null is stored as null for legacy-compatible arbitrary valid ranges. For DELIVERY, end must equal start for DAY, start + 6 days for WEEK, or start + 1 calendar month clamped to month end for MONTH (31 Jan 2027 -> 28 Feb 2027). No day is subtracted. Both endpoints are inclusive. Mismatch returns 422 on deliveryEndDate. A valid period is ignored and stored as null for SELF_COLLECTION.", example: "WEEK" },
                TruckId: { type: "string", format: "uuid", nullable: true, description: "Truck ID (required when fulfillmentMethod=DELIVERY; nullable for SELF_COLLECTION). Tolerance values are read from the latest truck master data using this ID.", example: "05f18bb2-aa8c-414e-89b3-333a679123d0" },
                truckCount: { type: "integer", nullable: true, minimum: 1, maximum: 20, description: "Required for DELIVERY. COMBINE/REPEAT allocate this many loads to one order; SPLIT creates this many one-load orders. This is the total number of loads in the requested window, not a daily multiplier or recurring schedule. Stored as null for SELF_COLLECTION.", example: 3 },
                lorryCrane: { type: "boolean", nullable: true, default: false, description: "Whether lorry crane is required (DELIVERY only; nullable for SELF_COLLECTION)", example: false },
                deliveryStartDate: { type: "string", format: "date", nullable: false, description: "Inclusive delivery or collection start date, YYYY-MM-DD in Asia/Singapore business context, not a UTC timestamp. Existing fulfillment-specific lead time and blackout rules apply.", example: "2026-02-01" },
                deliveryEndDate: { type: "string", format: "date", nullable: false, description: "Inclusive delivery or collection end date, YYYY-MM-DD, on or after start. Must match non-null deliveryPeriod for DELIVERY. Existing blackout validation rejects any overlap across the whole range; blackout days are not skipped. No new period-derived restriction applies to SELF_COLLECTION or omitted/null deliveryPeriod.", example: "2026-02-05" },
                shippingName: { type: "string", nullable: true, description: "Ship-to contact snapshot. Required for DELIVERY; nullable for SELF_COLLECTION. New orders should use Project.shipToContact.", example: "JABIR SECURITY 8621 8560 / RAY 8491 0154" },
                shippingCompany: { type: "string", nullable: true, description: "Receiver company name (required for DELIVERY; nullable for SELF_COLLECTION)", example: "PT ABC" },
                shippingPhone: { type: "string", nullable: true, deprecated: true, description: "Optional deprecated receiver phone snapshot. Kept for backward compatibility; new display/PDF uses shippingName as contact.", example: "+62812345678" },
                shippingAddress: { type: "string", nullable: true, description: "Full delivery address (required for DELIVERY; nullable for SELF_COLLECTION)", example: "Jl. Contoh No. 123" },
                postalCode: { type: "string", nullable: true, description: "Postal code (required for DELIVERY; nullable for SELF_COLLECTION)", example: "12345" },
                shippingOtherDetails: { type: "string", nullable: true, description: "Additional shipping notes (DELIVERY only; nullable for SELF_COLLECTION)", example: "Gate opens at 08:00" },
                customerPoBase: { type: "string", nullable: true, maxLength: 25, description: "Optional editable PO base, trimmed without changing case. Blank/null means no PO; the server still stores a suffix. Do not submit customerPoNumber or customerPoSuffix.", example: "PO-2026-001" },
                  items: {
                    type: "array",
                    nullable: false,
                    minItems: 1,
                    maxItems: 50,
                    description: "Panel/accessory rows combined. REPEAT submits totals for all loads, already multiplied once by the client; SPLIT copies the full submitted quantities to each order. For SELF_COLLECTION, every item must be an allowed project product with self collection enabled.",
                    example: [{ ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 10, displayOrder: 1 }],
                    items: {
                      type: "object",
                      nullable: false,
                      description: "Order item input",
                      example: { ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 10, displayOrder: 1 },
                      required: ["ProductMasterId", "quantity", "displayOrder"],
                      properties: {
                        ProductMasterId: { type: "string", format: "uuid", nullable: false, description: "Product Master ID. For SELF_COLLECTION, the product must be allowed for the resolved project and have self collection enabled.", example: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb" },
                        lengthMm: { type: "integer", nullable: false, minimum: 1, maximum: 9999, description: "Required for PANEL; omit for ACCESSORY. Numeric length in mm within Product Master minLengthMm/maxLengthMm, satisfying (lengthMm - minLengthMm) % lengthStepMm = 0. Read these fields from available-products; BC-imported products default to a 50 mm step. Length need not occur in availableLengths; BSO line mapping is checked only at admin confirm.", example: 3000 },
                        quantity: { type: "integer", nullable: false, minimum: 1, description: "Final ordered quantity for one resulting order. REPEAT example: 100 per load x 3 loads must be submitted as 300; the server does not multiply. SPLIT submits the quantity for each independent order.", example: 300 },
                        displayOrder: { type: "integer", nullable: false, minimum: 1, description: "Display order position in order items (must be unique and continuous starting from 1)", example: 1 }
                      }
                    }
                  }
              }
            },
            examples: {
              "Delivery Order": {
                summary: "Legacy-compatible DELIVERY with no period selection",
                description: "Customer example omitting deliveryPeriod; arbitrary valid date ranges remain supported. ProjectId is omitted because backend uses the active project context.",
                value: {
                  fulfillmentMethod: "DELIVERY",
                  orderCreationMode: "COMBINE",
                  TruckId: "05f18bb2-aa8c-414e-89b3-333a679123d0",
                  truckCount: 3,
                  lorryCrane: false,
                  deliveryStartDate: "2026-02-01",
                  deliveryEndDate: "2026-02-05",
                  shippingName: "JABIR SECURITY 8621 8560 / RAY 8491 0154",
                  shippingCompany: "PT ABC",
                  shippingPhone: "+62812345678",
                  shippingAddress: "Jl. Contoh No. 123",
                  postalCode: "12345",
                  shippingOtherDetails: "Gate opens at 08:00",
                  customerPoBase: "PO-2026-001",
                  items: [
                    {
                      ProductMasterId: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      lengthMm: 3000,
                      quantity: 10,
                      displayOrder: 1
                    },
                    {
                      ProductMasterId: "e93a0dce-b485-4bc4-831e-cd909567562b",
                      quantity: 25,
                      displayOrder: 2
                    }
                  ]
                }
              },
              "Repeat Week": {
                summary: "Three identical loads in one order within a week",
                description: "100 panels and 10 accessory pieces per load become final quantities 300 and 30. The server does not multiply again. Existing eligibility, lead-time, blackout and capacity validation still apply.",
                value: {
                  fulfillmentMethod: "DELIVERY",
                  orderCreationMode: "REPEAT",
                  deliveryPeriod: "WEEK",
                  TruckId: "01942b3a-1111-7def-8abc-111111111111",
                  truckCount: 3,
                  deliveryStartDate: "2026-11-02",
                  deliveryEndDate: "2026-11-08",
                  shippingName: "Site Contact",
                  shippingCompany: "Example Construction",
                  shippingAddress: "Example Project Site",
                  postalCode: "123456",
                  items: [
                    { ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 300, displayOrder: 1 },
                    { ProductMasterId: "01942b3a-3333-7def-8abc-333333333333", quantity: 30, displayOrder: 2 }
                  ]
                }
              },
              "Individual Day": {
                summary: "One order, three loads, one delivery date",
                description: "Quantities are total order quantities as entered. DAY requires the same start and end date.",
                value: {
                  fulfillmentMethod: "DELIVERY", orderCreationMode: "COMBINE", deliveryPeriod: "DAY",
                  TruckId: "01942b3a-1111-7def-8abc-111111111111", truckCount: 3,
                  deliveryStartDate: "2026-11-02", deliveryEndDate: "2026-11-02",
                  shippingName: "Site Contact", shippingCompany: "Example Construction",
                  shippingAddress: "Example Project Site", postalCode: "123456",
                  items: [{ ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 300, displayOrder: 1 }]
                }
              },
              "Month End": {
                summary: "Calendar month from 31 January, clamped to February end",
                description: "MONTH adds one calendar month without subtracting a day. The target date is clamped when the next month has fewer days; all existing lead-time and blackout checks still apply.",
                value: {
                  fulfillmentMethod: "DELIVERY", orderCreationMode: "COMBINE", deliveryPeriod: "MONTH",
                  TruckId: "01942b3a-1111-7def-8abc-111111111111", truckCount: 1,
                  deliveryStartDate: "2027-01-31", deliveryEndDate: "2027-02-28",
                  shippingName: "Site Contact", shippingCompany: "Example Construction",
                  shippingAddress: "Example Project Site", postalCode: "123456",
                  items: [{ ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 100, displayOrder: 1 }]
                }
              },
              "Self Collection Order": {
                summary: "Create SELF_COLLECTION order",
                description: "Customer user example. ProjectId is omitted because backend uses the active project context. Items must be allowed for the active project and have self collection enabled.",
                value: {
                  fulfillmentMethod: "SELF_COLLECTION",
                  deliveryPeriod: null,
                  TruckId: null,
                  truckCount: null,
                  lorryCrane: null,
                  deliveryStartDate: "2026-02-01",
                  deliveryEndDate: "2026-02-05",
                  shippingName: null,
                  shippingCompany: null,
                  shippingPhone: null,
                  shippingAddress: null,
                  postalCode: null,
                  shippingOtherDetails: null,
                  customerPoBase: "PO-2026-099",
                  items: [
                    {
                      ProductMasterId: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      lengthMm: 3000,
                      quantity: 8,
                      displayOrder: 1
                    },
                    {
                      ProductMasterId: "f9a18399-f4af-4adc-825f-0d87a221c465",
                      quantity: 20,
                      displayOrder: 2
                    }
                  ]
                }
              },
              "Internal Create Any Delivery Order": {
                summary: "Split DELIVERY into three orders as internal user",
                description: "ProjectId is required for create-any users. Three independent one-truck orders receive the full item quantities and different final POs, each automatically customer-approved in order_sent status.",
                value: {
                  ProjectId: "77b90238-15dc-4984-8a9a-4ed2b204bbc6",
                  fulfillmentMethod: "DELIVERY",
                  orderCreationMode: "SPLIT",
                  deliveryPeriod: "WEEK",
                  TruckId: "05f18bb2-aa8c-414e-89b3-333a679123d0",
                  truckCount: 3,
                  lorryCrane: false,
                  deliveryStartDate: "2026-02-01",
                  deliveryEndDate: "2026-02-07",
                  shippingName: "JABIR SECURITY 8621 8560 / RAY 8491 0154",
                  shippingCompany: "PT ABC",
                  shippingPhone: "+62812345678",
                  shippingAddress: "Jl. Contoh No. 123",
                  postalCode: "12345",
                  shippingOtherDetails: "Gate opens at 08:00",
                  customerPoBase: "PO-2026-001",
                  items: [
                    {
                      ProductMasterId: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      lengthMm: 3000,
                      quantity: 10,
                      displayOrder: 1
                    },
                    {
                      ProductMasterId: "e93a0dce-b485-4bc4-831e-cd909567562b",
                      quantity: 25,
                      displayOrder: 2
                    }
                  ]
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Order created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              example: {"message":"Order created successfully","data":{"orders":[{"id":123,"orderCode":"CODEZERO/2026/10/000001"}]}},
              nullable: false,
              description: "Order create response with unchanged message/data envelope.",
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Order created successfully" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Created order identities only, without PO fields.",
                  example: { orders: [{ id: 123, orderCode: "CODEZERO/2026/10/000001" }] },
                  properties: {
                    orders: {
                      type: "array",
                      nullable: false,
                      minItems: 1,
                      maxItems: 20,
                      description: "Created order IDs/codes in creation order. One for COMBINE/REPEAT/self collection; truckCount entries for SPLIT. Metadata and PO fields are read from detail, not added to this response.",
                      example: [{ id: 123, orderCode: "CODEZERO/2026/10/000001" }],
                      items: {
                        type: "object",
                        nullable: false,
                        description: "Identity of one independently persisted order.",
                        example: { id: 123, orderCode: "CODEZERO/2026/10/000001" },
                        properties: {
                          id: { type: "integer", nullable: false, description: "Order ID", example: 123 },
                          orderCode: { type: "string", nullable: false, description: "Order code", example: "CODEZERO/2026/10/000001" }
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Combine": {
                summary: "One Individual, Repeat or self-collection order",
                value: { message: "Order created successfully", data: { orders: [{ id: 123, orderCode: "CODEZERO/2026/10/000001" }] } }
              },
              "Split": {
                summary: "Three independent delivery orders",
                value: {
                  message: "Order created successfully",
                  data: { orders: [
                    { id: 123, orderCode: "CODEZERO/2026/10/000001" },
                    { id: 124, orderCode: "CODEZERO/2026/10/000002" },
                    { id: 125, orderCode: "CODEZERO/2026/10/000003" }
                  ] }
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
      #swagger.responses[422] = {
        description: 'Request validation failed. Invalid orderCreationMode/deliveryPeriod enums, REPEAT/SPLIT with SELF_COLLECTION, and a DELIVERY period/date mismatch return the existing message/errors envelope. Period mismatch uses errors[].path=deliveryEndDate. Messages are localized; translation keys are not stable machine error codes.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Localized request validation response with field issues",
              example: {
                message: "deliveryEndDate: Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month",
                errors: [{ path: "deliveryEndDate", message: "Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month" }]
              },
              required: ["message", "errors"],
              properties: {
                message: { type: "string", nullable: false, description: "Localized validation summary", example: "deliveryEndDate: Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month" },
                errors: {
                  type: "array",
                  nullable: false,
                  description: "Validation issues attributed to request fields",
                  example: [{ path: "deliveryEndDate", message: "Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month" }],
                  items: {
                    type: "object",
                    nullable: false,
                    description: "One request field validation issue",
                    example: { path: "deliveryEndDate", message: "Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month" },
                    required: ["path", "message"],
                    properties: {
                      path: { type: "string", nullable: false, description: "Field path", example: "deliveryEndDate" },
                      message: { type: "string", nullable: false, description: "Localized validation error", example: "Delivery end date must match the selected period: DAY uses the start date, WEEK adds 6 days, and MONTH adds one calendar month" }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive
    const isCustomer = isExternalAccount({ CustomerId: userActive.CustomerId })
    const bodyProjectId = req.body?.ProjectId

    if (isCustomer && bodyProjectId && bodyProjectId !== userActive.activeProjectId) {
      throw accessDenied('InvalidProjectSelection')
    }

    const projectId = isCustomer ? userActive.activeProjectId : bodyProjectId

    if (!projectId) {
      throw badRequest('ProjectIdRequired')
    }

    if (!isCustomer && config.env.RBAC_ENFORCEMENT) {
      if (!userActive.RoleId) {
        throw accessDenied('InsufficientPermission')
      }

      const canCreateAny = await permissionCheckHelper.hasAll(
        userActive.RoleId,
        [PERMISSION_CODE.ORDER.ORDER.CREATE_ANY]
      )
      if (!canCreateAny) {
        throw accessDenied('InsufficientPermission')
      }
    }

    const result = await createOrderUseCase.execute({
      projectId,
      CreatedByAccountId: userActive.id,
      actorRole: userActive.roleName,
      data: req.body,
      autoApproveCustomerApproval: !isCustomer,
    })

    res.status(201).json({
      message: langHelper.t('OrderCreatedSuccessfully'),
      data: result,
    })
  }

  /**
   * PUT /orders/:id
   */
  async handleUpdate(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.auto = false
      #swagger.tags = ['Order']
      #swagger.summary = 'Update an existing order'
      #swagger.description = 'Updates one existing SO with the existing complete request; at most 50 total PANEL/accessory rows. No partial-body contract or writable planning counter. Current order_confirmed always rejects customer full edit, including legacy/test records or old allowances, with OrderNotEditable (400); it never resets confirmed to created. Authorized internal confirmed edits may change only shipping, deliveryStartDate, deliveryEndDate and lorryCrane plus required metadata/logs. Changed locked items/product/length/quantity/displayOrder, additions/removals, fulfillment, PO base or TruckId/truckCount return OrderConfirmedFieldsLocked (400); normalized same values may be resent. Preserve saved item/truck/weight snapshots, bindings, counters and status; no master refresh, weight recalculation, item reconciliation or binding repair. Product eligibility/publication or truck capacity/activity changes alone do not block restricted edits. Existing permission/project/BSO/processing guards apply; changed dates retain lead-time/blackout validation. Other editable statuses retain current flow plus allocated-line identity/removal and quantity-lower-bound guards (OrderProductionAllocationUpdateBlocked, 400), and existing BC-history/claim guards. DELIVERY keeps required shipping/truck fields; truckCount is 1..20. orderCreationMode/deliveryPeriod remain create-only (422 if supplied); server retains existing metadata consistency rules. PO omission preserves, blank/null clears where editable; saved suffix retained and final PO/suffix inputs ignored. Existing length/legacy-identity rules remain at other statuses. Success remains 200 message and data id/orderCode; change logs/email remain existing. No new planning writer, stock mutation, worker or BC behavior. Shipping PATCH is separate and unchanged.'
      #swagger.security = [{ bearerAuth: [] }]
      
      #swagger.parameters['id'] = {
        in: 'path',
        type: 'integer',
        nullable: false,
        required: true,
        description: 'Numeric order ID to update.',
        example: 123
      }
      
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              example: {"fulfillmentMethod":"DELIVERY","TruckId":"05f18bb2-aa8c-414e-89b3-333a679123d0","truckCount":2,"lorryCrane":false,"deliveryStartDate":"2026-02-01","deliveryEndDate":"2026-02-05","shippingName":"JABIR SECURITY 8621 8560 / RAY 8491 0154","shippingCompany":"PT ABC","shippingPhone":"+62812345678","shippingAddress":"Jl. Contoh No. 123","postalCode":"12345","shippingOtherDetails":"Gate opens at 08:00","customerPoBase":"PO-2026-001","items":[{"ProductMasterId":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","lengthMm":3000,"quantity":10,"displayOrder":1}],"isRevisionSubmit":false},
              nullable: false,
              description: "Full order update payload. The same endpoint supports normal edits, rejected-order revision submit, and switching between DELIVERY and SELF_COLLECTION.",
              required: ["fulfillmentMethod", "deliveryStartDate", "deliveryEndDate", "items"],
              properties: {
                fulfillmentMethod: {
                  type: "string",
                  nullable: false,
                  enum: ["DELIVERY", "SELF_COLLECTION"],
                  description: "Target fulfillment method after update. SELF_COLLECTION only allows products that are allowed for the active project and have self collection enabled.",
                  example: "DELIVERY"
                },
                TruckId: {
                  type: "string",
                  format: "uuid",
                  nullable: true,
                  description: "Truck master ID. Required when fulfillmentMethod=DELIVERY; must be null for SELF_COLLECTION. Latest truck tolerance values are re-read from truck master data using this ID.",
                  example: "05f18bb2-aa8c-414e-89b3-333a679123d0"
                },
                truckCount: {
                  type: "integer",
                  nullable: true,
                  minimum: 1,
                  maximum: 20,
                  description: "Number of trucks. Required for DELIVERY, used to calculate aggregate truck capacity, and must be null for SELF_COLLECTION.",
                  example: 2
                },
                lorryCrane: {
                  type: "boolean",
                  nullable: true,
                  description: "Whether a lorry crane is required. Required for DELIVERY; must be null for SELF_COLLECTION.",
                  example: false
                },
                deliveryStartDate: {
                  type: "string",
                  format: "date",
                  nullable: false,
                  description: "Inclusive delivery or collection start date in Asia/Singapore YYYY-MM-DD date-only format. Existing schedule validation runs only when start/end dates change.",
                  example: "2026-02-01"
                },
                deliveryEndDate: {
                  type: "string",
                  format: "date",
                  nullable: false,
                  description: "Inclusive delivery or collection end date in Asia/Singapore YYYY-MM-DD format. Arbitrary valid edit ranges remain allowed. If dates no longer match stored deliveryPeriod, the server clears that metadata; do not send deliveryPeriod.",
                  example: "2026-02-05"
                },
                shippingName: {
                  type: "string",
                  nullable: true,
                  description: "Ship-to contact snapshot. Required for DELIVERY; must be null for SELF_COLLECTION. New orders should use Project.shipToContact.",
                  example: "JABIR SECURITY 8621 8560 / RAY 8491 0154"
                },
                shippingCompany: {
                  type: "string",
                  nullable: true,
                  description: "Receiver company name. Required for DELIVERY; must be null for SELF_COLLECTION.",
                  example: "PT ABC"
                },
                shippingPhone: {
                  type: "string",
                  nullable: true,
                  deprecated: true,
                  description: "Optional deprecated receiver phone snapshot. Kept for backward compatibility; new display/PDF uses shippingName as contact.",
                  example: "+62812345678"
                },
                shippingAddress: {
                  type: "string",
                  nullable: true,
                  description: "Full delivery address. Required for DELIVERY; must be null for SELF_COLLECTION.",
                  example: "Jl. Contoh No. 123"
                },
                postalCode: {
                  type: "string",
                  nullable: true,
                  description: "Postal code for the delivery address. Required for DELIVERY; must be null for SELF_COLLECTION.",
                  example: "12345"
                },
                shippingOtherDetails: {
                  type: "string",
                  nullable: true,
                  description: "Additional shipping notes. Optional for DELIVERY; must be null for SELF_COLLECTION.",
                  example: "Gate opens at 08:00"
                },
                customerPoBase: {
                  type: "string",
                  nullable: true,
                  maxLength: 25,
                  description: "Editable PO base, trimmed without changing case. Omitted preserves the current PO; blank/null clears it. The stored suffix never changes. Rejects changes after any SO staging outbox history. Do not submit final customerPoNumber or customerPoSuffix.",
                  example: "PO-2026-001"
                },
                items: {
                  type: "array",
                  nullable: false,
                  description: "Full order item list after update. The backend reconciles the existing order items against this final array. When fulfillmentMethod=SELF_COLLECTION, every item must be an allowed project product with self collection enabled.",
                  minItems: 1,
                  maxItems: 50,
                  example: [{ ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 10, displayOrder: 1 }],
                  items: {
                    type: "object",
                    nullable: false,
                    description: "One order item input row.",
                    example: { ProductMasterId: "01942b3a-2222-7def-8abc-222222222222", lengthMm: 3000, quantity: 10, displayOrder: 1 },
                    required: ["ProductMasterId", "quantity", "displayOrder"],
                    properties: {
                      ProductMasterId: {
                        type: "string",
                        format: "uuid",
                        nullable: false,
                        description: "Product master ID. For SELF_COLLECTION, the product must be allowed for the active project and have self collection enabled.",
                        example: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb"
                      },
                      lengthMm: {
                        type: "integer",
                        nullable: false,
                        minimum: 1,
                        maximum: 9999,
                        description: "Required for PANEL; omit for ACCESSORY. New or changed lengths must be within Product Master minLengthMm/maxLengthMm and satisfy (lengthMm - minLengthMm) % lengthStepMm = 0. An unchanged saved product/length identity retains its legacy range/step eligibility. Read configuration from order detail Items[].ProductMaster or available-products. BSO line mapping is checked only at admin confirm; staging-history edit locks still apply.",
                        example: 3000
                      },
                      quantity: {
                        type: "integer",
                        nullable: false,
                        minimum: 1,
                        description: "Ordered quantity for this product row.",
                        example: 10
                      },
                      displayOrder: {
                        type: "integer",
                        nullable: false,
                        minimum: 1,
                        description: "Display order position in order items. Values must be unique and continuous starting from 1.",
                        example: 1
                      }
                    }
                  }
                },
                isRevisionSubmit: {
                  type: "boolean",
                  nullable: false,
                  enum: [true, false],
                  default: false,
                  description: "Used only for rejected orders. If true, the order is resubmitted to order_created. Ignored for admin edit flows and unnecessary for confirmed orders edited via allow-customer-edit because those reset automatically.",
                  example: false
                }
              }
            },
            examples: {
              "Admin Edit (Normal Update)": {
                summary: "Admin edit without approval reset",
                description: "Typical admin update. Status stays unchanged, change log is persisted, and \"Order Updated by Admin\" email may be sent to customer creator + customer approver.",
                value: {
                  "fulfillmentMethod": "DELIVERY",
                  "TruckId": "05f18bb2-aa8c-414e-89b3-333a679123d0",
                  "truckCount": 2,
                  "lorryCrane": false,
                  "deliveryStartDate": "2026-02-01",
                  "deliveryEndDate": "2026-02-05",
                  "shippingName": "JABIR SECURITY 8621 8560 / RAY 8491 0154",
                  "shippingCompany": "PT ABC",
                  "shippingPhone": "+62812345678",
                  "shippingAddress": "Jl. Contoh No. 123",
                  "postalCode": "12345",
                  "shippingOtherDetails": "Gate opens at 08:00",
                  "customerPoBase": "PO-2026-001",
                  "items": [
                    {
                      "ProductMasterId": "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      "lengthMm": 3000,
                      "quantity": 10,
                      "displayOrder": 1
                    }
                  ],
                  "isRevisionSubmit": false
                }
              },
              "Customer Revision Submit": {
                summary: "Customer resubmits rejected order",
                description: "Rejected order edited by customer and explicitly resubmitted. Order status resets back to \"order_created\" for customer approval.",
                value: {
                  "fulfillmentMethod": "DELIVERY",
                  "TruckId": "05f18bb2-aa8c-414e-89b3-333a679123d0",
                  "truckCount": 2,
                  "lorryCrane": false,
                  "deliveryStartDate": "2026-02-01",
                  "deliveryEndDate": "2026-02-05",
                  "shippingName": "JABIR SECURITY 8621 8560 / RAY 8491 0154",
                  "shippingCompany": "PT ABC",
                  "shippingPhone": "+62812345678",
                  "shippingAddress": "Jl. Contoh No. 123",
                  "postalCode": "12345",
                  "shippingOtherDetails": "Gate opens at 08:00",
                  "customerPoBase": "PO-2026-001",
                  "items": [
                    {
                      "ProductMasterId": "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      "lengthMm": 3000,
                      "quantity": 10,
                      "displayOrder": 1
                    }
                  ],
                  "isRevisionSubmit": true
                }
              },
              "Switch To Self Collection": {
                summary: "Switch method to SELF_COLLECTION",
                description: "Example update that switches an editable order to self collection with mixed eligible panel and accessory items.",
                value: {
                  "fulfillmentMethod": "SELF_COLLECTION",
                  "TruckId": null,
                  "truckCount": null,
                  "lorryCrane": null,
                  "deliveryStartDate": "2026-02-03",
                  "deliveryEndDate": "2026-02-07",
                  "shippingName": null,
                  "shippingCompany": null,
                  "shippingPhone": null,
                  "shippingAddress": null,
                  "postalCode": null,
                  "shippingOtherDetails": null,
                  "customerPoBase": "PO-2026-001",
                  "items": [
                    {
                      "ProductMasterId": "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      "lengthMm": 2800,
                      "quantity": 10,
                      "displayOrder": 1
                    },
                    {
                      "ProductMasterId": "f9a18399-f4af-4adc-825f-0d87a221c465",
                      "quantity": 6,
                      "displayOrder": 2
                    }
                  ],
                  "isRevisionSubmit": false
                }
              },
              "External Project Edit": {
                summary: "External project-scoped edit",
                description: "Normal external project-level edit using \"order.order.update_project\". Status stays unchanged, change log is persisted, and \"Order Updated by Customer Approver\" email may be sent to the customer creator.",
                value: {
                  "fulfillmentMethod": "DELIVERY",
                  "TruckId": "05f18bb2-aa8c-414e-89b3-333a679123d0",
                  "truckCount": 1,
                  "lorryCrane": true,
                  "deliveryStartDate": "2026-02-02",
                  "deliveryEndDate": "2026-02-06",
                  "shippingName": "UPDATED SITE CONTACT 8123 4567",
                  "shippingCompany": "PT ABC",
                  "shippingPhone": "+62812345679",
                  "shippingAddress": "Jl. Contoh No. 456",
                  "postalCode": "54321",
                  "shippingOtherDetails": "Unload through side gate",
                  "customerPoBase": "PO-2026-002",
                  "items": [
                    {
                      "ProductMasterId": "48ced3ea-4ab4-4791-8456-f8e5eb47adfb",
                      "lengthMm": 4000,
                      "quantity": 8,
                      "displayOrder": 1
                    }
                  ],
                  "isRevisionSubmit": false
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              description: "Response envelope for this order operation.",
              example: {"message":"Order updated successfully","data":{"id":123,"orderCode":"CODEZERO/2026/05/000001"}},
              nullable: false,
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Localized success message.",
                  example: "Order updated successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Minimal update result payload.",
                  example: { id: 123, orderCode: "CODEZERO/2026/10/000001" },
                  properties: {
                    id: {
                      type: "integer",
                      nullable: false,
                      description: "Numeric order ID that was updated.",
                      example: 123
                    },
                    orderCode: {
                      type: "string",
                      nullable: false,
                      description: "Human-readable order code.",
                      example: "CODEZERO/2026/05/000001"
                    }
                  }
                },
              }
            },
            examples: {
              "Success": {
                summary: "Successful order update",
                value: {
                  message: "Order updated successfully",
                  data: {
                    id: 123,
                    orderCode: "CODEZERO/2026/05/000001"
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

    const result = await updateOrderUseCase.execute({
      orderId: req.params.id, // raw string, validated in UseCase
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:id/allow-customer-edit
   */
  async handleAllowCustomerEdit(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Allow customer to edit confirmed order'
      #swagger.description = 'Retained route and existing button visibility. Current confirmed status is rejected with 400 OrderNotEditable, including old allowances and dependency-free legacy/test orders. Non-confirmed remains ineligible under the existing eligibility policy, so no successful grant path is currently reachable. No new body/query or permission. Reject before setting an allowance, success log or email; authoritative status is checked under the transaction lock. The legacy 200 shape is retained for contract compatibility only, not a reachable grant promise.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        type: 'integer',
        required: true,
        description: 'Order ID',
        example: 123
      }

      #swagger.responses[200] = {
        description: 'Legacy success shape retained for compatibility; no reachable grant under the current policy',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", example: 123, description: "Order ID" },
                    orderCode: { type: "string", example: "CODEZERO/2026/05/000123", description: "Order code" },
                    status: {
                      type: "string",
                      enum: [
                        "order_created",
                        "order_rejected_by_customer",
                        "order_sent",
                        "order_rejected_by_admin",
                        "order_confirmed",
                        "on_delivery",
                        "delivered"
                      ],
                      example: "order_confirmed",
                      description: "Order status remains unchanged"
                    },
                    isCustomerEditAllowed: {
                      type: "boolean",
                      example: true,
                      description: "Single-use flag that allows the customer creator to edit this confirmed order"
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive

    const result = await allowCustomerEditUseCase.execute({
      orderId: req.params.id,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:id/cancel
   */
  async handleCancel(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Cancel order'
      #swagger.description = 'Internal-only cancellation requiring the existing cancel permission and trusted account audience. Reject confirmed status with OrderConfirmedCancellationBlocked, any SO staging history including FAILED/SUCCESS/CANCELLED with OrderBcHistoryCancellationBlocked, or any positive PANEL qtyProductionPlanned with OrderProductionAllocationCancellationBlocked (all 400). Existing processing/cancelled restrictions remain. Guards use authoritative transactional state before status, active-claim cascade or logs; rejection has no success side effects. Success remains local cancellation, clears the edit flag and cascades submitted/under-review/approved claims; no BC reversal or allocation release. Request and success envelope remain unchanged. Existing button visibility is retained.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        type: 'integer',
        required: true,
        description: 'Order ID',
        example: 123
      }

      #swagger.responses[200] = {
        description: 'Order cancelled successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", example: 123, description: "Order ID" },
                    orderCode: { type: "string", example: "CODEZERO/2026/05/000123", description: "Order code" },
                    status: {
                      type: "string",
                      enum: [
                        "order_created",
                        "order_rejected_by_customer",
                        "order_sent",
                        "order_rejected_by_admin",
                        "order_confirmed",
                        "order_cancelled",
                        "on_delivery",
                        "delivered"
                      ],
                      example: "order_cancelled",
                      description: "Final cancelled status"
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive

    const result = await cancelOrderUseCase.execute({
      orderId: req.params.id,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      customerId: userActive.CustomerId,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * PATCH /orders/:id/shipping-address
   */
  async handleUpdateShippingAddress(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Update order shipping address'
      #swagger.description = 'Updates shipping address fields while the order is not delivered or cancelled. Internal users with update-shipping permission can update any order; customer users are limited to their active project.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = { in: 'path', type: 'integer', required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["shippingName", "shippingCompany", "shippingAddress", "postalCode"],
              properties: {
                shippingName: { type: "string", description: "Ship-to contact snapshot. New orders should use Project.shipToContact.", example: "JABIR SECURITY 8621 8560 / RAY 8491 0154" },
                shippingCompany: { type: "string", description: "Receiver company name", example: "PT ABC" },
                shippingPhone: { type: "string", nullable: true, deprecated: true, description: "Optional deprecated receiver phone snapshot. Kept for backward compatibility.", example: "+62812345678" },
                shippingAddress: { type: "string", description: "Full delivery address", example: "Jl. Contoh No. 123" },
                postalCode: { type: "string", description: "Postal code", example: "12345" },
                shippingOtherDetails: { type: "string", nullable: true, description: "Additional shipping notes", example: "Gate opens at 08:00" }
              }
            },
            examples: {
              "Update Shipping Address": {
                summary: "Update shipping fields",
                value: {
                  shippingName: "JABIR SECURITY 8621 8560 / RAY 8491 0154",
                  shippingCompany: "PT ABC",
                  shippingPhone: "+62812345678",
                  shippingAddress: "Jl. Contoh No. 123",
                  postalCode: "12345",
                  shippingOtherDetails: "Gate opens at 08:00"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "Order ID", example: 123 },
                    orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" }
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

    const result = await updateOrderShippingAddressUseCase.execute({
      orderId: req.params.id,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:orderId/customer-approval
   */
  async handleCustomerApproval(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Customer approval (approve/reject)'
      #swagger.description = 'Approve or reject an order in order_created status.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = { in: 'path', type: 'integer', required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["action"],
              properties: {
                action: { type: "string", enum: ["approve", "reject"], description: "Approval action", example: "approve" },
                note: { type: "string", nullable: true, description: "Required if reject", example: "Incorrect delivery schedule" }
              }
            },
            examples: {
              "Approve": {
                summary: "Approve order",
                value: { action: "approve" }
              },
              "Reject": {
                summary: "Reject order with reason",
                value: { action: "reject", note: "Incorrect delivery schedule" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order status updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "Order ID", example: 123 },
                    orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" },
                    status: {
                      type: "string",
                      enum: ["order_sent", "order_rejected_by_customer"],
                      example: "order_sent"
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive

    const result = await customerApprovalUseCase.execute({
      orderId: req.params.orderId,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      activeProjectId: userActive.activeProjectId,
      customerId: userActive.CustomerId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:orderId/approval
   */
  async handleApproval(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Unified approval (customer approver or admin)'
      #swagger.description = 'Approve or reject an order based on the current user role. Customer approval behavior is immediate. Admin confirm checks Project/BSO status, resolves all active product/length mappings, and only then checks BC quantity availability. Missing mapping returns ORDER_BSO_LINE_MAPPING_REQUIRED with up to 20 unmappedItems; quantity has not been checked. Complete mappings with insufficient quantity return ORDER_BSO_QUANTITY_INSUFFICIENT with up to 20 insufficientItems. One request returns one error type, never a mixed mapping/quantity result; either failure blocks the entire order without an outbox or polling. After updating BC data, synchronize relevant Item/BSO data before confirming again. Successful admin confirm starts BC SO staging processing and keeps order_sent until BC succeeds.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = { in: 'path', type: 'integer', nullable: false, required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Order input payload.",
              example: {"action":"approve"},
              required: ["action"],
              properties: {
                action: { type: "string", nullable: false, enum: ["approve", "reject"], description: "Approval action", example: "approve" },
                note: { type: "string", nullable: true, description: "Required if reject", example: "Invalid order data" }
              }
            },
            examples: {
              "Approve": {
                summary: "Approve order",
                value: { action: "approve" }
              },
              "Reject": {
                summary: "Reject order with reason",
                value: { action: "reject", note: "Invalid order data" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order status updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Order updated successfully","data":{"id":123,"orderCode":"CODEZERO/2026/05/000001","status":"order_sent"}},
              properties: {
                message: { type: "string", nullable: false, description: "Success message. Admin confirm returns a processing message once BC staging processing is enabled.", example: "Order confirmation is being processed" },
                data: {
                  type: "object",
                  description: "Order identity and status after the operation.",
                  example: {"id":123,"orderCode":"CODEZERO/2026/05/000001","status":"order_sent"},
                  nullable: false,
                  properties: {
                    id: { type: "integer", nullable: false, description: "Order ID", example: 123 },
                    orderCode: { type: "string", nullable: false, description: "Order code", example: "CODEZERO/2026/05/000001" },
                    status: {
                      type: "string",
                      nullable: false,
                      enum: ["order_sent", "order_rejected_by_customer", "order_confirmed", "order_rejected_by_admin"],
                      description: "Local order lifecycle status after the action. During admin BC processing this remains order_sent until worker success.",
                      example: "order_confirmed"
                    },
                    bcSoStagingStatus: {
                      type: "string",
                      nullable: true,
                      enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"],
                      description: "Admin confirm only. Latest Business Central SO staging outbox status. Null for customer approval/reject flows and admin reject.",
                      example: "PENDING"
                    },
                    isBcProcessing: {
                      type: "boolean",
                      nullable: true,
                      description: "Admin confirm only. True when BC SO staging processing has been queued or is running.",
                      example: true
                    },
                    statusUrl: {
                      type: "string",
                      nullable: true,
                      description: "Admin confirm only. Lightweight polling endpoint for the FE confirm modal.",
                      example: "/v1/orders/123/bc-so-staging/status"
                    },
                  }
                }
              }
            },
            examples: {
              "Customer Approve": {
                summary: "Customer approver sends order",
                value: {
                  message: "Order updated successfully",
                  data: { id: 123, orderCode: "CODEZERO/2026/05/000001", status: "order_sent" }
                }
              },
              "Customer Reject": {
                summary: "Customer approver rejects",
                value: {
                  message: "Order updated successfully",
                  data: { id: 123, orderCode: "CODEZERO/2026/05/000001", status: "order_rejected_by_customer" }
                }
              },
              "Admin Confirm Processing": {
                summary: "Admin confirm starts BC processing",
                value: {
                  message: "Order confirmation is being processed",
                  data: {
                    id: 123,
                    orderCode: "CODEZERO/2026/05/000001",
                    status: "order_sent",
                    bcSoStagingStatus: "PENDING",
                    isBcProcessing: true,
                    statusUrl: "/v1/orders/123/bc-so-staging/status"
                  }
                }
              },
              "Admin Reject": {
                summary: "Admin rejects order",
                value: {
                  message: "Order updated successfully",
                  data: { id: 123, orderCode: "CODEZERO/2026/05/000001", status: "order_rejected_by_admin" }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = {
        description: 'Bad request. Admin confirm returns ORDER_BSO_LINE_MAPPING_REQUIRED before quantity checks when mapping is missing, or ORDER_BSO_QUANTITY_INSUFFICIENT after complete mapping when quantity is short. Each response contains one error type, up to 20 affected items, and total counts. No SO staging outbox is created for either failure.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.","code":"ORDER_BSO_LINE_MAPPING_REQUIRED","details":{"summary":{"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},"unmappedItems":[{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}]}},
              properties: {
                message: { type: "string", nullable: false, description: "User-facing result or validation message.", example: "Some order quantities exceed available BSO quantity." },
                code: { type: "string", nullable: true, description: "Single machine-readable error code. ORDER_BSO_LINE_MAPPING_REQUIRED uses details.unmappedItems; ORDER_BSO_QUANTITY_INSUFFICIENT uses details.insufficientItems. Other existing business errors retain their codes.", example: "ORDER_BSO_QUANTITY_INSUFFICIENT" },
                details: {
                  type: "object",
                  example: {"summary":{"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},"unmappedItems":[{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}]},
                  nullable: true,
                  description: "Details for the returned error code only. Mapping failure includes summary and unmappedItems without quantity/fulfilled values; quantity shortage retains summary and insufficientItems.",
                  properties: {
                    summary: {
                      type: "object",
                      nullable: false,
                      example: {"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},
                      description: "Counts for the returned error type. Mapping errors omit fulfilledItems, insufficientItems, and displayedInsufficientItems. Quantity shortage omits unmappedItems and displayedUnmappedItems.",
                      properties: {
                        totalItems: { type: "integer", nullable: false, description: "Total number of order items, not limited by the display cap.", example: 12 },
                        fulfilledItems: { type: "integer", nullable: false, description: "Quantity shortage only: total order items with fully available requested quantity.", example: 10 },
                        insufficientItems: { type: "integer", nullable: false, description: "Quantity shortage only: total affected order items before truncation.", example: 2 },
                        displayedInsufficientItems: { type: "integer", nullable: false, description: "Quantity shortage only: number of returned insufficientItems rows, capped at 20.", example: 2 },
                        unmappedItems: { type: "integer", nullable: false, minimum: 0, description: "Mapping error only: total order items without an active matching Project-BSO line, before truncation.", example: 1 },
                        displayedUnmappedItems: { type: "integer", nullable: false, minimum: 0, maximum: 20, description: "Mapping error only: number of rows returned in details.unmappedItems.", example: 1 },
                        truncated: { type: "boolean", nullable: false, description: "True when more affected items exist than the returned display rows.", example: false }
                      }
                    },
                    unmappedItems: {
                      type: "array",
                      example: [{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}],
                      nullable: false,
                      minItems: 1,
                      maxItems: 20,
                      description: "Present only for ORDER_BSO_LINE_MAPPING_REQUIRED. Items without an active matching Project-BSO line, in saved display order. Quantity availability has not been checked; do not render these as zero-availability shortage rows. No BC line or staging identifiers are exposed.",
                      items: {
                        type: "object",
                        description: "One order item without an active matching Project-BSO line.",
                        example: {"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050},
                        nullable: false,
                        required: ["orderItemId", "productMasterId", "productName", "productCode", "displaySpecification", "itemCode", "lengthMm"],
                        properties: {
                          orderItemId: { type: "string", format: "uuid", nullable: false, description: "Local order item ID.", example: "11111111-1111-4111-8111-111111111111" },
                          productMasterId: { type: "string", format: "uuid", nullable: false, description: "Local Product Master ID.", example: "22222222-2222-4222-8222-222222222222" },
                          productName: { type: "string", nullable: false, description: "Product name saved on the order item.", example: "Example panel" },
                          productCode: { type: "string", nullable: false, description: "Product code saved on the order item; display fallback when itemCode is null.", example: "EXAMPLE-PANEL" },
                          displaySpecification: { type: "string", nullable: true, description: "Saved product specification, or null when unavailable.", example: "Example panel specification" },
                          itemCode: { type: "string", nullable: true, description: "Saved item code, or null when unavailable.", example: null },
                          lengthMm: { type: "integer", nullable: true, description: "Requested panel length in millimeters; null for accessory items.", example: 3050 }
                        }
                      }
                    },
                    insufficientItems: {
                      type: "array",
                      nullable: false,
                      description: "Present only for ORDER_BSO_QUANTITY_INSUFFICIENT. Up to 20 items in saved display order. Display PC fields to customers.",
                      example: [{"orderItemId":"019fef1c-b214-7e51-8e42-a21f68ee2010","productMasterId":"d56d3b4c-f0f5-4301-81f4-43eec93c62a1","productName":"JGP Panel 100mm","productCode":"PANEL-100","displaySpecification":"100 x 64 x 7 x 3000 mm","itemCode":"PS10064073000N00","lengthMm":3000,"requestedPcs":40,"availablePcs":25,"shortagePcs":15,"uom2ndCode":"PC","requestedQuantity":80,"availableQuantity":50,"shortageQuantity":30,"uomCode":"M2"}],
                      maxItems: 20,
                      items: {
                        type: "object",
                        nullable: false,
                        description: "One order item whose requested quantity exceeds available BSO quantity.",
                        example: {"orderItemId":"019fef1c-b214-7e51-8e42-a21f68ee2010","productMasterId":"d56d3b4c-f0f5-4301-81f4-43eec93c62a1","productName":"JGP Panel 100mm","productCode":"PANEL-100","displaySpecification":"100 x 64 x 7 x 3000 mm","itemCode":"PS10064073000N00","lengthMm":3000,"requestedPcs":40,"availablePcs":25,"shortagePcs":15,"uom2ndCode":"PC","requestedQuantity":80,"availableQuantity":50,"shortageQuantity":30,"uomCode":"M2"},
                        properties: {
                          orderItemId: { type: "string", nullable: false, description: "Local order item ID.", format: "uuid", example: "019fef1c-b214-7e51-8e42-a21f68ee2010" },
                          productMasterId: { type: "string", nullable: false, description: "Local Product Master ID.", format: "uuid", example: "d56d3b4c-f0f5-4301-81f4-43eec93c62a1" },
                          productName: { type: "string", nullable: false, description: "Product name saved on the order item.", example: "JGP Panel 100mm" },
                          productCode: { type: "string", nullable: false, description: "Saved product code; display fallback when itemCode is null.", example: "PANEL-100" },
                          displaySpecification: { type: "string", description: "Saved product specification, or null when unavailable.", nullable: true, example: "100 x 64 x 7 x 3000 mm" },
                          itemCode: { type: "string", description: "Saved item code, or null when unavailable.", nullable: true, example: "PS10064073000N00" },
                          lengthMm: { type: "integer", description: "Requested panel length in millimeters; null for accessories.", nullable: true, example: 3000 },
                          requestedPcs: { type: "number", nullable: false, description: "Requested quantity in pieces (PC) for customer-facing display.", example: 40 },
                          availablePcs: { type: "number", nullable: false, description: "Available whole-piece quantity (PC) across matching BSO lines.", example: 25 },
                          shortagePcs: { type: "number", nullable: false, description: "Missing quantity in pieces (PC) needed to fulfill this item.", example: 15 },
                          uom2ndCode: { type: "string", nullable: false, description: "Secondary unit of measure for piece quantities; normally PC.", example: "PC" },
                          requestedQuantity: { type: "number", nullable: false, description: "Requested quantity converted to the BSO primary unit of measure.", example: 80 },
                          availableQuantity: { type: "number", nullable: false, description: "Available quantity across matching BSO lines in the BSO primary unit of measure.", example: 50 },
                          shortageQuantity: { type: "number", nullable: false, description: "Missing quantity in the BSO primary unit of measure.", example: 30 },
                          uomCode: { type: "string", nullable: false, description: "BSO primary unit of measure for the quantity fields, for example M2.", example: "M2" }
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "BSO Line Mapping Required": {
                summary: "Mapping must be synchronized before quantity can be checked",
                value: {
                  message: "Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.",
                  code: "ORDER_BSO_LINE_MAPPING_REQUIRED",
                  details: {
                    summary: { totalItems: 2, unmappedItems: 1, displayedUnmappedItems: 1, truncated: false },
                    unmappedItems: [
                      {
                        orderItemId: "11111111-1111-4111-8111-111111111111",
                        productMasterId: "22222222-2222-4222-8222-222222222222",
                        productName: "Example panel",
                        productCode: "EXAMPLE-PANEL",
                        displaySpecification: "Example panel specification",
                        itemCode: null,
                        lengthMm: 3050
                      }
                    ]
                  }
                }
              },
              "BSO Quantity Shortage": {
                value: {
                  message: "Some order quantities exceed available BSO quantity.",
                  code: "ORDER_BSO_QUANTITY_INSUFFICIENT",
                  details: {
                    summary: { totalItems: 12, fulfilledItems: 10, insufficientItems: 2, displayedInsufficientItems: 2, truncated: false },
                    insufficientItems: [
                      {
                        orderItemId: "019fef1c-b214-7e51-8e42-a21f68ee2010",
                        productMasterId: "d56d3b4c-f0f5-4301-81f4-43eec93c62a1",
                        productName: "JGP Panel 100mm",
                        productCode: "PANEL-100",
                        displaySpecification: "100 x 64 x 7 x 3000 mm",
                        itemCode: "PS10064073000N00",
                        lengthMm: 3000,
                        requestedPcs: 40,
                        availablePcs: 25,
                        shortagePcs: 15,
                        uom2ndCode: "PC",
                        requestedQuantity: 80,
                        availableQuantity: 50,
                        shortageQuantity: 30,
                        uomCode: "M2"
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
      #swagger.responses[503] = {
        description: 'Business Central BSO status or availability check is temporarily unavailable. No SO staging outbox is created.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Unable to verify BSO status from Business Central. Please try again.","code":"ORDER_BSO_STATUS_CHECK_FAILED","details":{"retryable":true}},
              properties: {
                message: { type: "string", nullable: false, description: "User-facing result or validation message.", example: "Unable to verify BSO availability from Business Central. Please try again." },
                code: { type: "string", nullable: false, description: "Machine-readable error identifier. Existing business error codes remain supported.", example: "ORDER_BSO_STATUS_CHECK_FAILED" },
                details: {
                  type: "object",
                  description: "Structured information for this error; fields depend on the returned code.",
                  example: {"retryable":true},
                  nullable: true,
                  properties: {
                    retryable: { type: "boolean", nullable: false, description: "True when confirmation can be retried after the temporary check failure; this does not retry a staging job.", example: true }
                  }
                }
              }
            },
            examples: {
              "BC BSO Status Check Failed": {
                value: {
                  message: "Unable to verify BSO status from Business Central. Please try again.",
                  code: "ORDER_BSO_STATUS_CHECK_FAILED",
                  details: { retryable: true }
                }
              },
              "BC Availability Check Failed": {
                value: {
                  message: "Unable to verify BSO availability from Business Central. Please try again.",
                  code: "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
                  details: { retryable: true }
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive
    const rolePermissionCodes = await permissionCheckHelper.getRolePermissionCodes(userActive.RoleId)
    const canCustomerApprove = rolePermissionCodes.includes(PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER)
    const canAdminApprove = rolePermissionCodes.includes(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN)

    if (canCustomerApprove) {
      const result = await customerApprovalUseCase.execute({
        orderId: req.params.orderId,
        roleId: userActive.RoleId,
        userId: userActive.id,
        actorRole: userActive.roleName,
        activeProjectId: userActive.activeProjectId,
        customerId: userActive.CustomerId,
        data: req.body,
      })

      res.status(200).json({
        message: langHelper.t('OrderUpdatedSuccessfully'),
        data: result,
      })
      return
    }

    if (canAdminApprove) {
      const result = await adminApprovalUseCase.execute({
        orderId: req.params.orderId,
        roleId: userActive.RoleId,
        userId: userActive.id,
        actorRole: userActive.roleName,
        activeProjectId: userActive.activeProjectId,
        customerId: userActive.CustomerId,
        data: req.body,
      })

      res.status(200).json({
        message: langHelper.t((result as any).isBcProcessing
          ? 'OrderConfirmationProcessing'
          : 'OrderUpdatedSuccessfully'),
        data: result,
      })
      return
    }

    res.status(403).json({ message: langHelper.t('AccessDenied') })
  }

  /**
   * POST /orders/:orderId/admin-approval
   */
  async handleAdminApproval(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Admin approval (approve/reject)'
      #swagger.description = 'Approve or reject an order in order_sent status. Admin confirm checks Project/BSO status, resolves all active product/length mappings, and only then checks BC quantity availability. Missing mapping returns ORDER_BSO_LINE_MAPPING_REQUIRED with up to 20 unmappedItems; quantity has not been checked. Complete mappings with insufficient quantity return ORDER_BSO_QUANTITY_INSUFFICIENT with up to 20 insufficientItems. One request returns one error type, never a mixed mapping/quantity result; either failure blocks the entire order without an outbox or polling. After updating BC data, synchronize relevant Item/BSO data before confirming again. Successful confirm starts BC SO staging processing and keeps order_sent until BC succeeds.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = { in: 'path', type: 'integer', nullable: false, required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Order input payload.",
              example: {"action":"approve"},
              required: ["action"],
              properties: {
                action: { type: "string", nullable: false, enum: ["approve", "reject"], description: "Approval action", example: "approve" },
                note: { type: "string", nullable: true, description: "Required if reject", example: "Invalid order data" }
              }
            },
            examples: {
              "Approve": {
                summary: "Approve order",
                value: { action: "approve" }
              },
              "Reject": {
                summary: "Reject order with reason",
                value: { action: "reject", note: "Invalid order data" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order status updated successfully. Admin confirm starts BC SO staging processing and keeps the order in order_sent until worker success.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Order confirmation is being processed","data":{"id":123,"orderCode":"CODEZERO/2026/05/000001","status":"order_sent","bcSoStagingStatus":"PENDING","isBcProcessing":true,"statusUrl":"/v1/orders/123/bc-so-staging/status"}},
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Order confirmation is being processed" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Order identity and status after the operation.",
                  example: {"id":123,"orderCode":"CODEZERO/2026/05/000001","status":"order_sent","bcSoStagingStatus":"PENDING","isBcProcessing":true,"statusUrl":"/v1/orders/123/bc-so-staging/status"},
                  properties: {
                    id: { type: "integer", nullable: false, description: "Order ID", example: 123 },
                    orderCode: { type: "string", nullable: false, description: "Order code", example: "CODEZERO/2026/05/000001" },
                    status: {
                      type: "string",
                      nullable: false,
                      enum: ["order_sent", "order_rejected_by_admin"],
                      description: "Approve keeps the order in order_sent while BC processes it. Reject moves it to order_rejected_by_admin.",
                      example: "order_sent"
                    },
                    bcSoStagingStatus: {
                      type: "string",
                      nullable: true,
                      enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"],
                      description: "Approve only. Latest Business Central SO staging outbox status.",
                      example: "PENDING"
                    },
                    isBcProcessing: {
                      type: "boolean",
                      nullable: true,
                      description: "Approve only. True when BC SO staging processing has been queued or is running.",
                      example: true
                    },
                    statusUrl: {
                      type: "string",
                      nullable: true,
                      description: "Approve only. Lightweight polling endpoint for BC SO staging status.",
                      example: "/v1/orders/123/bc-so-staging/status"
                    },
                  }
                }
              }
            },
            examples: {
              "Admin Confirm Processing": {
                value: {
                  message: "Order confirmation is being processed",
                  data: {
                    id: 123,
                    orderCode: "CODEZERO/2026/05/000001",
                    status: "order_sent",
                    bcSoStagingStatus: "PENDING",
                    isBcProcessing: true,
                    statusUrl: "/v1/orders/123/bc-so-staging/status"
                  }
                }
              },
              "Admin Reject": {
                value: {
                  message: "Order updated successfully",
                  data: { id: 123, orderCode: "CODEZERO/2026/05/000001", status: "order_rejected_by_admin" }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = {
        description: 'Bad request. Admin confirm returns ORDER_BSO_LINE_MAPPING_REQUIRED before quantity checks when mapping is missing, or ORDER_BSO_QUANTITY_INSUFFICIENT after complete mapping when quantity is short. Each response contains one error type, up to 20 affected items, and total counts. No SO staging outbox is created for either failure.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.","code":"ORDER_BSO_LINE_MAPPING_REQUIRED","details":{"summary":{"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},"unmappedItems":[{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}]}},
              properties: {
                message: { type: "string", nullable: false, description: "User-facing result or validation message.", example: "Some order quantities exceed available BSO quantity." },
                code: { type: "string", nullable: true, description: "Single machine-readable error code. ORDER_BSO_LINE_MAPPING_REQUIRED uses details.unmappedItems; ORDER_BSO_QUANTITY_INSUFFICIENT uses details.insufficientItems. Other existing business errors retain their codes.", example: "ORDER_BSO_QUANTITY_INSUFFICIENT" },
                details: {
                  type: "object",
                  example: {"summary":{"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},"unmappedItems":[{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}]},
                  nullable: true,
                  description: "Details for the returned error code only. Mapping failure includes summary and unmappedItems without quantity/fulfilled values; quantity shortage retains summary and insufficientItems.",
                  properties: {
                    summary: {
                      type: "object",
                      nullable: false,
                      example: {"totalItems":2,"unmappedItems":1,"displayedUnmappedItems":1,"truncated":false},
                      description: "Counts for the returned error type. Mapping errors omit fulfilledItems, insufficientItems, and displayedInsufficientItems. Quantity shortage omits unmappedItems and displayedUnmappedItems.",
                      properties: {
                        totalItems: { type: "integer", nullable: false, description: "Total number of order items, not limited by the display cap.", example: 12 },
                        fulfilledItems: { type: "integer", nullable: false, description: "Quantity shortage only: total order items with fully available requested quantity.", example: 10 },
                        insufficientItems: { type: "integer", nullable: false, description: "Quantity shortage only: total affected order items before truncation.", example: 2 },
                        displayedInsufficientItems: { type: "integer", nullable: false, description: "Quantity shortage only: number of returned insufficientItems rows, capped at 20.", example: 2 },
                        unmappedItems: { type: "integer", nullable: false, minimum: 0, description: "Mapping error only: total order items without an active matching Project-BSO line, before truncation.", example: 1 },
                        displayedUnmappedItems: { type: "integer", nullable: false, minimum: 0, maximum: 20, description: "Mapping error only: number of rows returned in details.unmappedItems.", example: 1 },
                        truncated: { type: "boolean", nullable: false, description: "True when more affected items exist than the returned display rows.", example: false }
                      }
                    },
                    unmappedItems: {
                      type: "array",
                      example: [{"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050}],
                      nullable: false,
                      minItems: 1,
                      maxItems: 20,
                      description: "Present only for ORDER_BSO_LINE_MAPPING_REQUIRED. Items without an active matching Project-BSO line, in saved display order. Quantity availability has not been checked; do not render these as zero-availability shortage rows. No BC line or staging identifiers are exposed.",
                      items: {
                        type: "object",
                        description: "One order item without an active matching Project-BSO line.",
                        example: {"orderItemId":"11111111-1111-4111-8111-111111111111","productMasterId":"22222222-2222-4222-8222-222222222222","productName":"Example panel","productCode":"EXAMPLE-PANEL","displaySpecification":"Example panel specification","itemCode":null,"lengthMm":3050},
                        nullable: false,
                        required: ["orderItemId", "productMasterId", "productName", "productCode", "displaySpecification", "itemCode", "lengthMm"],
                        properties: {
                          orderItemId: { type: "string", format: "uuid", nullable: false, description: "Local order item ID.", example: "11111111-1111-4111-8111-111111111111" },
                          productMasterId: { type: "string", format: "uuid", nullable: false, description: "Local Product Master ID.", example: "22222222-2222-4222-8222-222222222222" },
                          productName: { type: "string", nullable: false, description: "Product name saved on the order item.", example: "Example panel" },
                          productCode: { type: "string", nullable: false, description: "Product code saved on the order item; display fallback when itemCode is null.", example: "EXAMPLE-PANEL" },
                          displaySpecification: { type: "string", nullable: true, description: "Saved product specification, or null when unavailable.", example: "Example panel specification" },
                          itemCode: { type: "string", nullable: true, description: "Saved item code, or null when unavailable.", example: null },
                          lengthMm: { type: "integer", nullable: true, description: "Requested panel length in millimeters; null for accessory items.", example: 3050 }
                        }
                      }
                    },
                    insufficientItems: {
                      type: "array",
                      nullable: false,
                      description: "Present only for ORDER_BSO_QUANTITY_INSUFFICIENT. Up to 20 items in saved display order. Display PC fields to customers.",
                      example: [{"orderItemId":"019fef1c-b214-7e51-8e42-a21f68ee2010","productMasterId":"d56d3b4c-f0f5-4301-81f4-43eec93c62a1","productName":"JGP Panel 100mm","productCode":"PANEL-100","displaySpecification":"100 x 64 x 7 x 3000 mm","itemCode":"PS10064073000N00","lengthMm":3000,"requestedPcs":40,"availablePcs":25,"shortagePcs":15,"uom2ndCode":"PC","requestedQuantity":80,"availableQuantity":50,"shortageQuantity":30,"uomCode":"M2"}],
                      maxItems: 20,
                      items: {
                        type: "object",
                        nullable: false,
                        description: "One order item whose requested quantity exceeds available BSO quantity.",
                        example: {"orderItemId":"019fef1c-b214-7e51-8e42-a21f68ee2010","productMasterId":"d56d3b4c-f0f5-4301-81f4-43eec93c62a1","productName":"JGP Panel 100mm","productCode":"PANEL-100","displaySpecification":"100 x 64 x 7 x 3000 mm","itemCode":"PS10064073000N00","lengthMm":3000,"requestedPcs":40,"availablePcs":25,"shortagePcs":15,"uom2ndCode":"PC","requestedQuantity":80,"availableQuantity":50,"shortageQuantity":30,"uomCode":"M2"},
                        properties: {
                          orderItemId: { type: "string", nullable: false, description: "Local order item ID.", format: "uuid", example: "019fef1c-b214-7e51-8e42-a21f68ee2010" },
                          productMasterId: { type: "string", nullable: false, description: "Local Product Master ID.", format: "uuid", example: "d56d3b4c-f0f5-4301-81f4-43eec93c62a1" },
                          productName: { type: "string", nullable: false, description: "Product name saved on the order item.", example: "JGP Panel 100mm" },
                          productCode: { type: "string", nullable: false, description: "Saved product code; display fallback when itemCode is null.", example: "PANEL-100" },
                          displaySpecification: { type: "string", description: "Saved product specification, or null when unavailable.", nullable: true, example: "100 x 64 x 7 x 3000 mm" },
                          itemCode: { type: "string", description: "Saved item code, or null when unavailable.", nullable: true, example: "PS10064073000N00" },
                          lengthMm: { type: "integer", description: "Requested panel length in millimeters; null for accessories.", nullable: true, example: 3000 },
                          requestedPcs: { type: "number", nullable: false, description: "Requested quantity in pieces (PC) for customer-facing display.", example: 40 },
                          availablePcs: { type: "number", nullable: false, description: "Available whole-piece quantity (PC) across matching BSO lines.", example: 25 },
                          shortagePcs: { type: "number", nullable: false, description: "Missing quantity in pieces (PC) needed to fulfill this item.", example: 15 },
                          uom2ndCode: { type: "string", nullable: false, description: "Secondary unit of measure for piece quantities; normally PC.", example: "PC" },
                          requestedQuantity: { type: "number", nullable: false, description: "Requested quantity converted to the BSO primary unit of measure.", example: 80 },
                          availableQuantity: { type: "number", nullable: false, description: "Available quantity across matching BSO lines in the BSO primary unit of measure.", example: 50 },
                          shortageQuantity: { type: "number", nullable: false, description: "Missing quantity in the BSO primary unit of measure.", example: 30 },
                          uomCode: { type: "string", nullable: false, description: "BSO primary unit of measure for the quantity fields, for example M2.", example: "M2" }
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "BSO Line Mapping Required": {
                summary: "Mapping must be synchronized before quantity can be checked",
                value: {
                  message: "Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.",
                  code: "ORDER_BSO_LINE_MAPPING_REQUIRED",
                  details: {
                    summary: { totalItems: 2, unmappedItems: 1, displayedUnmappedItems: 1, truncated: false },
                    unmappedItems: [
                      {
                        orderItemId: "11111111-1111-4111-8111-111111111111",
                        productMasterId: "22222222-2222-4222-8222-222222222222",
                        productName: "Example panel",
                        productCode: "EXAMPLE-PANEL",
                        displaySpecification: "Example panel specification",
                        itemCode: null,
                        lengthMm: 3050
                      }
                    ]
                  }
                }
              },
              "BSO Quantity Shortage": {
                value: {
                  message: "Some order quantities exceed available BSO quantity.",
                  code: "ORDER_BSO_QUANTITY_INSUFFICIENT",
                  details: {
                    summary: { totalItems: 12, fulfilledItems: 10, insufficientItems: 2, displayedInsufficientItems: 2, truncated: false },
                    insufficientItems: [
                      {
                        orderItemId: "019fef1c-b214-7e51-8e42-a21f68ee2010",
                        productMasterId: "d56d3b4c-f0f5-4301-81f4-43eec93c62a1",
                        productName: "JGP Panel 100mm",
                        productCode: "PANEL-100",
                        displaySpecification: "100 x 64 x 7 x 3000 mm",
                        itemCode: "PS10064073000N00",
                        lengthMm: 3000,
                        requestedPcs: 40,
                        availablePcs: 25,
                        shortagePcs: 15,
                        uom2ndCode: "PC",
                        requestedQuantity: 80,
                        availableQuantity: 50,
                        shortageQuantity: 30,
                        uomCode: "M2"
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
      #swagger.responses[503] = {
        description: 'Business Central BSO status or availability check is temporarily unavailable. No SO staging outbox is created.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Unable to verify BSO status from Business Central. Please try again.","code":"ORDER_BSO_STATUS_CHECK_FAILED","details":{"retryable":true}},
              properties: {
                message: {
                  type: "string",
                  description: "User-facing result or validation message.",
                  nullable: false,
                  example: "Unable to verify BSO availability from Business Central. Please try again."
                },
                code: {
                  type: "string",
                  description: "Machine-readable error identifier. Existing business error codes remain supported.",
                  nullable: false,
                  example: "ORDER_BSO_STATUS_CHECK_FAILED"
                },
                details: {
                  type: "object",
                  description: "Structured information for this error; fields depend on the returned code.",
                  example: {"retryable":true},
                  nullable: true,
                  properties: {
                    retryable: { type: "boolean", nullable: false, description: "True when confirmation can be retried after the temporary check failure; this does not retry a staging job.", example: true }
                  }
                }
              }
            },
            examples: {
              "BC BSO Status Check Failed": {
                summary: "Confirm is blocked because BC BSO status cannot be verified",
                value: {
                  message: "Unable to verify BSO status from Business Central. Please try again.",
                  code: "ORDER_BSO_STATUS_CHECK_FAILED",
                  details: { retryable: true }
                }
              },
              "BC Availability Check Failed": {
                summary: "Confirm is blocked because BC availability cannot be verified",
                value: {
                  message: "Unable to verify BSO availability from Business Central. Please try again.",
                  code: "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
                  details: { retryable: true }
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive

    const result = await adminApprovalUseCase.execute({
      orderId: req.params.orderId,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      activeProjectId: userActive.activeProjectId,
      customerId: userActive.CustomerId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t((result as any).isBcProcessing
        ? 'OrderConfirmationProcessing'
        : 'OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:orderId/mark-on-delivery
   */
  async handleMarkOnDelivery(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Mark order as on delivery'
      #swagger.description = 'Deprecated. Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04). Kept for legacy rollback.'
      #swagger.deprecated = true
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = { in: 'path', type: 'integer', required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["deliveryOrderFileId"],
              properties: {
                deliveryOrderFileId: {
                  type: "string",
                  format: "uuid",
                  description: "Delivery Order file ID",
                  example: "01942b3a-6666-7def-8abc-fileidxxxx"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order status updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "Order ID", example: 123 },
                    orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" },
                    status: { type: "string", enum: ["on_delivery"], example: "on_delivery" }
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

    const result = await markOnDeliveryUseCase.execute({
      orderId: req.params.orderId,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      activeProjectId: userActive.activeProjectId,
      customerId: userActive.CustomerId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:orderId/mark-delivered
   */
  async handleMarkDelivered(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Mark order as delivered'
      #swagger.description = 'Deprecated. Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04). Kept for legacy rollback.'
      #swagger.deprecated = true
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = { in: 'path', type: 'integer', required: true, description: 'Order ID', example: 123 }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["proofOfDeliveryFileId", "actualDeliveryDate"],
              properties: {
                proofOfDeliveryFileId: {
                  type: "string",
                  format: "uuid",
                  description: "Proof of Delivery file ID",
                  example: "01942b3a-7777-7def-8abc-fileidxxxx"
                },
                actualDeliveryDate: {
                  type: "string",
                  format: "date-time",
                  description: "Actual delivery timestamp",
                  example: "2026-02-10T10:00:00Z"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Order status updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Order updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "integer", description: "Order ID", example: 123 },
                    orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" },
                    status: { type: "string", enum: ["delivered"], example: "delivered" }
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

    const result = await markDeliveredUseCase.execute({
      orderId: req.params.orderId,
      roleId: userActive.RoleId,
      userId: userActive.id,
      actorRole: userActive.roleName,
      activeProjectId: userActive.activeProjectId,
      customerId: userActive.CustomerId,
      data: req.body,
    })

    res.status(200).json({
      message: langHelper.t('OrderUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * List available products for order (filtered by project whitelist)
   */
  async handleListAvailableProducts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'List available products for order'
      #swagger.description = 'Retrieves a list of products that are allowed for the requested project. BSO-sourced allowed products are returned only when they still have at least one active Project-BSO line mapping. Access is available for create/edit order permissions, including order.order.create, order.order.create_any, order.order.update_any, order.order.update_own, and order.order.update_project. Internal users must provide ProjectId explicitly. External users must provide ProjectId matching their active project context. When fulfillmentMethod=SELF_COLLECTION, the list is restricted to allowed products that have self collection enabled.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['ProjectId'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        format: 'uuid',
        required: true,
        description: 'Project ID used to resolve allowed products. External users must use their active project ID.',
        example: '62f9f31b-850a-4f47-84b5-12b7f0c0bd11'
      }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        description: 'Search by product code or name',
        example: 'Panel'
      }
      #swagger.parameters['category'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['PANEL', 'ACCESSORY'],
        description: 'Filter by product category',
        example: 'PANEL'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['DRAFT', 'PUBLISHED', 'INACTIVE'],
        description: 'Filter by product status (default: PUBLISHED)',
        example: 'PUBLISHED'
      }
      #swagger.parameters['fulfillmentMethod'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['DELIVERY', 'SELF_COLLECTION'],
        description: 'Filter available products by target fulfillment method. SELF_COLLECTION only returns allowed products with self collection enabled.',
        example: 'SELF_COLLECTION'
      }
      
      #swagger.responses[200] = {
        description: 'Available products retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Data retrieved successfully","data":{"count":25,"records":[{"id":"1a75a8f3-f37c-4e4f-8d76-15bc3b8ab39d","code":"PX1006407600xxxxW30","name":"Panel PX 100mm","category":"PANEL","panelType":"XS","thicknessMm":100,"diameterMm":64,"hollowCount":7,"widthMm":600,"wireType":"WIRED","wiredCode":"30","dryWeightPerM2":12.5,"lengthStepMm":50,"minLengthMm":500,"maxLengthMm":3300,"availableLengths":[3000,3500,4000],"displaySpecification":"100 x 64 x 7 x 600 mm (W30)","unitOfMeasure":"PC","unitWeightKg":2.5,"status":"PUBLISHED","notes":"Use for facade installation","ImageUpload":{"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},"createdAt":"2026-10-18T01:00:00Z","updatedAt":"2026-10-18T01:00:00Z"}],"page":1}},
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Paginated products available to this project.",
                  example: {"count":25,"records":[{"id":"1a75a8f3-f37c-4e4f-8d76-15bc3b8ab39d","code":"PX1006407600xxxxW30","name":"Panel PX 100mm","category":"PANEL","panelType":"XS","thicknessMm":100,"diameterMm":64,"hollowCount":7,"widthMm":600,"wireType":"WIRED","wiredCode":"30","dryWeightPerM2":12.5,"lengthStepMm":50,"minLengthMm":500,"maxLengthMm":3300,"availableLengths":[3000,3500,4000],"displaySpecification":"100 x 64 x 7 x 600 mm (W30)","unitOfMeasure":"PC","unitWeightKg":2.5,"status":"PUBLISHED","notes":"Use for facade installation","ImageUpload":{"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},"createdAt":"2026-10-18T01:00:00Z","updatedAt":"2026-10-18T01:00:00Z"}],"page":1},
                  properties: {
                    count: { type: "integer", nullable: false, example: 25, description: "Total available products" },
                    records: {
                      type: "array",
                      nullable: false,
                      description: "Available products for the requested project and filters.",
                      example: [{"id":"1a75a8f3-f37c-4e4f-8d76-15bc3b8ab39d","code":"PX1006407600xxxxW30","name":"Panel PX 100mm","category":"PANEL","panelType":"XS","thicknessMm":100,"diameterMm":64,"hollowCount":7,"widthMm":600,"wireType":"WIRED","wiredCode":"30","dryWeightPerM2":12.5,"lengthStepMm":50,"minLengthMm":500,"maxLengthMm":3300,"availableLengths":[3000,3500,4000],"displaySpecification":"100 x 64 x 7 x 600 mm (W30)","unitOfMeasure":"PC","unitWeightKg":2.5,"status":"PUBLISHED","notes":"Use for facade installation","ImageUpload":{"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},"createdAt":"2026-10-18T01:00:00Z","updatedAt":"2026-10-18T01:00:00Z"}],
                      items: {
                        type: "object",
                        nullable: false,
                        description: "One eligible product and its current Product Master length configuration.",
                        example: {"id":"1a75a8f3-f37c-4e4f-8d76-15bc3b8ab39d","code":"PX1006407600xxxxW30","name":"Panel PX 100mm","category":"PANEL","panelType":"XS","thicknessMm":100,"diameterMm":64,"hollowCount":7,"widthMm":600,"wireType":"WIRED","wiredCode":"30","dryWeightPerM2":12.5,"lengthStepMm":50,"minLengthMm":500,"maxLengthMm":3300,"availableLengths":[3000,3500,4000],"displaySpecification":"100 x 64 x 7 x 600 mm (W30)","unitOfMeasure":"PC","unitWeightKg":2.5,"status":"PUBLISHED","notes":"Use for facade installation","ImageUpload":{"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},"createdAt":"2026-10-18T01:00:00Z","updatedAt":"2026-10-18T01:00:00Z"},
                        properties: {
                          id: { type: "string", nullable: false, format: "uuid", example: "1a75a8f3-f37c-4e4f-8d76-15bc3b8ab39d", description: "Product Master ID" },
                          code: { type: "string", nullable: false, example: "PX1006407600xxxxW30", description: "Product Code" },
                          name: { type: "string", nullable: false, example: "Panel PX 100mm", description: "Product Name" },
                          category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                          panelType: { type: "string", nullable: true, enum: ['XS', 'XS_WATERPROOF', 'XS_L_SHAPE', 'XS_T_SHAPE', 'X3', 'X3_WATERPROOF', 'X3_L_SHAPE', 'X3_T_SHAPE', 'X2', 'X2_WATERPROOF', 'X2_L_SHAPE', 'X2_T_SHAPE', 'X1', 'X1_WATERPROOF', 'X1_L_SHAPE', 'X1_T_SHAPE', 'UL', 'UL_WATERPROOF', 'UL_L_SHAPE', 'UL_T_SHAPE'], example: "XS", description: "[PANEL] Panel Type" },
                          thicknessMm: { type: "integer", nullable: true, example: 100, description: "[PANEL] Thickness (mm)" },
                          diameterMm: { type: "integer", nullable: true, example: 64, description: "[PANEL] Diameter (mm)" },
                          hollowCount: { type: "integer", nullable: true, example: 7, description: "[PANEL] Hollow Count" },
                          widthMm: { type: "integer", nullable: true, example: 600, description: "[PANEL] Width (mm)" },
                          wireType: { type: "string", nullable: true, enum: ['WIRED', 'NON_WIRE', 'NON_WIRE_V', 'V_SHAPE', 'TWELVE', 'REAR', 'NON_WIRE_V_GROOVE'], example: "WIRED", description: "[PANEL] Wire type" },
                          wiredCode: { type: "string", nullable: true, enum: ['00', '30', '45', '54', '60'], example: "30", description: "[PANEL] Wire code (00 for non-wire)" },
                          dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "[PANEL] Dry Weight (kg/m2)" },
                          lengthStepMm: { type: "integer", nullable: true, example: 50, description: "[PANEL] Product Master length increment in mm, starting at minLengthMm. Numeric order input must satisfy (lengthMm - minLengthMm) % lengthStepMm = 0; BC-imported products default to 50." },
                          minLengthMm: { type: "integer", nullable: true, example: 500, description: "[PANEL] Product Master minimum order length in mm, inclusive; origin for lengthStepMm validation." },
                          maxLengthMm: { type: "integer", nullable: true, example: 3300, description: "[PANEL] Product Master maximum order length in mm, inclusive; the existing technical ceiling also applies." },
                          availableLengths: { type: "array", nullable: false, items: { type: "integer", nullable: false, description: "One active synchronized BSO length in millimeters; not a create/update whitelist.", example: 1 }, example: [3000, 3500, 4000], description: "[PANEL] Active Project-BSO mapping lengths in millimeters, retained for compatibility. Not a numeric-input whitelist: create/update use product min/max/step, and BSO line mapping is validated only at admin confirm. Empty for accessories." },
                          displaySpecification: { type: "string", nullable: true, example: "100 x 64 x 7 x 600 mm (W30)", description: "Display Specification" },
                          unitOfMeasure: { type: "string", nullable: true, example: "PC", description: "Unit of measure" },
                          unitWeightKg: { type: "number", nullable: true, example: 2.5, description: "[ACCESSORY] Unit Weight (kg)" },
                          status: { type: "string", nullable: false, enum: ["DRAFT", "PUBLISHED", "INACTIVE"], example: "PUBLISHED", description: "Product Status" },
                          notes: { type: "string", nullable: true, description: "Optional product notes", example: "Use for facade installation" },
                          ImageUpload: {
                            type: "object",
                            example: {"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},
                            nullable: true,
                            description: "Product image upload (public)",
                            properties: {
                              id: { type: "string", nullable: false, format: "uuid", description: "Upload ID", example: "654fc79c-28b6-4111-8113-715ff67d83a9" },
                              objectKey: { type: "string", nullable: false, description: "Storage object key", example: "permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg" },
                              isPublic: { type: "boolean", nullable: false, description: "Public file flag", example: true },
                              originalName: { type: "string", nullable: false, description: "Original file name", example: "product-image.jpg" },
                              url: { type: "string", nullable: false, format: "uri", description: "Public URL", example: "https://storage.googleapis.com/joe-green/permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg" }
                            }
                          },
                          createdAt: { type: "string", nullable: false, example: "2026-10-18T01:00:00Z", format: "date-time", description: "Creation Timestamp" },
                          updatedAt: { type: "string", example: "2026-10-18T01:00:00Z", format: "date-time", nullable: true, description: "Last Update Timestamp" }
                        }
                      }
                    },
                    page: { type: "integer", nullable: false, example: 1, description: "Current Page" },
                    pageSize: { type: "integer", nullable: false, example: 10, description: "Items per Page" },
                    pageNum: { type: "integer", nullable: false, example: 3, description: "Total Pages" }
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
    const result = await listAvailableProductsUseCase.execute({
      query: req.query,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
    })
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * GET /orders - List orders with pagination and filters
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'List orders'
      #swagger.description = 'Lists orders with pagination, search, and filters. Each row includes backend-calculated action permissions so FE can decide whether to show Edit, Review, Cancel, or Allow Customer Edit actions without duplicating business rules.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by order code or customer PO number',
        example: 'CODEZERO/2026/05'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: [
          "order_created",
          "order_rejected_by_customer",
          "order_sent",
          "order_rejected_by_admin",
          "order_confirmed",
          "order_cancelled",
          "on_delivery",
          "delivered"
        ],
        description: 'Filter by order status (on_delivery/delivered are legacy)',
        example: 'order_created'
      }
      #swagger.parameters['fulfillmentMethod'] = {
        in: 'query',
        type: 'string',
        enum: ['DELIVERY', 'SELF_COLLECTION'],
        description: 'Filter by fulfillment method',
        example: 'SELF_COLLECTION'
      }
      #swagger.parameters['ProjectId'] = {
        in: 'query',
        type: 'string',
        format: 'uuid',
        description: 'Filter by project ID (admin only)',
        example: '01942b3a-4444-7def-8abc-projectidxx'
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
        example: 'projectName'
      }
      #swagger.parameters['sortOrder'] = {
        in: 'query',
        type: 'string',
        nullable: false,
        enum: ['ASC', 'DESC'],
        description: 'Sort direction',
        example: 'ASC'
      }

      #swagger.responses[200] = {
        description: 'Orders retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total orders", example: 2 },
                    records: {
                      type: "array",
                      description: "Order list",
                      items: {
                        type: "object",
                        description: "Order summary",
                        properties: {
                          id: { type: "integer", example: 123, description: "Order ID" },
                          orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" },
                          fulfillmentMethod: {
                            type: "string",
                            enum: ["DELIVERY", "SELF_COLLECTION"],
                            description: "Order fulfillment method",
                            example: "DELIVERY"
                          },
                          customerPoNumber: {
                            type: "string",
                            nullable: true,
                            maxLength: 35,
                            description: "Stored final customer PO, including environment/ID suffix for feature-created orders. Legacy references remain unchanged; null when no PO.",
                            example: "PO-2026-001-PID00003F"
                          },
                          ProjectId: {
                            type: "string",
                            format: "uuid",
                            description: "Project ID",
                            example: "01942b3a-4444-7def-8abc-projectidxx"
                          },
                          TruckId: {
                            type: "string",
                            format: "uuid",
                            nullable: true,
                            description: "Truck ID (nullable for self-collection)",
                            example: "01942b3a-1111-7def-8abc-truckidxxx"
                          },
                          truckCount: {
                            type: "integer",
                            nullable: true,
                            description: "Number of trucks for this order (nullable for self-collection)",
                            example: 2
                          },
                          CreatedByAccountId: {
                            type: "string",
                            format: "uuid",
                            description: "Order creator account ID",
                            example: "01942b3a-5555-7def-8abc-accountidxx"
                          },
                          status: {
                            type: "string",
                            enum: [
                              "order_created",
                              "order_rejected_by_customer",
                              "order_sent",
                              "order_rejected_by_admin",
                              "order_confirmed",
                              "order_cancelled",
                              "on_delivery",
                              "delivered"
                            ],
                            description: "Order status (on_delivery/delivered are legacy)",
                            example: "order_created"
                          },
                          isFulfilled: {
                            type: "boolean",
                            nullable: false,
                            description: "Compatibility fulfillment flag. Fulfillment is handled outside the order backend, so this value is kept true for existing readers.",
                            example: true
                          },
                          isCustomerEditAllowed: {
                            type: "boolean",
                            description: "Single-use flag indicating a confirmed order has been unlocked by admin for customer edit",
                            example: false
                          },
                          createdAt: {
                            type: "string",
                            format: "date-time",
                            description: "Order creation timestamp",
                            example: "2026-01-20T10:15:00Z"
                          },
                          deliveryStartDate: {
                            type: "string",
                            format: "date",
                            description: "Requested delivery start date",
                            example: "2026-02-01"
                          },
                          deliveryEndDate: {
                            type: "string",
                            format: "date",
                            description: "Requested delivery end date",
                            example: "2026-02-05"
                          },
                          truckSize: {
                            type: "string",
                            enum: ["STANDARD", "MEDIUM", "LARGE"],
                            nullable: true,
                            description: "Truck size snapshot stored on the order at save time (nullable for self-collection)",
                            example: "STANDARD"
                          },
                          truckMaxLoadTon: {
                            type: "number",
                            nullable: true,
                            description: "Truck max load snapshot in tons stored on the order at save time (nullable for self-collection)",
                            example: 10
                          },
                          truckBelowToleranceTon: {
                            type: "number",
                            nullable: true,
                            description: "Truck lower tolerance snapshot in tons stored on the order at save time (nullable for self-collection)",
                            example: 5
                          },
                          truckAboveToleranceTon: {
                            type: "number",
                            nullable: true,
                            description: "Truck upper tolerance snapshot in tons stored on the order at save time (nullable for self-collection)",
                            example: 3
                          },
                          Project: {
                            type: "object",
                            nullable: true,
                            description: "Project summary",
                            properties: {
                              id: { type: "string", format: "uuid", description: "Project ID", example: "01942b3a-4444-7def-8abc-projectidxx" },
                              code: { type: "string", description: "Project code", example: "CODEZERO" },
                              name: { type: "string", description: "Project name", example: "Project Alpha" },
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
                          },
                          permissions: {
                            type: "object",
                            description: "Action permissions for current user",
                            properties: {
                              canEdit: { type: "boolean", nullable: false, description: "Edit access under existing RBAC/project/status rules. Always false for customer full edit of confirmed SOs, including old allowances. False for cancelled SOs, BC processing or completed Project BSO. Internal confirmed edit is limited to allowed header fields.", example: true },
                              canAllowCustomerEdit: { type: "boolean", nullable: false, description: "Existing button visibility: action permission, confirmed status, no open allowance and orderable Project BSO. Does not promise action success: confirmed clicks reject with OrderNotEditable under the current policy.", example: false },
                              canCancel: { type: "boolean", nullable: false, description: "Existing button visibility for internal actors with cancel permission, non-cancelled SO and no BC processing. Action-time confirmed/history/allocation guards can still reject cancellation.", example: false },
                              canReview: { type: "boolean", description: "True when the current user can approve/reject this order in the current workflow step. False while Business Central SO staging is processing.", example: false },
                              canMarkOnDelivery: { type: "boolean", description: "Legacy: user can mark order as on delivery", example: false },
                              canMarkDelivered: { type: "boolean", description: "Legacy: user can mark order as delivered", example: false }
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

    const result = await listOrdersUseCase.execute({
      query: req.query,
      roleId: userActive.RoleId,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      userId: userActive.id,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * GET /orders/:id - Get single order with details
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Get order detail'
      #swagger.description = 'Retrieves one order with items, project/customer summary, truck snapshots, and action permissions. Includes nullable orderCreationMode (COMBINE/REPEAT/SPLIT) and deliveryPeriod (DAY/WEEK/MONTH) metadata. Legacy rows have null metadata. SELF_COLLECTION has both null; changes to delivery dates can clear an incompatible period. SPLIT describes the creation choice of this independent order, not a split-group link or an instruction to split again. REPEAT quantities are saved totals; metadata must not be used to multiply quantities on edit or to infer original per-load quantities after manual edits. Includes editable customerPoBase, readonly customerPoSuffix, and stored final customerPoNumber. Legacy null PO base/suffix must not be inferred from the final reference. permissions.canEditBcRelevantFields applies to internal/external users and is false when canEdit is false, status is order_confirmed, or any historical SO staging outbox exists. permissions.canEditTruckFields is a required detail-only boolean: canEdit AND status is not order_confirmed; it controls TruckId/truckCount independently of BC history. Includes final BC Sales Order number when available; technical outbox status remains internal-only and detailed staging rows remain in Log Center.'
      // Detail field-control contract: customer confirmed canEdit is false, including old allowances. Internal confirmed edits preserve saved technical snapshots; only allowed headers change. No planned/remaining quantities are exposed in shared Items. Allow/Cancel flags retain existing visibility; their actions enforce guards.
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'integer',
        nullable: false,
        description: 'Order ID',
        example: 123
      }

      #swagger.responses[200] = {
        description: 'Order retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              description: "Response envelope for this order operation.",
              example: {"message":"Data retrieved successfully","data":{"customerPoBase":"PO-2026-001","customerPoSuffix":"PID00003F","permissions":{"canEdit":true,"canEditBcRelevantFields":true,"canEditTruckFields":true,"canAllowCustomerEdit":false,"canCancel":false,"canReview":false,"canMarkOnDelivery":false,"canMarkDelivered":false},"id":123,"orderCode":"CODEZERO/2026/05/000001","fulfillmentMethod":"DELIVERY","orderCreationMode":"REPEAT","deliveryPeriod":"WEEK"}},
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Order detail, saved items, and action permissions.",
                  example: {"customerPoBase":"PO-2026-001","customerPoSuffix":"PID00003F","permissions":{"canEdit":true,"canEditBcRelevantFields":true,"canEditTruckFields":true,"canAllowCustomerEdit":false,"canCancel":false,"canReview":false,"canMarkOnDelivery":false,"canMarkDelivered":false},"id":123,"orderCode":"CODEZERO/2026/05/000001","fulfillmentMethod":"DELIVERY","orderCreationMode":"REPEAT","deliveryPeriod":"WEEK"},
                  required: ["customerPoBase", "customerPoSuffix", "orderCreationMode", "deliveryPeriod", "permissions"],
                  properties: {
                    id: { type: "integer", nullable: false, description: "Order ID", example: 123 },
                    orderCode: { type: "string", nullable: false, description: "Order code", example: "CODEZERO/2026/05/000001" },
                    orderCreationMode: {
                      type: "string",
                      nullable: true,
                      enum: ["COMBINE", "REPEAT", "SPLIT"],
                      description: "Stored delivery creation selection, not an edit command. Null for legacy orders and SELF_COLLECTION, including after a switch to self collection. Each split result stores SPLIT with its own truckCount of 1; no sibling grouping is implied. Repeat items are final totals and may be manually edited later.",
                      example: "REPEAT"
                    },
                    deliveryPeriod: {
                      type: "string",
                      nullable: true,
                      enum: ["DAY", "WEEK", "MONTH"],
                      description: "Stored delivery period while dates match DAY (same), WEEK (+6 days), or MONTH (+1 clamped calendar month). Null for legacy/omitted selection, SELF_COLLECTION, or after an incompatible date edit. Switching from self collection to delivery does not restore a period.",
                      example: "WEEK"
                    },
                    fulfillmentMethod: {
                      type: "string",
                      nullable: false,
                      enum: ["DELIVERY", "SELF_COLLECTION"],
                      description: "Order fulfillment method",
                      example: "DELIVERY"
                    },
                    ProjectId: {
                      type: "string",
                      nullable: false,
                      format: "uuid",
                      description: "Project ID",
                      example: "62f9f31b-850a-4f47-84b5-12b7f0c0bd11"
                    },
                    TruckId: {
                      type: "string",
                      format: "uuid",
                      nullable: true,
                      description: "Truck ID (nullable for self-collection)",
                      example: "05f18bb2-aa8c-414e-89b3-333a679123d0"
                    },
                    truckCount: {
                      type: "integer",
                      nullable: true,
                      description: "Number of trucks for this order (nullable for self-collection)",
                      example: 2
                    },
                    CreatedByAccountId: {
                      type: "string",
                      nullable: false,
                      format: "uuid",
                      description: "Order creator account ID",
                      example: "5c7f9d7c-6fc5-46d3-8d99-2b0232028218"
                    },
                    status: {
                      type: "string",
                      nullable: false,
                      enum: [
                        "order_created",
                        "order_rejected_by_customer",
                        "order_sent",
                        "order_rejected_by_admin",
                        "order_confirmed",
                        "order_cancelled",
                        "on_delivery",
                        "delivered"
                      ],
                      description: "Order status (on_delivery/delivered are legacy)",
                      example: "order_created"
                    },
                    isFulfilled: {
                      type: "boolean",
                      nullable: false,
                      description: "Compatibility fulfillment flag. Fulfillment is handled outside the order backend, so this value is kept true for existing readers.",
                      example: true
                    },
                    truckSize: {
                      type: "string",
                      enum: ["STANDARD", "MEDIUM", "LARGE"],
                      nullable: true,
                      description: "Truck size snapshot stored on the order at save time (nullable for self-collection)",
                      example: "STANDARD"
                    },
                    truckMaxLoadTon: {
                      type: "number",
                      nullable: true,
                      description: "Truck max load snapshot in tons stored on the order at save time (nullable for self-collection)",
                      example: 10
                    },
                    truckBelowToleranceTon: {
                      type: "number",
                      nullable: true,
                      description: "Truck lower tolerance snapshot in tons stored on the order at save time (nullable for self-collection)",
                      example: 5
                    },
                    truckAboveToleranceTon: {
                      type: "number",
                      nullable: true,
                      description: "Truck upper tolerance snapshot in tons stored on the order at save time (nullable for self-collection)",
                      example: 3
                    },
                    lorryCrane: {
                      type: "boolean",
                      nullable: true,
                      description: "Whether lorry crane is required (nullable for self-collection)",
                      example: false
                    },
                    totalWeightKg: {
                      type: "number",
                      nullable: false,
                      description: "Total calculated order weight in kilograms, recalculated from current order items on create/update",
                      example: 1234.5
                    },
                    deliveryStartDate: {
                      type: "string",
                      nullable: false,
                      format: "date",
                      description: "Requested delivery start date",
                      example: "2026-02-01"
                    },
                    deliveryEndDate: {
                      type: "string",
                      nullable: false,
                      format: "date",
                      description: "Requested delivery end date",
                      example: "2026-02-05"
                    },
                    shippingName: {
                      type: "string",
                      nullable: true,
                      description: "Ship-to contact snapshot (nullable for self-collection)",
                      example: "JABIR SECURITY 8621 8560 / RAY 8491 0154"
                    },
                    shippingCompany: {
                      type: "string",
                      nullable: true,
                      description: "Receiver company name (nullable for self-collection)",
                      example: "PT ABC"
                    },
                    shippingPhone: {
                      type: "string",
                      nullable: true,
                      deprecated: true,
                      description: "Deprecated receiver phone snapshot (nullable for self-collection)",
                      example: "+62812345678"
                    },
                    shippingAddress: {
                      type: "string",
                      nullable: true,
                      description: "Full delivery address (nullable for self-collection)",
                      example: "Jl. Contoh No. 123"
                    },
                    postalCode: {
                      type: "string",
                      nullable: true,
                      description: "Postal code (nullable for self-collection)",
                      example: "12345"
                    },
                    shippingOtherDetails: {
                      type: "string",
                      nullable: true,
                      description: "Additional shipping notes",
                      example: "Gate opens at 08:00"
                    },
                    customerPoBase: {
                      type: "string",
                      nullable: true,
                      maxLength: 25,
                      description: "PO base, editable only under general/BC permissions and with a saved suffix. Legacy orders without a suffix keep their PO readonly; omit base on legacy edits. Null when no base or the order is legacy. Do not infer a base by splitting legacy customerPoNumber.",
                      example: "PO-2026-001"
                    },
                    customerPoSuffix: {
                      type: "string",
                      nullable: true,
                      minLength: 9,
                      maxLength: 9,
                      pattern: "^(DID|DMY|DSG|SID|SMY|SSG|PID|PMY|PSG)[0-9A-Z]{6}$",
                      readOnly: true,
                      description: "Immutable server-owned environment code plus six-character base36 order ID. Present even when the base is blank for feature-created orders; null for unadopted legacy rows.",
                      example: "PID00003F"
                    },
                    customerPoNumber: {
                      type: "string",
                      nullable: true,
                      maxLength: 35,
                      readOnly: true,
                      description: "Stored final PO shown to users and retained locally; transmission to BC is deferred. Null when no PO; legacy references remain unchanged. Never submit this field as an editable base.",
                      example: "PO-2026-001-PID00003F"
                    },
                    deliveryOrderFileId: {
                      type: "string",
                      format: "uuid",
                      nullable: true,
                      description: "Delivery Order file ID",
                      example: "142ff06c-5cc9-454d-837f-84aaa0fdf6e7"
                    },
                    proofOfDeliveryFileId: {
                      type: "string",
                      format: "uuid",
                      nullable: true,
                      description: "Proof of Delivery file ID",
                      example: "22689c11-bf8c-4da1-8961-df3d1d33d11e"
                    },
                    rejectNote: {
                      type: "string",
                      nullable: true,
                      description: "Latest rejection note",
                      example: "Price mismatch, please revise"
                    },
                    DeliveryOrderFile: {
                      type: "object",
                      example: {"id":"142ff06c-5cc9-454d-837f-84aaa0fdf6e7","objectKey":"permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/do/fc11091d-1205-4227-8d5b-032f3d9bbd43.pdf","originalName":"delivery-order.pdf"},
                      nullable: true,
                      description: "Delivery Order file metadata",
                      properties: {
                        id: { type: "string", nullable: false, format: "uuid", description: "Upload ID", example: "142ff06c-5cc9-454d-837f-84aaa0fdf6e7" },
                        objectKey: { type: "string", nullable: false, description: "Object path in storage", example: "permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/do/fc11091d-1205-4227-8d5b-032f3d9bbd43.pdf" },
                        originalName: { type: "string", nullable: false, description: "Original filename", example: "delivery-order.pdf" },
                        isPublic: { type: "boolean", nullable: false, description: "Public access flag", example: false },
                        url: { type: "string", nullable: false, format: "uri", description: "Resolved access URL", example: "https://storage.googleapis.com/joe-green/permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/do/fc11091d-1205-4227-8d5b-032f3d9bbd43.pdf" }
                      }
                    },
                    ProofOfDeliveryFile: {
                      type: "object",
                      example: {"id":"22689c11-bf8c-4da1-8961-df3d1d33d11e","objectKey":"permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/pod/066d0338-bcbb-4edf-8198-d6029d3e37a0.jpg","originalName":"pod.jpg"},
                      nullable: true,
                      description: "Proof of Delivery file metadata",
                      properties: {
                        id: { type: "string", nullable: false, format: "uuid", description: "Upload ID", example: "22689c11-bf8c-4da1-8961-df3d1d33d11e" },
                        objectKey: { type: "string", nullable: false, description: "Object path in storage", example: "permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/pod/066d0338-bcbb-4edf-8198-d6029d3e37a0.jpg" },
                        originalName: { type: "string", nullable: false, description: "Original filename", example: "pod.jpg" },
                        isPublic: { type: "boolean", nullable: false, description: "Public access flag", example: false },
                        url: { type: "string", nullable: false, format: "uri", description: "Resolved access URL", example: "https://storage.googleapis.com/joe-green/permanent/orders/97e7aca6-995a-4bf9-8507-087699f104c0/pod/066d0338-bcbb-4edf-8198-d6029d3e37a0.jpg" }
                      }
                    },
                    proofOfDeliveryDate: {
                      type: "string",
                      format: "date-time",
                      nullable: true,
                      description: "POD uploaded/confirmed timestamp",
                      example: "2026-02-10T09:00:00Z"
                    },
                    actualDeliveryDate: {
                      type: "string",
                      format: "date-time",
                      nullable: true,
                      description: "Actual delivery timestamp",
                      example: "2026-02-10T10:00:00Z"
                    },
                    createdAt: {
                      type: "string",
                      nullable: false,
                      format: "date-time",
                      description: "Order creation timestamp",
                      example: "2026-01-20T10:15:00Z"
                    },
                    updatedAt: {
                      type: "string",
                      format: "date-time",
                      nullable: true,
                      description: "Last update timestamp",
                      example: "2026-01-21T11:00:00Z"
                    },
                    bcSalesOrderNo: {
                      type: "string",
                      nullable: true,
                      description: "Final Business Central Sales Order number after SO staging succeeds. Null when BC has not created the SO yet.",
                      example: "SO-JGP26-00001"
                    },
                    BcSoStaging: {
                      type: "object",
                      example: {"id":1001,"status":"FAILED","attemptCount":2},
                      nullable: true,
                      description: "Internal-only Business Central SO staging outbox summary for this order. Null for customer users, legacy orders without SO staging history, or users without internal access.",
                      properties: {
                        id: { type: "integer", nullable: false, description: "Local BC integration outbox ID", example: 1001 },
                        status: {
                          type: "string",
                          nullable: false,
                          enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"],
                          description: "Current order-level BC SO staging outbox status",
                          example: "FAILED"
                        },
                        attemptCount: { type: "integer", nullable: false, description: "Number of worker attempts made for this outbox", example: 2 },
                        lastErrorCode: { type: "string", nullable: true, description: "Last sanitized machine-readable error code from SO staging push", example: "BC_SO_STAGING_POST_FAILED" },
                        lastErrorMessage: { type: "string", nullable: true, description: "Last sanitized error message from SO staging push", example: "BC rejected one staging line because item number is invalid." },
                        bcDocumentNo: { type: "string", nullable: true, description: "Business Central Sales Order number if BC returns it after processing staging", example: "SO-JGP26-00001" },
                        bcEntryNo: { type: "string", nullable: true, description: "Business Central entry/reference number if returned by BC integration", example: "100045" },
                        processedAt: { type: "string", format: "date-time", nullable: true, description: "Timestamp when the SO staging outbox reached a terminal processed state", example: "2026-07-15T10:30:00Z" },
                        createdAt: { type: "string", format: "date-time", nullable: false, description: "Outbox creation timestamp", example: "2026-07-15T10:00:00Z" },
                        updatedAt: { type: "string", format: "date-time", nullable: true, description: "Outbox last update timestamp", example: "2026-07-15T10:30:00Z" }
                      }
                    },
                    Items: {
                      type: "array",
                      nullable: false,
                      example: [{"id":"479e901a-89a8-4a97-8c3d-9cac171dc006","OrderId":123,"ProductMasterId":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","snapProductCode":"PX1006407600XXXXW30","snapProductName":"Panel PX 100mm","snapDescription":"Optional product description","snapDisplaySpecification":"100 x 64 x 7 x 600 mm (W30)","category":"PANEL","snapWidthMm":600,"snapDryWeightPerM2":44.2,"lengthMm":3000,"snapUnitOfMeasure":"PC","snapUnitWeightKg":0.5,"quantity":10,"displayOrder":1,"qtyOut":10,"fulfillmentStatus":"FULFILLED","totalWeightKg":795.6,"ItemId":"4e6dd6e2-de40-4255-8d83-85ea0b98906f","itemCode":"PS10064076003000N00","createdAt":"2026-01-20T10:15:00Z","updatedAt":"2026-01-21T11:00:00Z","ProductMaster":{"id":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","name":"Panel PX 100mm","description":"Optional product description","minLengthMm":1000,"maxLengthMm":6000,"lengthStepMm":100}}],
                      description: "Order items",
                      items: {
                        type: "object",
                        nullable: false,
                        example: {"id":"479e901a-89a8-4a97-8c3d-9cac171dc006","OrderId":123,"ProductMasterId":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","snapProductCode":"PX1006407600XXXXW30","snapProductName":"Panel PX 100mm","snapDescription":"Optional product description","snapDisplaySpecification":"100 x 64 x 7 x 600 mm (W30)","category":"PANEL","snapWidthMm":600,"snapDryWeightPerM2":44.2,"lengthMm":3000,"snapUnitOfMeasure":"PC","snapUnitWeightKg":0.5,"quantity":10,"displayOrder":1,"qtyOut":10,"fulfillmentStatus":"FULFILLED","totalWeightKg":795.6,"ItemId":"4e6dd6e2-de40-4255-8d83-85ea0b98906f","itemCode":"PS10064076003000N00","createdAt":"2026-01-20T10:15:00Z","updatedAt":"2026-01-21T11:00:00Z","ProductMaster":{"id":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","name":"Panel PX 100mm","description":"Optional product description","minLengthMm":1000,"maxLengthMm":6000,"lengthStepMm":100}},
                        description: "Order item snapshot",
                        properties: {
                          id: { type: "string", format: "uuid", nullable: false, description: "Order item ID. Preserved across edit when itemHash stays the same.", example: "479e901a-89a8-4a97-8c3d-9cac171dc006" },
                          OrderId: { type: "integer", nullable: false, description: "Order ID", example: 123 },
                          ProductMasterId: {
                            type: "string",
                            format: "uuid",
                            nullable: false,
                            description: "Product Master ID",
                            example: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb"
                          },
                          snapProductCode: { type: "string", nullable: false, description: "Product code snapshot", example: "PX1006407600XXXXW30" },
                          snapProductName: { type: "string", nullable: false, description: "Product name snapshot", example: "Panel PX 100mm" },
                          snapDescription: { type: "string", nullable: true, description: "Product description snapshot", example: "Optional product description" },
                          snapDisplaySpecification: { type: "string", nullable: true, description: "Display specification snapshot", example: "100 x 64 x 7 x 600 mm (W30)" },
                          category: { type: "string", enum: ["PANEL", "ACCESSORY"], nullable: false, description: "Product category snapshot", example: "PANEL" },
                          snapWidthMm: { type: "integer", nullable: true, description: "Panel width snapshot in millimeters; null for accessory items", example: 600 },
                          snapDryWeightPerM2: { type: "number", nullable: true, description: "Panel dry weight snapshot in kg/m2; null for accessory items", example: 44.2 },
                          lengthMm: { type: "integer", nullable: true, description: "Ordered panel length in millimeters; null for accessory items", example: 3000 },
                          snapUnitOfMeasure: { type: "string", nullable: true, description: "Accessory unit of measure snapshot; null for panel items", example: "PC" },
                          snapUnitWeightKg: { type: "number", nullable: true, description: "Accessory unit weight snapshot in kilograms; null for panel items", example: 0.5 },
                          quantity: { type: "integer", nullable: false, description: "Ordered quantity", example: 10 },
                          displayOrder: { type: "integer", nullable: false, description: "Display order position of item in order detail", example: 1 },
                          qtyOut: { type: "integer", nullable: false, description: "Compatibility fulfilled quantity. Fulfillment is handled outside the order backend, so create/update sets this equal to quantity.", example: 10 },
                          fulfillmentStatus: { type: "string", enum: ["PENDING", "FULFILLED"], nullable: false, description: "Compatibility fulfillment status. Create/update sets this to FULFILLED because actual fulfillment is handled outside the order backend.", example: "FULFILLED" },
                          totalWeightKg: { type: "number", nullable: false, description: "Calculated total item weight in kilograms", example: 795.6 },
                          ItemId: { type: "string", format: "uuid", nullable: true, description: "Inventory item ID. Required for confirmed panel items; null is allowed before approval and for accessories.", example: "4e6dd6e2-de40-4255-8d83-85ea0b98906f" },
                          itemCode: { type: "string", nullable: true, description: "Generated item code used for traceability and item binding", example: "PS10064076003000N00" },
                          createdAt: { type: "string", format: "date-time", nullable: false, description: "Item creation timestamp", example: "2026-01-20T10:15:00Z" },
                          updatedAt: { type: "string", format: "date-time", nullable: true, description: "Item update timestamp", example: "2026-01-21T11:00:00Z" },
                          ProductMaster: {
                            type: "object",
                            example: {"id":"48ced3ea-4ab4-4791-8456-f8e5eb47adfb","name":"Panel PX 100mm","description":"Optional product description","minLengthMm":1000,"maxLengthMm":6000,"lengthStepMm":100},
                            nullable: true,
                            description: "Product master detail",
                            properties: {
                              id: { type: "string", nullable: false, format: "uuid", description: "Product Master ID", example: "48ced3ea-4ab4-4791-8456-f8e5eb47adfb" },
                              name: { type: "string", nullable: false, description: "Product name", example: "Panel PX 100mm" },
                              description: { type: "string", nullable: true, description: "Product description", example: "Optional product description" },
                              panelType: { type: "string", nullable: true, enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], description: "Panel type", example: "XS" },
                              thicknessMm: { type: "integer", nullable: true, description: "Panel thickness (mm)", example: 100 },
                              diameterMm: { type: "integer", nullable: true, description: "Hollow diameter (mm)", example: 64 },
                              hollowCount: { type: "integer", nullable: true, description: "Hollow count", example: 7 },
                              widthMm: { type: "integer", nullable: true, description: "Panel width (mm)", example: 600 },
                              wireType: { type: "string", nullable: true, enum: ["WIRED", "NON_WIRE", "NON_WIRE_V", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE_V_GROOVE"], description: "Wire type", example: "WIRED" },
                              wiredCode: { type: "string", nullable: true, enum: ["00", "30", "45", "54", "60"], description: "Wire code (00 for non-wire)", example: "30" },
                              dryWeightPerM2: { type: "number", nullable: true, description: "Dry weight per m2", example: 44.2 },
                              lengthStepMm: { type: "integer", nullable: true, description: "Product Master length increment in mm, starting at minLengthMm. Use for new or changed lengths; unchanged saved legacy lengths retain their range/step eligibility.", example: 100 },
                              minLengthMm: { type: "integer", nullable: true, description: "Product Master minimum length in mm, inclusive; step origin for new or changed panel lengths.", example: 1000 },
                              maxLengthMm: { type: "integer", nullable: true, description: "Product Master maximum length in mm, inclusive, for new or changed panel lengths.", example: 6000 },
                              displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                              unitOfMeasure: { type: "string", nullable: true, description: "Unit of measure", example: "PC" },
                              unitWeightKg: { type: "number", nullable: true, description: "Unit weight (kg)", example: 0.5 },
                              ImageUploadId: { type: "string", format: "uuid", nullable: true, description: "Image upload ID", example: "654fc79c-28b6-4111-8113-715ff67d83a9" },
                              ImageUpload: {
                                type: "object",
                                example: {"id":"654fc79c-28b6-4111-8113-715ff67d83a9","objectKey":"permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg","isPublic":true},
                                nullable: true,
                                description: "Product image upload (public)",
                                properties: {
                                  id: { type: "string", nullable: false, format: "uuid", description: "Upload ID", example: "654fc79c-28b6-4111-8113-715ff67d83a9" },
                                  objectKey: { type: "string", nullable: false, description: "Storage object key", example: "permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg" },
                                  isPublic: { type: "boolean", nullable: false, description: "Public file flag", example: true },
                                  originalName: { type: "string", nullable: false, description: "Original file name", example: "product-image.jpg" },
                                  url: { type: "string", nullable: false, format: "uri", description: "Public URL", example: "https://storage.googleapis.com/joe-green/permanent/products/image/654fc79c-28b6-4111-8113-715ff67d83a9.jpg" }
                                }
                              }
                            }
                          }
                        }
                      }
                    },
                    CreatedByAccount: {
                      type: "object",
                      example: {"id":"5c7f9d7c-6fc5-46d3-8d99-2b0232028218","fullName":"John Doe"},
                      nullable: true,
                      description: "Order creator summary",
                      properties: {
                        id: { type: "string", nullable: false, description: "Identifier of the associated record.", format: "uuid", example: "5c7f9d7c-6fc5-46d3-8d99-2b0232028218" },
                        fullName: { type: "string", nullable: false, description: "Creator full name", example: "John Doe" }
                      }
                    },
                    Project: {
                      type: "object",
                      example: {"id":"62f9f31b-850a-4f47-84b5-12b7f0c0bd11","name":"Project Alpha","code":"CODEZERO"},
                      nullable: true,
                      description: "Project summary",
                      properties: {
                        id: { type: "string", nullable: false, format: "uuid", description: "Project ID", example: "62f9f31b-850a-4f47-84b5-12b7f0c0bd11" },
                        name: { type: "string", nullable: false, description: "Project name", example: "Project Alpha" },
                        code: { type: "string", nullable: false, description: "Project code", example: "CODEZERO" },
                        Customer: {
                          type: "object",
                          example: {"id":"14a81a5e-34a7-4b4e-87b1-ef33e18f12b6","company":"PT Customer","name":"Customer PIC"},
                          nullable: true,
                          description: "Customer summary",
                          properties: {
                            id: { type: "string", nullable: false, format: "uuid", description: "Customer ID", example: "14a81a5e-34a7-4b4e-87b1-ef33e18f12b6" },
                            company: { type: "string", nullable: false, description: "Customer company name", example: "PT Customer" },
                            name: { type: "string", nullable: false, description: "Customer PIC name", example: "Customer PIC" },
                            registrationNumber: { type: "string", nullable: false, description: "Customer registration number", example: "CUST-0001" },
                            businessRegistrationNumber: { type: "string", nullable: true, maxLength: 50, description: "Business Registration No. sourced from BC gstUEN.", example: "202401234H" }
                          }
                        }
                      }
                    },
                    permissions: {
                      type: "object",
                      nullable: false,
                      description: "Action permissions for current user",
                      example: { canEdit: true, canEditBcRelevantFields: true, canEditTruckFields: true, canAllowCustomerEdit: false, canCancel: false, canReview: false, canMarkOnDelivery: false, canMarkDelivered: false },
                      required: ["canEditBcRelevantFields", "canEditTruckFields"],
                      properties: {
                        canEditTruckFields: { type: "boolean", nullable: false, description: "True only when canEdit is true and current status is not order_confirmed. Controls TruckId and truckCount. BC history alone adds no truck lock at other statuses. Not an RBAC permission; BE mutation guards remain authoritative.", example: true },
                        canEditBcRelevantFields: { type: "boolean", nullable: false, description: "True only when canEdit is true, current status is not confirmed and no historical SO staging outbox exists, including failed/cancelled outboxes. Controls BC-relevant changes. Legacy PO without a saved suffix remains readonly even when this flag is true; suffix is always readonly. Other fields retain their normal permissions.", example: true },
                        canEdit: { type: "boolean", nullable: false, description: "Edit access under existing RBAC/project/status rules. Always false for customer full edit of confirmed SOs, including old allowances. False for cancelled SOs, BC processing or completed Project BSO. Internal confirmed edit is limited to allowed header fields.", example: true },
                        canAllowCustomerEdit: { type: "boolean", nullable: false, description: "Existing button visibility: action permission, confirmed status, no open allowance and orderable Project BSO. Does not promise action success: confirmed clicks reject with OrderNotEditable under the current policy.", example: false },
                        canCancel: { type: "boolean", nullable: false, description: "Existing button visibility for internal actors with cancel permission, non-cancelled SO and no BC processing. Action-time confirmed/history/allocation guards can still reject cancellation.", example: false },
                        canReview: { type: "boolean", nullable: false, description: "True when the current user can approve/reject this order in the current workflow step. False while Business Central SO staging is processing.", example: false },
                        canMarkOnDelivery: { type: "boolean", nullable: false, description: "Legacy: user can mark order as on delivery", example: false },
                        canMarkDelivered: { type: "boolean", nullable: false, description: "Legacy: user can mark order as delivered", example: false }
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const userActive = res.locals.userActive

    const result = await getOrderUseCase.execute({
      orderId: req.params.id,
      roleId: userActive.RoleId,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      userId: userActive.id,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  async handlePrintPdf(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Stream order print PDF'
      #swagger.description = 'Streams a backend-generated A4 purchase order PDF for a single order. Default response is inline preview. Use the optional download query flag to force file download. For SELF_COLLECTION orders, shipping-address details are omitted from the rendered document. Approval metadata in the rendered PDF follows the active order cycle, so approval fields reset after the order returns to order_created. For layout testing, an optional debugScenario query can be used to render dummy data instead of reading from the database.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'Order ID to print',
        example: 123
      }
      #swagger.parameters['download'] = {
        in: 'query',
        required: false,
        type: 'boolean',
        nullable: true,
        description: 'If true, force download with Content-Disposition attachment. If omitted or false, the PDF is returned inline for browser preview. Accepted values in practice are true or 1.',
        example: true
      }
      #swagger.parameters['debugScenario'] = {
        in: 'query',
        required: false,
        type: 'string',
        nullable: true,
        enum: ['long-content', 'many-panels', 'many-accessories', 'stress-all', 'hardening-check', 'self-collection', 'cancelled'],
        description: 'Optional debug scenario for print-layout testing. When provided, backend skips the order DB lookup and renders a dummy PDF payload instead. This is useful for validating long content, pagination, conditional sections, and layout behavior from the running app.',
        example: 'long-content'
      }

      #swagger.responses[200] = {
        description: 'Order print PDF stream returned successfully',
        headers: {
          "Content-Type": {
            type: "string",
            nullable: false,
            description: "MIME type of the streamed file",
            example: "application/pdf"
          },
          "Content-Disposition": {
            type: "string",
            nullable: false,
            description: "Inline preview or attachment download disposition with generated filename",
            example: "inline; filename=\"CODEZERO_2026_05_000123.pdf\""
          }
        },
        content: {
          "application/pdf": {
            schema: {
              type: "string",
              format: "binary",
              nullable: false,
              description: "Binary PDF stream containing the rendered order print document",
              example: "%PDF-1.7"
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
    const { debugScenario } = validate(OrderPrintPdfQuerySchema, req.query)
    const download =
      req.query.download === '1' || req.query.download === 'true'

    // Stream the backend-generated purchase-order PDF directly so FE can use
    // the same endpoint for inline preview and forced download.
    const { orderCode, stream } = await printOrderPdfUseCase.execute({
      orderId: req.params.id,
      customerId: userActive.CustomerId,
      activeProjectId: userActive.activeProjectId,
      debugScenario,
    })

    const disposition = download ? 'attachment' : 'inline'
    const filename = buildOrderPrintPdfFilename(orderCode)

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${filename}"`
    )

    stream.pipe(res)
  }

  /**
   * GET /orders/:orderId/status-logs - List status logs for an order
   */
  async handleReadStatusLogs(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'List order status logs'
      #swagger.description = 'Retrieves status change history and order timeline events for a specific order. fromStatus/toStatus always represent order statuses; replacement claim activity is exposed through eventType, statusLabel, and OrderReplacementClaimId.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'Order ID',
        example: 123
      }
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['sortBy'] = {
        in: 'query',
        type: 'string',
        enum: ['id', 'createdAt'],
        description: 'Sort field',
        example: 'createdAt'
      }
      #swagger.parameters['sortOrder'] = {
        in: 'query',
        type: 'string',
        enum: ['ASC', 'DESC'],
        description: 'Sort direction',
        example: 'DESC'
      }

      #swagger.responses[200] = {
        description: 'Status logs retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total status logs", example: 2 },
                    records: {
                      type: "array",
                      description: "Order status logs",
                      items: {
                        type: "object",
                        description: "Order status log entry",
                        properties: {
                          id: { type: "integer", example: 1, description: "Status log ID" },
                          OrderId: { type: "integer", example: 123, description: "Order ID" },
                          fromStatus: {
                            type: "string",
                            nullable: true,
                            enum: [
                              "order_created",
                              "order_rejected_by_customer",
                              "order_sent",
                              "order_rejected_by_admin",
                              "order_confirmed",
                              "order_cancelled",
                              "on_delivery",
                              "delivered"
                            ],
                            description: "Previous status (null for first log)",
                            example: "order_created"
                          },
                          toStatus: {
                            type: "string",
                            enum: [
                              "order_created",
                              "order_rejected_by_customer",
                              "order_sent",
                              "order_rejected_by_admin",
                              "order_confirmed",
                              "order_cancelled",
                              "on_delivery",
                              "delivered"
                            ],
                            description: "New status",
                            example: "order_sent"
                          },
                          eventTypeCode: {
                            type: "integer",
                            nullable: false,
                            enum: [1, 2, 21, 22, 23, 24],
                            description: "Compact event type code. 1=ORDER_STATUS_CHANGED, 2=ORDER_ACTION, 21=REPLACEMENT_CLAIM_SUBMITTED, 22=REPLACEMENT_CLAIM_UNDER_REVIEW, 23=REPLACEMENT_CLAIM_APPROVED, 24=REPLACEMENT_CLAIM_REJECTED.",
                            example: 22
                          },
                          eventType: {
                            type: "string",
                            nullable: false,
                            enum: ["ORDER_STATUS_CHANGED", "ORDER_ACTION", "REPLACEMENT_CLAIM_SUBMITTED", "REPLACEMENT_CLAIM_UNDER_REVIEW", "REPLACEMENT_CLAIM_APPROVED", "REPLACEMENT_CLAIM_REJECTED"],
                            description: "Order timeline event type.",
                            example: "REPLACEMENT_CLAIM_UNDER_REVIEW"
                          },
                          statusLabel: {
                            type: "string",
                            nullable: false,
                            description: "Backend-computed display label for this timeline row.",
                            example: "Claim Under Review"
                          },
                          OrderReplacementClaimId: {
                            type: "string",
                            format: "uuid",
                            nullable: true,
                            description: "Related replacement claim ID for replacement-claim timeline events.",
                            example: "01942b3a-4444-7def-8abc-111122223333"
                          },
                          ActionByAccountId: {
                            type: "string",
                            format: "uuid",
                            description: "Account ID who performed the action",
                            example: "01942b3a-1234-7def-8abc-123456789abc"
                          },
                          actorRole: {
                            type: "string",
                            description: "Actor role at the time of action",
                            example: "CustomerApprover"
                          },
                          note: {
                            type: "string",
                            nullable: true,
                            description: "Optional note or rejection reason",
                            example: "Missing delivery details"
                          },
                          createdAt: {
                            type: "string",
                            format: "date-time",
                            description: "Status change timestamp",
                            example: "2026-01-20T10:15:00Z"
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
    const result = await listOrderStatusLogsUseCase.execute({
      orderId: req.params.orderId,
      query: req.query,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * GET /orders/:orderId/replacement-claims - List replacement claims for an order
   */
  async handleReadReplacementClaimsByOrder(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'List replacement claims by order'
      #swagger.description = 'Retrieves replacement claims for a specific order, including claim item reason codes and related order-item snapshots.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['orderId'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'Order ID',
        example: 31
      }
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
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
      #swagger.parameters['sortBy'] = {
        in: 'query',
        type: 'string',
        enum: ['createdAt'],
        description: 'Sort field for claim header',
        example: 'createdAt'
      }
      #swagger.parameters['sortOrder'] = {
        in: 'query',
        type: 'string',
        enum: ['ASC', 'DESC'],
        description: 'Sort direction for claim header',
        example: 'DESC'
      }

      #swagger.responses[200] = {
        description: 'Replacement claims by order retrieved successfully',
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
                      description: "Replacement claim records for the order",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                          OrderId: { type: "integer", description: "Order ID", example: 31 },
                          code: { type: "string", nullable: true, description: "Generated claim code", example: "RPLC-CODEZERO/2026/05/000031-1" },
                          type: {
                            type: "string",
                            nullable: false,
                            enum: ["PHYSICAL_REPLACEMENT", "CREDIT"],
                            description: "Replacement claim type",
                            example: "PHYSICAL_REPLACEMENT"
                          },
                          status: { type: "string", nullable: false, enum: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"], description: "Claim status", example: "UNDER_REVIEW" },
                          CreatedByAccountId: { type: "string", format: "uuid", description: "Creator account ID", example: "01942b3a-aaaa-7def-8abc-111122223333" },
                          ReviewedByAccountId: { type: "string", format: "uuid", nullable: true, description: "Reviewer account ID", example: "01942b3a-bbbb-7def-8abc-111122223333" },
                          reviewedAt: { type: "string", format: "date-time", nullable: true, description: "Review timestamp", example: "2026-02-27T03:15:00Z" },
                          rejectReason: { type: "string", nullable: true, description: "Rejection reason", example: null },
                          approvalSequence: { type: "integer", nullable: true, description: "Per-order approval sequence", example: 1 },
                          createdAt: { type: "string", format: "date-time", description: "Claim creation timestamp", example: "2026-02-26T02:00:00Z" },
                          updatedAt: { type: "string", format: "date-time", nullable: true, description: "Claim update timestamp", example: "2026-02-27T03:15:00Z" },
                          permissions: {
                            type: "object",
                            nullable: false,
                            description: "Replacement-claim action permissions for the current user and claim status",
                            properties: {
                              canMarkUnderReview: { type: "boolean", nullable: false, description: "Whether current user can mark this claim as under review", example: true },
                              canApprove: { type: "boolean", nullable: false, description: "Whether current user can approve this claim", example: true },
                              canReject: { type: "boolean", nullable: false, description: "Whether current user can reject this claim", example: true }
                            }
                          },
                          items: {
                            type: "array",
                            description: "Claim line items",
                            items: {
                              type: "object",
                              required: ["reasonCode"],
                              properties: {
                                id: { type: "string", format: "uuid", description: "Claim item ID", example: "01942b3a-5555-7def-8abc-111122223333" },
                                OrderReplacementClaimId: { type: "string", format: "uuid", description: "Replacement claim ID", example: "01942b3a-4444-7def-8abc-111122223333" },
                                OrderItemId: { type: "string", format: "uuid", description: "Order item ID", example: "01942b3a-2222-7def-8abc-123456789abc" },
                                claimQty: { type: "integer", description: "Claim quantity", example: 2 },
                                approvedQty: { type: "integer", description: "Approved quantity for this claim item", example: 2 },
                                displayOrder: { type: "integer", description: "Item display order", example: 1 },
                                reasonCode: {
                                  type: "string",
                                  nullable: false,
                                  enum: ["CRACK_BROKEN_PANEL", "SURFACE_FLATNESS", "CHIPPED_EDGES", "POROUS_SURFACE", "STAINED_SURFACE", "TOO_COARSE", "NOT_STICKY", "SLOW_SETTING", "OTHERS"],
                                  description: "Selected reason code for the claim item.",
                                  example: "CRACK_BROKEN_PANEL"
                                },
                                createdAt: { type: "string", format: "date-time", description: "Claim item creation timestamp", example: "2026-02-26T02:00:00Z" },
                                Photos: {
                                  type: "array",
                                  description: "Claim photo uploads for this item (flattened upload objects, no junction fields)",
                                  items: {
                                    type: "object",
                                    properties: {
                                      id: { type: "string", format: "uuid", description: "Upload ID", example: "01942b3a-eeee-7def-8abc-123456789abc" },
                                      objectKey: { type: "string", description: "Storage object key", example: "orders/31/replacement-claims/photos/01942b3a-eeee-7def-8abc-123456789abc.jpg" },
                                      isPublic: { type: "boolean", description: "Whether file is publicly accessible", example: false },
                                      originalName: { type: "string", nullable: true, description: "Original uploaded file name", example: "crack-front-view.jpg" },
                                      url: { type: "string", nullable: true, description: "Signed/public read URL if available", example: "https://storage.example.com/.../crack-front-view.jpg" }
                                    }
                                  }
                                },
                                OrderItem: {
                                  type: "object",
                                  nullable: true,
                                  description: "Order item snapshot object",
                                  properties: {
                                    id: { type: "string", format: "uuid", description: "Order item ID", example: "01942b3a-2222-7def-8abc-123456789abc" },
                                  itemCode: { type: "string", nullable: true, description: "Generated item code used for traceability and item binding", example: "PS10064076003000" },
                                  ItemId: { type: "string", format: "uuid", nullable: true, description: "Inventory item ID. Required for confirmed panel items; null is allowed for accessories.", example: "01942b3a-cccc-7def-8abc-123456789abc" },
                                    snapProductCode: { type: "string", description: "Snapshot product code", example: "PX1006407600XXXXW30" },
                                    snapProductName: { type: "string", description: "Snapshot product name", example: "Panel X3 3000mm" },
                                    snapDisplaySpecification: { type: "string", nullable: true, description: "Snapshot display specification", example: "100x640x3000" },
                                    category: { type: "string", enum: ["PANEL", "ACCESSORY"], description: "Snapshot product category", example: "PANEL" },
                                    lengthMm: { type: "integer", nullable: true, description: "Ordered panel length in mm", example: 3000 },
                                    quantity: { type: "integer", description: "Original ordered quantity", example: 5 }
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
    const result = await listOrderReplacementClaimsByOrderUseCase.execute({
      orderId: req.params.orderId,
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

  /**
   * GET /orders/:orderId/bc-so-staging/status
   */
  async handleGetBcSoStagingStatus(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Get Business Central SO staging status'
      #swagger.description = 'Internal/admin lightweight polling endpoint for one order confirmation push to Business Central. It returns only order status and latest SO staging outbox state, without loading order items, product masters, uploads, or item-level logs.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['orderId'] = {
        in: 'path',
        required: true,
        type: 'integer',
        nullable: false,
        description: 'Numeric local order ID whose latest SO staging outbox status should be checked.',
        example: 123
      }
      #swagger.responses[200] = {
        description: 'BC SO staging status retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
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
                  description: "Lightweight status for FE polling after admin confirm.",
                  properties: {
                    orderId: {
                      type: "integer",
                      nullable: false,
                      description: "Local numeric order ID.",
                      example: 123
                    },
                    orderStatus: {
                      type: "string",
                      nullable: false,
                      enum: ["order_created", "order_rejected_by_customer", "order_sent", "order_rejected_by_admin", "order_confirmed", "order_cancelled", "on_delivery", "delivered"],
                      description: "Current local order lifecycle status. During BC processing this remains order_sent.",
                      example: "order_sent"
                    },
                    bcSoStagingStatus: {
                      type: "string",
                      nullable: true,
                      enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "RETRY_SCHEDULED", "CANCELLED"],
                      description: "Latest order-level Business Central SO staging outbox status. Null means this order has no SO staging outbox yet.",
                      example: "PROCESSING"
                    },
                    isProcessing: {
                      type: "boolean",
                      nullable: false,
                      description: "True when bcSoStagingStatus is PENDING, PROCESSING, or RETRY_SCHEDULED.",
                      example: true
                    },
                    isSuccess: {
                      type: "boolean",
                      nullable: false,
                      description: "True when bcSoStagingStatus is SUCCESS.",
                      example: false
                    },
                    isFailed: {
                      type: "boolean",
                      nullable: false,
                      description: "True when bcSoStagingStatus is FAILED.",
                      example: false
                    },
                    bcDocumentNo: {
                      type: "string",
                      nullable: true,
                      description: "Business Central Sales Order No. returned after successful staging processing, when available.",
                      example: "SO-JGP26-00001"
                    },
                    processedAt: {
                      type: "string",
                      format: "date-time",
                      nullable: true,
                      description: "UTC timestamp when the latest SO staging outbox completed successfully.",
                      example: "2026-08-06T02:15:00.000Z"
                    },
                    updatedAt: {
                      type: "string",
                      format: "date-time",
                      nullable: true,
                      description: "UTC timestamp when the latest SO staging outbox was last updated.",
                      example: "2026-08-06T02:14:30.000Z"
                    }
                  }
                }
              }
            },
            examples: {
              "Processing": {
                summary: "BC processing in progress",
                value: {
                  message: "Data retrieved successfully",
                  data: {
                    orderId: 123,
                    orderStatus: "order_sent",
                    bcSoStagingStatus: "PROCESSING",
                    isProcessing: true,
                    isSuccess: false,
                    isFailed: false,
                    bcDocumentNo: null,
                    processedAt: null,
                    updatedAt: "2026-08-06T02:14:30.000Z"
                  }
                }
              },
              "Success": {
                summary: "BC processing succeeded",
                value: {
                  message: "Data retrieved successfully",
                  data: {
                    orderId: 123,
                    orderStatus: "order_confirmed",
                    bcSoStagingStatus: "SUCCESS",
                    isProcessing: false,
                    isSuccess: true,
                    isFailed: false,
                    bcDocumentNo: "SO-JGP26-00001",
                    processedAt: "2026-08-06T02:15:00.000Z",
                    updatedAt: "2026-08-06T02:15:00.000Z"
                  }
                }
              },
              "No Outbox": {
                summary: "No BC staging outbox yet",
                value: {
                  message: "Data retrieved successfully",
                  data: {
                    orderId: 123,
                    orderStatus: "order_sent",
                    bcSoStagingStatus: null,
                    isProcessing: false,
                    isSuccess: false,
                    isFailed: false,
                    bcDocumentNo: null,
                    processedAt: null,
                    updatedAt: null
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
    const result = await getBcSoStagingStatusUseCase.execute({
      orderId: req.params.orderId,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * POST /orders/:orderId/bc-so-staging/retry
   */
  async handleRetryBcSoStaging(req: Request, res: Response) {
    /*
      #swagger.tags = ['Order']
      #swagger.summary = 'Retry Business Central SO staging sync'
      #swagger.description = 'Admin/internal endpoint to re-enqueue one order-level Business Central SO staging outbox. Successful item staging rows are preserved; the worker retries only pending/failed rows.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['orderId'] = {
        in: 'path',
        required: true,
        type: 'integer',
        description: 'Order ID',
        example: 123
      }
      #swagger.responses[200] = {
        description: 'SO staging retry enqueued successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Success message",
                  example: "Data saved successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Retry enqueue result for one order-level BC SO staging outbox",
                  properties: {
                    outboxId: {
                      type: "string",
                      nullable: false,
                      description: "Local BC integration outbox ID that was reset and re-enqueued",
                      example: "1001"
                    },
                    queueName: {
                      type: "string",
                      nullable: false,
                      enum: ["BC_PUSH_OUTBOX"],
                      description: "BullMQ queue used by the worker to push BC outbox jobs",
                      example: "BC_PUSH_OUTBOX"
                    },
                    triggerType: {
                      type: "string",
                      nullable: false,
                      enum: ["MANUAL_RETRY"],
                      description: "Retry trigger source. Manual retry is initiated by an internal/admin user from order detail.",
                      example: "MANUAL_RETRY"
                    },
                    deduplicationId: {
                      type: "string",
                      nullable: false,
                      description: "BullMQ deduplication ID used to avoid duplicate retry jobs for the same outbox",
                      example: "bc-push-outbox:1001"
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await retryBcSoStagingUseCase.execute({
      orderId: req.params.orderId,
    })

    res.json({
      message: langHelper.t('DataSavedSuccessfully'),
      data: result,
    })
  }
}

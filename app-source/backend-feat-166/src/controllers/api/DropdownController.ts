/**
 * DropdownController - Handles dropdown endpoints for frontend select/autocomplete
 */
import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
  listRolesDropdownUseCase,
  listScanReportUsersDropdownUseCase,
  listCustomersDropdownUseCase,
  listProjectsDropdownUseCase,
  listTrucksDropdownUseCase,
  listOrdersDropdownUseCase,
  listOrderItemsDropdownUseCase,
  listProductMastersDropdownUseCase,
  listItemsDropdownUseCase,
  listBcProductionOrderLinesDropdownUseCase,
  listBcResourcesDropdownUseCase,
} from '../../usecases/dropdown'

export class DropdownController {
  /** Supply trusted actor context separately from filters and preserve the shared dropdown envelope. */
  async listScanReportUsers(req: Request, res: Response) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List eligible users for Scan Report'
      #swagger.description = 'Requires inventory.scan_report.read_all; Read Own cannot use this endpoint. Returns active non-soft-deleted accounts with a non-soft-deleted INTERNAL role assigned inventory.stock_movement.stock_in or inventory.stock_movement.stock_out; either permission is sufficient and report access is not required for options. Ordered by fullName ASC then id ASC without duplicates. Names only; FE adds All Users. An optional userId resolves a selected option after reload and keeps the same eligibility rules. If search is supplied with userId both filters apply. A well-formed unknown or ineligible userId returns an empty array. Unknown query fields are ignored.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query', required: false,
        description: 'Optional account full-name search. Trimmed; empty values are treated as omitted. Search matching treats LIKE metacharacters literally.',
        example: 'Rian',
        '@schema': { type: 'string', nullable: false, maxLength: 150, example: 'Rian' }
      }
      #swagger.parameters['pageSize'] = {
        in: 'query', required: false,
        description: 'Maximum options to return. Uses existing DROPDOWN_DEFAULT_PAGE_SIZE and DROPDOWN_MAX_PAGE_SIZE configuration (both 100 by default). With userId, returns at most one option.',
        example: 100,
        '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 100, default: 100, example: 100 }
      }
      #swagger.parameters['userId'] = {
        in: 'query', required: false,
        description: 'Optional exact account UUID lookup for the selected option. All eligibility and optional search constraints still apply; missing or ineligible options return an empty array, never broadened results.',
        example: '0198f2c1-9300-7000-8000-000000000001',
        '@schema': { type: 'string', format: 'uuid', nullable: false, example: '0198f2c1-9300-7000-8000-000000000001' }
      }
      #swagger.responses[200] = {
        description: 'Eligible user options; empty or ineligible selected lookups return an empty array',
        content: {
          'application/json': {
            examples: {
              users: {
                summary: 'Eligible account options or a matching selected-user lookup',
                value: { message: 'Data retrieved successfully', data: [{ id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian' }] }
              },
              empty: {
                summary: 'No matching eligible accounts',
                value: { message: 'Data retrieved successfully', data: [] }
              }
            },
            schema: {
              type: 'object', nullable: false, required: ['message', 'data'],
              description: 'Successful user dropdown response',
              example: { message: 'Data retrieved successfully', data: [{ id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian' }] },
              properties: {
                message: { type: 'string', nullable: false, description: 'Localized success message', example: 'Data retrieved successfully' },
                data: {
                  type: 'array', nullable: false, description: 'Names-only eligible user options; no All Users sentinel and no role metadata',
                  example: [{ id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian' }],
                  items: {
                    type: 'object', nullable: false, required: ['id', 'fullName'],
                    description: 'Eligible account option',
                    example: { id: '0198f2c1-9300-7000-8000-000000000001', fullName: 'Rian' },
                    properties: {
                      id: { type: 'string', format: 'uuid', nullable: false, description: 'Account UUID used as the filter identity', example: '0198f2c1-9300-7000-8000-000000000001' },
                      fullName: { type: 'string', nullable: false, maxLength: 120, description: 'Current account full name', example: 'Rian' }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await listScanReportUsersDropdownUseCase.execute({
      query: req.query,
      actor: res.locals.userActive,
    })
    res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
  }

  /**
   * GET /dropdown/roles
   * List roles for dropdown
   */
  async listRoles(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List roles for dropdown'
      #swagger.description = 'Retrieves active role options. Filtering by permissionCode requires a User Guide create, update, or delete permission.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query',
        required: false,
        type: 'string',
        nullable: false,
        maxLength: 150,
        description: 'Optional case-insensitive role name search. Empty values are treated as omitted.',
        example: 'Customer'
      }
      #swagger.parameters['roleType'] = {
        in: 'query',
        required: false,
        type: 'string',
        nullable: false,
        enum: ['INTERNAL', 'EXTERNAL'],
        description: 'Optional role audience filter.',
        example: 'EXTERNAL'
      }
      #swagger.parameters['permissionCode'] = {
        in: 'query',
        required: false,
        type: 'string',
        nullable: false,
        maxLength: 120,
        description: 'Optional effective permission code. Requires a User Guide create, update, or delete permission. User Guide visibility uses settings.user_guide.read.',
        example: 'settings.user_guide.read'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        required: false,
        type: 'integer',
        nullable: false,
        minimum: 1,
        maximum: 100,
        default: 100,
        description: 'Maximum records to return. Defaults to 100 and cannot exceed 100.',
        example: 100
      }

      #swagger.responses[200] = {
        description: 'Roles retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              nullable: false,
              required: ["message", "data"],
              properties: {
                message: { type: "string", nullable: false, description: "Success response message", example: "Data retrieved successfully" },
                data: { 
                  type: "array",
                  nullable: false,
                  description: "Active role options matching the requested filters",
                  example: [{ id: "0198f2c1-9300-7000-8000-000000000004", name: "Customer Creator", roleType: "EXTERNAL" }],
                  items: {
                    type: "object",
                    nullable: false,
                    description: "Active role option",
                    example: { id: "0198f2c1-9300-7000-8000-000000000004", name: "Customer Creator", roleType: "EXTERNAL" },
                    required: ["id", "name", "roleType"],
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Role UUID", example: "019bc01c-0bd3-734b-954f-f1c82c5b73bf" },
                      name: { type: "string", nullable: false, maxLength: 50, description: "Role name", example: "Customer Creator" },
                      roleType: { type: "string", nullable: false, enum: ["INTERNAL", "EXTERNAL"], description: "Role audience type", example: "EXTERNAL" }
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await listRolesDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/customers
   * List active customers for dropdown
   */
  async listCustomers(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List active customers for dropdown'
      #swagger.description = 'Retrieves a list of active customers (id, Customer No., company, name).'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Optional search by Customer No. or company'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        type: 'integer',
        nullable: true,
        description: 'Maximum records to return. Defaults to 100 and cannot exceed 100.',
        example: 100
      }
  
      #swagger.responses[200] = {
        description: 'Customers retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", description: "Customer ID" },
                      registrationNumber: { type: "string", example: "CUST-0001", description: "Customer No. / system customer identity" },
                      company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                      name: { type: "string", example: "John Doe", description: "PIC Name" }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await listCustomersDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/projects
   * List active projects for dropdown (requires CustomerId)
   */
  async listProjects(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List active projects for dropdown'
      #swagger.description = 'Retrieves a list of active projects (id, code, name) for a specific customer.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        type: 'string',
        required: true,
        description: 'Customer ID (Required)'
      }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Optional search by code or name'
      }
      #swagger.parameters['bsoStatus'] = {
        in: 'query',
        type: 'string',
        enum: ['IN_PROGRESS', 'COMPLETED'],
        nullable: true,
        description: 'Optional filter by BC BSO business status'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        type: 'integer',
        nullable: true,
        description: 'Maximum records to return. Defaults to 100 and cannot exceed 100.',
        example: 100
      }
   
      #swagger.responses[200] = {
        description: 'Projects retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", description: "Project ID" },
                      code: { type: "string", example: "CODEZERO", description: "Project Code" },
                      name: { type: "string", example: "Project Alpha", description: "Project Name" },
                      bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status" },
                      CustomerId: { type: "string", description: "Customer ID" }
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
    const data = await listProjectsDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/trucks
   * List trucks for dropdown (Active by default)
   */
  async listTrucks(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List trucks for dropdown'
      #swagger.description = 'Retrieves a list of trucks (id, size, maxLoadTon, tolerance fields, ImageUpload) for dropdowns. Filters active trucks by default.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['size'] = {
        in: 'query',
        type: 'string',
        enum: ['STANDARD', 'MEDIUM', 'LARGE'],
        description: 'Filter by truck size'
      }
      #swagger.parameters['maxLoadTon'] = {
        in: 'query',
        type: 'number',
        description: 'Filter trucks with max load <= value'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE',
        description: 'Filter by status (default: ACTIVE)'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        type: 'integer',
        nullable: true,
        description: 'Maximum records to return. Defaults to 100 and cannot exceed 100.',
        example: 100
      }
   
      #swagger.responses[200] = {
        description: 'Trucks retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", format: "uuid", example: "01942b3a-1111-7def-8abc-truckidxxxxx", description: "Truck ID" },
                      size: { type: "string", enum: ["STANDARD", "MEDIUM", "LARGE"], example: "STANDARD", description: "Truck Size" },
                      maxLoadTon: { type: "number", example: 8.5, description: "Max Load Capacity (Ton)" },
                      belowToleranceTon: { type: "number", nullable: false, description: "Lower tolerance in tons. Lower bound = maxLoadTon - belowToleranceTon.", example: 5 },
                      aboveToleranceTon: { type: "number", nullable: false, description: "Upper tolerance in tons. Upper bound = maxLoadTon + aboveToleranceTon.", example: 3 },
                      ImageUpload: {
                        type: "object",
                        nullable: true,
                        description: "Upload metadata for truck image",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Upload ID", example: "01942b3a-1111-7def-8abc-uploadidxxxx" },
                          objectKey: { type: "string", description: "Storage object key", example: "permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" },
                          isPublic: { type: "boolean", description: "Whether file is public", example: true },
                          originalName: { type: "string", description: "Original file name", example: "truck.jpg" },
                          url: { type: "string", format: "uri", description: "Public URL for image", example: "https://cdn.example.com/permanent/trucks/image/01942b3a-1111-7def-8abc.jpg" }
                        }
                      },
                      status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Truck Status" },
                      createdAt: { type: "string", format: "date-time", nullable: false, description: "Truck creation timestamp", example: "2026-01-19T00:00:00Z" }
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
    const data = await listTrucksDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/orders
   * List orders for dropdown
   */
  async listOrders(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List orders for dropdown'
      #swagger.description = 'Bounded authenticated SO lookup. PRODUCTION_PLANNING requires an internal account, confirmed status and at least one saved PANEL line, filtered before LIMIT. PRODUCTION_PLANNING_PROTOTYPE requires an internal account and a PANEL line but allows any status for read-only testing. Both return planning Project labels without quantities. No-context response/access/filters remain existing. No module-permission check, persistence or BC call. Search windows are not complete datasets.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['context'] = {
        in: 'query',
        required: false,
        description: 'Internal-only planning selectors. Real context is confirmed-only; prototype context supports any status. Both require a PANEL line. Omit for existing lookup behavior; empty/unknown values return 422.',
        '@schema': { type: 'string', nullable: false, enum: ['PRODUCTION_PLANNING', 'PRODUCTION_PLANNING_PROTOTYPE'], example: 'PRODUCTION_PLANNING' }
      }
      #swagger.parameters['search'] = {
        in: 'query',
        required: false,
        description: 'Search by order code or customer PO number (partial match)',
        '@schema': { type: 'string', nullable: false, example: 'CODEZERO/2026' }
      }
      #swagger.parameters['ProjectId'] = {
        in: 'query',
        required: false,
        description: 'Filter by Project ID',
        '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-1111-7890-a1b2-c3d4e5f67890' }
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        description: 'Real context accepts omitted or order_confirmed only; another valid status conflicts and returns 422 using the existing envelope. Prototype/generic retain their optional status filter.',
        '@schema': { type: 'string', nullable: false, enum: ['order_created', 'order_rejected_by_customer', 'order_sent', 'order_rejected_by_admin', 'order_confirmed', 'order_cancelled', 'on_delivery', 'delivered'], example: 'order_confirmed' }
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        required: false,
        description: 'Maximum records; omitted uses DROPDOWN_DEFAULT_PAGE_SIZE and supplied values cannot exceed DROPDOWN_MAX_PAGE_SIZE (both default to 100). No pagination/count metadata.',
        '@schema': { type: 'integer', nullable: false, minimum: 1, example: 50 }
      }

      #swagger.responses[200] = {
        description: 'Orders retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "List of orders",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "integer", nullable: false, example: 1, description: "Order ID (auto-increment)" },
                      orderCode: { type: "string", nullable: false, example: "CODEZERO/2026/05/000001", description: "Unique order code" },
                      customerPoNumber: { type: "string", nullable: true, example: "PO-2026-001", description: "Customer PO number" },
                      ProjectId: { type: "string", format: "uuid", nullable: false, example: "01947b99-1111-7890-a1b2-c3d4e5f67890", description: "Project ID" },
                      Project: {
                        type: "object",
                        nullable: true,
                        description: "Planning context only: always present current Project labels, not an SO snapshot. Null if missing or soft-deleted. Omitted without context",
                        example: { code: "PRJ-001", name: "Building A", Customer: { registrationNumber: "CUST-001", company: "Example Construction" } },
                        required: ["code", "name", "Customer"],
                        properties: {
                          code: { type: "string", nullable: false, description: "Current Project code", example: "PRJ-001" },
                          name: { type: "string", nullable: false, description: "Current Project name", example: "Building A" },
                          Customer: {
                            type: "object",
                            nullable: true,
                            description: "Current Project customer, not an SO snapshot. Null if missing or soft-deleted; no active-only filter",
                            example: { registrationNumber: "CUST-001", company: "Example Construction" },
                            required: ["registrationNumber", "company"],
                            properties: {
                              registrationNumber: { type: "string", nullable: false, description: "Customer registration code in E-Ordering, not the BC external key", example: "CUST-001" },
                              company: { type: "string", nullable: false, description: "Customer company name, not the contact name", example: "Example Construction" }
                            }
                          }
                        }
                      },
                      status: { type: "string", nullable: false, enum: ["order_created", "order_rejected_by_customer", "order_sent", "order_rejected_by_admin", "order_confirmed", "order_cancelled", "on_delivery", "delivered"], example: "order_confirmed", description: "Current order status" },
                      CreatedByAccountId: { type: "string", format: "uuid", nullable: false, example: "01947b99-4444-7890-a1b2-c3d4e5f67890", description: "Account ID who created the order" },
                      createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-01-26T10:00:00Z", description: "Order creation timestamp" }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await listOrdersDropdownUseCase.execute(req.query, { CustomerId: res.locals.userActive.CustomerId })
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/orders/:orderId/items
   * List default replacement-claim items or the planning-context projection.
   */
  async listOrderItems(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List order items for dropdown'
      #swagger.description = 'Authenticated bounded SO line lookup. No context preserves generic replacement lookup and omits planning fields. Both planning contexts require an internal account and existing parent, and return PANEL lines with all planning metadata and integer qtyProductionPlanned/qtyRemainingToPlan present. Real PRODUCTION_PLANNING rejects a non-confirmed parent with 400 ProductionPlanningOrderNotConfirmed; PRODUCTION_PLANNING_PROTOTYPE allows any parent status for read-only testing. External planning access returns 403; no planning-module permission is required. Quantity remains full ordered PCS; planned is committed allocation including produced commitments, not actual production. Remaining equals quantity minus qtyProductionPlanned; zero is valid. No exhausted-line filter. Saved snapshots retain provenance; current master supplies thickness/diameter/panel type, null when unavailable. No new quantity persistence, writer, stock or BC call. Existing search/limits and stable displayOrder/ID ordering remain; results do not imply completeness. Prototype simulated progress is not replaced automatically.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['orderId'] = {
        in: 'path',
        required: true,
        description: 'Positive SO ID. Parent must exist in both planning contexts; real context requires confirmed status, prototype permits any status.',
        example: 31,
        '@schema': { type: 'integer', nullable: false, minimum: 1, example: 31 }
      }
      #swagger.parameters['context'] = {
        in: 'query',
        required: false,
        description: 'Internal-only real/prototype planning projection selector; no module-permission check. Omit for the existing authenticated generic lookup. Empty/unknown values return 422. Limits remain existing.',
        example: 'PRODUCTION_PLANNING',
        '@schema': { type: 'string', nullable: false, enum: ['PRODUCTION_PLANNING', 'PRODUCTION_PLANNING_PROTOTYPE'], example: 'PRODUCTION_PLANNING' }
      }
      #swagger.parameters['search'] = {
        in: 'query',
        required: false,
        description: 'Optional search by itemCode, snapProductCode, or snapProductName',
        example: 'PX100640',
        '@schema': { type: 'string', nullable: false, example: 'PX100640' }
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        required: false,
        description: 'Existing result limit: omitted uses DROPDOWN_DEFAULT_PAGE_SIZE and supplied values must be positive integers up to DROPDOWN_MAX_PAGE_SIZE (both default to 100). No page/cursor or pagination metadata.',
        example: 100,
        '@schema': { type: 'integer', nullable: false, minimum: 1, example: 100 }
      }

      #swagger.responses[200] = {
        description: 'Order items retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Localized success message", example: "Data retrieved successfully" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "Bounded SO line lookup results; empty if no eligible lines match. Planning fields are always present with either planning context and omitted otherwise. Quantity is the original SO request, not the editable FE quantity to plan.",
                  items: {
                    type: "object",
                    required: ["id", "itemCode", "ItemId", "snapProductCode", "snapProductName", "snapDisplaySpecification", "category", "lengthMm", "quantity"],
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Source SO line ID; use this identity rather than product code for selection/grouping", example: "01942b3a-2222-7def-8abc-123456789abc" },
                      itemCode: { type: "string", nullable: true, description: "Saved item code; do not regenerate it from current master data", example: "PS10064076003000W30" },
                      ItemId: { type: "string", format: "uuid", nullable: true, description: "Physical item ID", example: "01942b3a-cccc-7def-8abc-123456789abc" },
                      snapProductCode: { type: "string", nullable: false, description: "Snapshot product code", example: "PX1006407600XXXXW30" },
                      snapProductName: { type: "string", nullable: false, description: "Snapshot product name", example: "Joe Green Wall Panel" },
                      snapDisplaySpecification: { type: "string", nullable: true, description: "Saved product dimension for display, not a source for parsing thickness", example: "100 x 64 x 7 x 600 mm (W30)" },
                      category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Snapshot product category", example: "PANEL" },
                      lengthMm: { type: "integer", nullable: true, description: "Ordered panel length in mm", example: 3000 },
                      quantity: { type: "integer", nullable: false, description: "Original full ordered quantity in PCS for PANEL. FE keeps its selected partial quantity separately; this value is not remaining quantity or persisted planning progress", example: 20 },
                      qtyProductionPlanned: { type: "integer", nullable: false, minimum: 0, description: "Required in both planning contexts; omitted in generic response. Server-owned committed PANEL planning PCS, including produced commitments; not actual produced quantity.", example: 8 },
                      qtyRemainingToPlan: { type: "integer", nullable: false, minimum: 0, description: "Required in both planning contexts; omitted in generic response. Derived ordered quantity minus qtyProductionPlanned; zero is valid. Never derived from qtyOut or stock counts.", example: 12 },
                      ProductMasterId: { type: "string", format: "uuid", nullable: false, description: "Planning context only: always-present saved Product Master FK, even if related master data is unavailable", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                      displayOrder: { type: "integer", nullable: false, description: "Planning context only: always-present saved line order within the SO", example: 1 },
                      thicknessMm: { type: "integer", nullable: true, description: "Planning context only: current master thickness in mm, not a saved snapshot. Null when unavailable; never parsed from display text", example: 100 },
                      diameterMm: { type: "integer", nullable: true, description: "Planning context only: always-present current master diameter in mm for thickness/diameter lane grouping, not a saved snapshot. Zero is valid; null means missing/deleted master or unavailable diameter. Omitted without context; never parsed from display text", example: 64 },
                      panelType: { type: "string", nullable: true, enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], description: "Planning context only: current master panel type used for density mapping; null when unavailable", example: "XS" },
                      minPcsPerBundle: { type: "integer", nullable: true, description: "Planning context only: configured target minimum PCS per bundle by thickness, applied at every prototype length. Smaller remainders are allowed. Null means no configured range; not zero", example: 4 },
                      maxPcsPerBundle: { type: "integer", nullable: true, description: "Planning context only: configured maximum PCS per automatic bundle by thickness at every prototype length, including below 500 mm. Null means no configured range. Real Create QR validation is unchanged", example: 6 },
                      snapWidthMm: { type: "integer", nullable: true, description: "Planning context only: saved SO line panel width in mm; missing snapshot remains null, never replaced by current master width", example: 600 },
                      snapDryWeightPerM2: { type: "number", nullable: true, description: "Planning context only: saved SO line dry weight in kg/m2, normalized to a finite number; unavailable snapshot remains null", example: 149.08 },
                      concreteDensityKgPerM3: { type: "number", nullable: true, description: "Planning context only: BE-configured concrete density in kg/m3 by panelType. Unknown mappings, waterproof variants and UL remain null. FE computes volume from saved weight/width, length and its selected quantity to plan divided by this value; density is not a product DB column", example: 2370 }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const data = await listOrderItemsDropdownUseCase.execute({
      actor: { CustomerId: res.locals.userActive.CustomerId },
      params: req.params,
      query: req.query,
    })

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/product-masters
   * List product masters for dropdown
   */
  async listProductMasters(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List product masters for dropdown'
      #swagger.description = 'Retrieves a bounded list of product masters. Supports search by code/name/displaySpecification and independent status/category filters. With context=PRODUCTION_PLANNING, every row additionally includes thicknessMm, diameterMm, panelType, widthMm, dryWeightPerM2 and concreteDensityKgPerM3, with explicit null when unavailable. These six fields are omitted without context and remain optional in the shared response schema. Diameter zero is valid. Planning metadata comes from the current non-deleted master; density is calculated from existing BE configuration, not a DB column. FE uses category=PANEL and status=PUBLISHED for Product Without SO; context does not automatically apply either filter. No per-product detail lookup, count query, extra permission, persistence or BC call. Default lookup behavior and limits are unchanged.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['context'] = {
        in: 'query',
        required: false,
        description: 'Optional planning metadata projection. Omit for the existing product lookup response. Empty or unknown values return 422. Does not change category/status filters, authentication or result limits.',
        example: 'PRODUCTION_PLANNING',
        '@schema': { type: 'string', nullable: false, enum: ['PRODUCTION_PLANNING'], example: 'PRODUCTION_PLANNING' }
      }
      #swagger.parameters['search'] = {
        in: 'query',
        required: false,
        description: 'Search by code, name, or display specification (partial match)',
        example: 'PX-100',
        '@schema': { type: 'string', nullable: false, example: 'PX-100' }
      }
      #swagger.parameters['status'] = {
        in: 'query',
        required: false,
        description: 'Optional product lifecycle filter; omit to ignore status',
        example: 'PUBLISHED',
        '@schema': { type: 'string', nullable: false, enum: ['DRAFT', 'PUBLISHED', 'INACTIVE'], example: 'PUBLISHED' }
      }
      #swagger.parameters['category'] = {
        in: 'query',
        required: false,
        description: 'Optional product category filter; omit to include both categories',
        example: 'PANEL',
        '@schema': { type: 'string', nullable: false, enum: ['PANEL', 'ACCESSORY'], example: 'PANEL' }
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        required: false,
        description: 'Existing result limit: omitted uses DROPDOWN_DEFAULT_PAGE_SIZE and supplied values must be positive integers up to DROPDOWN_MAX_PAGE_SIZE (both default to 100). No pagination.',
        example: 100,
        '@schema': { type: 'integer', nullable: false, minimum: 1, example: 100 }
      }
      #swagger.parameters['thicknessMm'] = {
        in: 'query',
        required: false,
        description: 'Optional exact master thickness in mm, applied before LIMIT independently of context. Integer 1-999; omitted means no thickness filter. Blank/null, nonnumeric or out-of-range input returns 422.',
        example: 100,
        '@schema': { type: 'integer', nullable: false, minimum: 1, maximum: 999, example: 100 }
      }
      #swagger.parameters['diameterMm'] = {
        in: 'query',
        required: false,
        description: 'Optional exact master diameter in mm, applied before LIMIT independently of context. Integer 0-255; zero is valid and never means omitted. Blank/null, nonnumeric or out-of-range input returns 422.',
        example: 0,
        '@schema': { type: 'integer', nullable: false, minimum: 0, maximum: 255, example: 0 }
      }
      #swagger.parameters['availableLengthMm'] = {
        in: 'query',
        required: false,
        description: 'Optional remaining lane length in mm: filters minLengthMm <= availableLengthMm before LIMIT. Non-negative safe integer; zero is valid. No maxLengthMm comparison: the product need not consume the entire balance. Null minimum lengths cannot match. FE still validates min/max/step, chosen panel length and length times PCS against lane balance. Not capped by maximum panel length. Invalid input returns 422.',
        example: 100000,
        '@schema': { type: 'integer', nullable: false, minimum: 0, maximum: 9007199254740991, example: 100000 }
      }

      #swagger.responses[200] = {
        description: 'Product masters retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Localized success message" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "Bounded product master options. The six planning metadata fields are always present with PRODUCTION_PLANNING context (nullable when unavailable), and omitted without context",
                  example: [],
                  items: {
                    type: "object",
                    required: ["minPcsPerBundle", "maxPcsPerBundle"],
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, example: "01947b99-1111-7890-a1b2-c3d4e5f67890", description: "Product Master ID" },
                      category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], example: "PANEL", description: "Product category" },
                      code: { type: "string", nullable: false, example: "PX1006407600XXXXW30", description: "Unique product code" },
                      name: { type: "string", nullable: false, example: "Panel PX 100mm", description: "Product name" },
                      displaySpecification: { type: "string", nullable: true, example: "100 x 64 x 7 x 600 mm (W30)", description: "Display specification for UI" },
                      thicknessMm: { type: "integer", nullable: true, description: "Planning context only: current master thickness in mm. Always present with context; null when unavailable. Use numeric fields for grouping, not display text", example: 100 },
                      diameterMm: { type: "integer", nullable: true, description: "Planning context only: current master diameter in mm for lane grouping with thickness. Always present with context; zero is valid, null means unavailable. Omitted without context", example: 64 },
                      panelType: { type: "string", nullable: true, enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], description: "Planning context only: current master panel type for BE density lookup. Always present with context; null when unavailable", example: "XS" },
                      widthMm: { type: "integer", nullable: true, description: "Planning context only: current master width in mm for Product Without SO volume inputs, not an SO snapshot. Always present with context; null when unavailable", example: 600 },
                      dryWeightPerM2: { type: "number", nullable: true, description: "Planning context only: current master dry weight in kg/m2 normalized from DECIMAL to a finite JSON number. Always present with context; null when unavailable. Not an SO snapshot", example: 149.08 },
                      concreteDensityKgPerM3: { type: "number", nullable: true, description: "Planning context only: BE-configured density in kg/m3 by panelType, not a stored product column. Always present with context; unknown mappings including waterproof and UL variants remain null. FE uses selected master weight/width, length and quantity to plan for volume", example: 2370 },
                      lengthStepMm: { type: "integer", nullable: true, example: 100, description: "Length step in mm (PANEL only)" },
                      minPcsPerBundle: { type: "integer", nullable: true, example: 4, description: "Thickness-derived target minimum PCS per automatic bundle. Always present; null means no configured target. Smaller remainders are allowed; this is not minimum Create QR validation. The prototype uses this target at every length." },
                      maxPcsPerBundle: { type: "integer", nullable: true, example: 6, description: "Thickness-derived maximum PCS per bundle. Always present; null means no configured cap. The planning prototype applies the cap at every valid length, including below 500 mm. Real Create QR retains its existing below-500-mm Item exception and other quantity rules." },
                      minLengthMm: { type: "integer", nullable: true, example: 1000, description: "Minimum length in mm (PANEL only)" },
                      maxLengthMm: { type: "integer", nullable: true, example: 6000, description: "Maximum length in mm (PANEL only)" },
                      status: { type: "string", nullable: false, enum: ["DRAFT", "PUBLISHED", "INACTIVE"], example: "PUBLISHED", description: "Product status" }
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
    const data = await listProductMastersDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/items
   * List items for dropdown
   */
  async listItems(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List items for dropdown'
      #swagger.description = 'Retrieves a lightweight list of items for frontend dropdowns. Optimized for item selection flows such as repacking configuration. Search uses item code prefix match.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Optional prefix search by item code',
        example: 'PS20064'
      }
      #swagger.parameters['category'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        enum: ['PANEL', 'ACCESSORY'],
        description: 'Optional filter by product category',
        example: 'PANEL'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        type: 'integer',
        nullable: true,
        description: 'Maximum records to return. Defaults to 20 and cannot exceed 100.',
        example: 20
      }

      #swagger.responses[200] = {
        description: 'Items retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "Lightweight item options for dropdown selection",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Item ID", example: "0195b2f3-5c33-7ac8-9f9d-13d6b0e54630" },
                      ProductMasterId: { type: "string", format: "uuid", nullable: false, description: "Product master ID of the item", example: "0195b2f3-6d44-7ac8-9f9d-13d6b0e54640" },
                      itemCode: { type: "string", nullable: false, description: "Generated item code used in operational flows", example: "PS20064146003300W30" },
                      lengthMm: { type: "integer", nullable: true, description: "Item length in millimeters. Null for accessory items.", example: 3300 },
                      ProductMaster: {
                        type: "object",
                        nullable: false,
                        description: "Minimal product master summary for display",
                        properties: {
                          category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                          name: { type: "string", nullable: false, description: "Product name", example: "200mm 64 dia Hollow Panel" },
                          displaySpecification: { type: "string", nullable: true, description: "Display specification shown in the UI", example: "200 x 64 x 14 x 600 mm (W30)" }
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Items Dropdown": {
                summary: "Dropdown item options",
                value: {
                  message: "Data retrieved successfully",
                  data: [
                    {
                      id: "0195b2f3-5c33-7ac8-9f9d-13d6b0e54630",
                      ProductMasterId: "0195b2f3-6d44-7ac8-9f9d-13d6b0e54640",
                      itemCode: "PS20064146003300W30",
                      lengthMm: 3300,
                      ProductMaster: {
                        category: "PANEL",
                        name: "200mm 64 dia Hollow Panel",
                        displaySpecification: "200 x 64 x 14 x 600 mm (W30)"
                      }
                    },
                    {
                      id: "0195b2f3-5c33-7ac8-9f9d-13d6b0e54631",
                      ProductMasterId: "0195b2f3-6d44-7ac8-9f9d-13d6b0e54641",
                      itemCode: "20000001",
                      lengthMm: null,
                      ProductMaster: {
                        category: "ACCESSORY",
                        name: "Fixing Bolt M8",
                        displaySpecification: "100pcs / Box"
                      }
                    }
                  ]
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
    const data = await listItemsDropdownUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/bc/production-order-lines
   * List matched BC Production Order Lines for QR generation
   */
  async listBcProductionOrderLines(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List BC Production Order Lines for dropdown'
      #swagger.description = 'Retrieves matched BC Released Production Order Line options for QR generation. Only lines mapped to published panel products are returned.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query',
        required: false,
        description: 'Search keyword matched against BC Production Order No., BC Item No., description, or second description',
        example: 'RPO-JGP26',
        '@schema': { type: 'string', nullable: false, example: 'RPO-JGP26' }
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        required: false,
        description: 'Existing result limit: omitted uses DROPDOWN_DEFAULT_PAGE_SIZE and supplied values must be positive integers up to DROPDOWN_MAX_PAGE_SIZE (both default to 100). No pagination.',
        example: 20,
        '@schema': { type: 'integer', nullable: false, minimum: 1, example: 20 }
      }
      #swagger.parameters['ProductMasterId'] = {
        in: 'query',
        required: false,
        description: 'Optional local Product Master ID filter for narrowing matched BC Production Order lines',
        example: '01947b99-1111-7890-a1b2-c3d4e5f67890',
        '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-1111-7890-a1b2-c3d4e5f67890' }
      }
      #swagger.parameters['ItemId'] = {
        in: 'query',
        required: false,
        description: 'Optional local Item ID filter for narrowing matched BC Production Order lines',
        example: '01947b99-4444-7890-a1b2-c3d4e5f67890',
        '@schema': { type: 'string', format: 'uuid', nullable: false, example: '01947b99-4444-7890-a1b2-c3d4e5f67890' }
      }
      #swagger.parameters['hasPositiveRemainingQuantity'] = {
        in: 'query',
        required: false,
        description: 'Optional filter. true returns lines with BC remaining quantity greater than zero; false returns lines with zero/negative remaining quantity. Omit to ignore remaining quantity.',
        example: true,
        '@schema': { type: 'boolean', nullable: false, example: true }
      }
      #swagger.responses[200] = {
        description: 'BC Production Order Line dropdown options retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Success response message", example: "Data retrieved successfully" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "Matched BC Released Production Order Line dropdown options",
                  example: [],
                  items: {
                    type: "object",
                    required: ["minPcsPerBundle", "maxPcsPerBundle"],
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Local BC Released Production Order Line ID", example: "01947b99-aa01-7890-a1b2-c3d4e5f67890" },
                      label: { type: "string", nullable: false, description: "Human-readable dropdown label", example: "RPO-JGP26-00001 - Line 10000 - PS10064076003000W30 - Wall Panel 100mm" },
                      prodOrderNo: { type: "string", nullable: false, description: "BC Released Production Order No.", example: "RPO-JGP26-00001" },
                      lineNo: { type: "integer", nullable: false, description: "BC Production Order Line No.", example: 10000 },
                      itemNo: { type: "string", nullable: true, description: "BC Item No. on the production line", example: "PS10064076003000W30" },
                      description: { type: "string", nullable: true, description: "BC production line description", example: "Wall Panel 100mm" },
                      description2: { type: "string", nullable: true, description: "BC production line second description", example: "3000MM" },
                      quantity: { type: "number", nullable: true, description: "BC line quantity in primary UOM", example: 120 },
                      uom: { type: "string", nullable: true, description: "BC primary unit of measure code", example: "M2" },
                      uom2nd: { type: "string", nullable: true, description: "BC second unit of measure code used for local PCS quantity", example: "PC" },
                      quantity2nd: { type: "number", nullable: true, description: "BC line quantity in second UOM", example: 40 },
                      finishedQuantity: { type: "number", nullable: true, description: "BC finished quantity in primary UOM", example: 10 },
                      remainingQuantity: { type: "number", nullable: true, description: "BC remaining quantity in primary UOM", example: 110 },
                      locationCode: { type: "string", nullable: true, description: "BC location code for the production line", example: "MAIN" },
                      ItemId: { type: "string", format: "uuid", nullable: false, description: "Mapped local Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                      ProductMasterId: { type: "string", format: "uuid", nullable: false, description: "Mapped local Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                      itemCode: { type: "string", nullable: false, description: "Mapped local item code", example: "PS10064076003000W30" },
                      lengthMm: { type: "integer", nullable: true, description: "Mapped local item length in millimeters", example: 3000 },
                      productCode: { type: "string", nullable: false, description: "Mapped local Product Master code", example: "PX1006407600XXXXW30" },
                      productName: { type: "string", nullable: false, description: "Mapped local Product Master name", example: "Panel PX 100mm" },
                      displaySpecification: { type: "string", nullable: true, description: "Mapped local Product Master display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                      minPcsPerBundle: { type: "integer", nullable: true, description: "Thickness-derived target minimum PCS per automatic bundle. Always present; null means no configured target. Smaller remainders are allowed; this does not introduce minimum validation to real Create QR.", example: 4 },
                      maxPcsPerBundle: { type: "integer", nullable: true, description: "Thickness-derived maximum pieces per QR Generator bundle, before the mapped Item length exception. Always present; null means no configured thickness cap. For a valid mapped Item lengthMm below 500 mm, this cap is not enforced. Other bundle quantity rules still apply.", example: 6 }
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
    const data = await listBcProductionOrderLinesDropdownUseCase.execute(req.query)

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

  /**
   * GET /dropdown/bc/resources
   * List BC Resources for Actual Resource selection
   */
  async listBcResources(req: Request, res: Response, next: NextFunction) {
    /*
      #swagger.tags = ['Dropdown']
      #swagger.summary = 'List BC Resources for dropdown'
      #swagger.description = 'Retrieves BC Resource options for Actual Resource selection.'
      #swagger.security = [{ bearerAuth: [] }]
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Search keyword matched against BC Resource No., name, or second name',
        example: 'RES'
      }
      #swagger.parameters['pageSize'] = {
        in: 'query',
        type: 'integer',
        nullable: true,
        description: 'Maximum number of dropdown options to return',
        example: 20
      }
      #swagger.responses[200] = {
        description: 'BC Resource dropdown options retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Success response message", example: "Data retrieved successfully" },
                data: {
                  type: "array",
                  nullable: false,
                  description: "BC Resource dropdown options for Actual Resource selection",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", format: "uuid", nullable: false, description: "Local BC Resource row ID", example: "01947b99-bb01-7890-a1b2-c3d4e5f67890" },
                      value: { type: "string", nullable: false, description: "BC Resource No. submitted as Actual Resource code", example: "RES-001" },
                      no: { type: "string", nullable: false, description: "BC Resource No.", example: "RES-001" },
                      name: { type: "string", nullable: true, description: "BC Resource name", example: "Cutting Line A" },
                      name2: { type: "string", nullable: true, description: "BC Resource second name", example: "Shift 1" },
                      label: { type: "string", nullable: false, description: "Human-readable dropdown label", example: "RES-001 - Cutting Line A" }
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
    const data = await listBcResourcesDropdownUseCase.execute(req.query)

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data,
    })
  }

}

export const dropdownController = new DropdownController()

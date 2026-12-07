import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
  getCustomerUseCase,
  listCustomersUseCase,
  updateCustomerUseCase,
} from '../../usecases/customer'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'
import { serviceUnavailable } from '../../helpers/ErrorHelper'

const rejectCustomerAdminLifecycle = () => {
  throw serviceUnavailable('CustomerManagementUnderMaintenance')
}

/**
 * CustomerController - Customer (Company) management endpoints
 * Note: Customer is a company entity, not a user account
 */
export default class CustomerController extends ApiController {
  /**
   * Create a new customer (company)
   */
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Create a new customer (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy manual Customer create contract; the endpoint currently returns 503 because Customers are managed from Business Central sync/import.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Legacy manual Customer data. Currently ignored because this endpoint returns 503.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["registrationNumber", "company", "name", "email"],
              properties: {
                registrationNumber: { type: "string", nullable: false, example: "C-00001", description: "Customer No. / system customer identity. For BC customers this is BC no. Must be unique and max 20 characters.", maxLength: 20 },
                company: { type: "string", nullable: false, example: "PT Acme Corp", description: "Customer company name. Must be unique.", maxLength: 150 },
                name: { type: "string", nullable: false, example: "John Doe", description: "Primary customer contact or PIC name.", maxLength: 120 },
                email: { type: "string", format: "email", nullable: false, example: "pic@acme.com", description: "PIC email for manual app-created customers. Required for manual create and not used for login.", maxLength: 254 },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], nullable: false, default: "ACTIVE", example: "ACTIVE", description: "Customer status. Defaults to ACTIVE when omitted." },
                phone: { type: "string", nullable: true, example: "+62812345678", description: "Customer phone number.", maxLength: 30 },
                postalCode: { type: "string", nullable: true, example: "12345", description: "Customer postal code.", maxLength: 20 },
                fullAddress: { type: "string", nullable: true, example: "Jl. Example No. 123", description: "Customer full address.", maxLength: 500 },
                otherDetails: { type: "string", nullable: true, example: "Preferred delivery window: morning", description: "Additional customer notes or operational details." }
              }
            },
            examples: {
              "Manual Customer": {
                summary: "Create manual customer",
                description: "Legacy manual customer create payload. Currently ignored because Customers are managed from Business Central.",
                value: {
                  registrationNumber: "C-00001",
                  company: "PT Acme Corp",
                  name: "John Doe",
                  email: "pic@acme.com",
                  status: "ACTIVE",
                  phone: "+62812345678",
                  postalCode: "12345",
                  fullAddress: "Jl. Example No. 123",
                  otherDetails: "Preferred delivery window: morning"
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Legacy response if manual Customer creation is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data created successfully", description: "Success message" },
                data: { 
                  type: "object",
                  nullable: false,
                  description: "Created customer summary.",
                  properties: {
                    id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-9999-7def-8abc-customeridxx", description: "Customer ID" },
                    registrationNumber: { type: "string", nullable: false, example: "C-00001", description: "Customer No. / system customer identity.", maxLength: 20 }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[503] = {
        description: 'Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual create path if Customer lifecycle is re-enabled:
    // call createCustomerUseCase.execute(req.body), then return 201 DataCreatedSuccessfully.
    rejectCustomerAdminLifecycle()
  }

  /**
   * Get a single customer by ID
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Get a customer by ID'
      #swagger.description = 'Retrieves a single customer (company) with optional list of associated accounts.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Customer ID (UUID)',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }
      #swagger.parameters['deletedScope'] = {
        in: 'query',
        type: 'string',
        enum: ['active', 'deleted', 'all'],
        nullable: true,
        description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
        example: 'active'
      }

      #swagger.responses[200] = {
        description: 'Customer retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                    registrationNumber: { type: "string", example: "C-00001", description: "Customer No. / system customer identity.", maxLength: 20 },
                    businessRegistrationNumber: { type: "string", nullable: true, example: "202401234H", description: "Business Registration No. sourced from BC gstUEN. Nullable, non-unique, and read-only in E-Ordering.", maxLength: 50 },
                    company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                    name: { type: "string", example: "John Doe", description: "PIC Name" },
                    email: { type: "string", format: "email", example: "pic@acme.com", description: "PIC Email", nullable: true },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                    phone: { type: "string", example: "+62812345678", description: "Phone Number", nullable: true },
                    postalCode: { type: "string", example: "12345", description: "Postal Code", nullable: true },
                    fullAddress: { type: "string", example: "Jl. Jendral Sudirman No. 1", description: "Full Address", nullable: true },
                    otherDetails: { type: "string", example: "Preferred delivery window: morning", description: "Other Details", nullable: true },
                    externalKey: { type: "string", nullable: true, example: "BC:CUSTOMER:C-00001", description: "External idempotency key for BC-linked customers. Null for manual customers.", maxLength: 191 },
                    createdAt: { type: "string", format: "date-time", example: "2026-07-10T02:30:00.000Z", description: "Creation Timestamp" },
                    updatedAt: { type: "string", format: "date-time", example: "2026-07-10T03:00:00.000Z", description: "Last Update Timestamp", nullable: true },
                    deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the customer is still active.", nullable: true, example: null },
                    accountCount: { type: "integer", example: 3, description: "Total accounts (users) under this customer" },
                    projectCount: { type: "integer", example: 5, description: "Total projects under this customer" },
                    Projects: {
                      type: "array",
                      description: "List of associated projects",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", example: "01942b3a-9999-7def-8abc-projectidxxx", description: "Project ID" },
                          code: { type: "string", example: "CODEZERO", description: "Project Code" },
                          name: { type: "string", example: "Project Alpha", description: "Project Name" },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Project lifecycle status" },
                          bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used to guard new transactions" }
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
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const deletedScope = softDeleteQueryHelper.resolveDeletedScope(req.query)
    const result = await getCustomerUseCase.execute(id, deletedScope)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * List all customers with pagination
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'List all customers'
      #swagger.description = 'Retrieves a paginated list of customers (companies).'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by company, name, Customer No., or Business Registration No.',
        example: 'Acme'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['ACTIVE', 'INACTIVE'],
        description: 'Filter by status',
        example: 'ACTIVE'
      }
      #swagger.parameters['deletedScope'] = {
        in: 'query',
        type: 'string',
        enum: ['active', 'deleted', 'all'],
        nullable: true,
        description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
        example: 'active'
      }

      #swagger.responses[200] = {
        description: 'Customers retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  properties: {
                    count: { type: "integer", example: 50, description: "Total records" },
                    records: { 
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                          registrationNumber: { type: "string", example: "C-00001", description: "Customer No. / system customer identity.", maxLength: 20 },
                          businessRegistrationNumber: { type: "string", nullable: true, example: "202401234H", description: "Business Registration No. sourced from BC gstUEN. Nullable, non-unique, and read-only in E-Ordering.", maxLength: 50 },
                          company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                          name: { type: "string", example: "John Doe", description: "PIC Name" },
                          email: { type: "string", format: "email", example: "pic@acme.com", description: "PIC Email", nullable: true },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                          phone: { type: "string", example: "+62812345678", description: "Phone Number", nullable: true },
                          externalKey: { type: "string", nullable: true, example: "BC:CUSTOMER:C-00001", description: "External idempotency key for BC-linked customers. Null for E-Ordering customers.", maxLength: 191 },
                          createdAt: { type: "string", format: "date-time", example: "2026-07-10T02:30:00.000Z", description: "Creation Timestamp" },
                          deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the customer is still active.", nullable: true, example: null }
                        }
                      }
                    },
                    page: { type: "integer", example: 1, description: "Current Page" },
                    pageSize: { type: "integer", example: 10, description: "Items per Page" },
                    pageNum: { type: "integer", example: 5, description: "Total Pages" }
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
    const result = await listCustomersUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update an existing customer
   */
  async handleUpdate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Update a customer'
      #swagger.description = 'Updates customer (company) data. PN revision restricts Customer Admin edits to E-Ordering-owned fields; BC-owned fields are read-only.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Customer ID (UUID)',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                registrationNumber: { type: "string", nullable: false, example: "C-00001", description: "Customer No. / system customer identity. BC-owned and read-only for BC-synced customers.", maxLength: 20 },
                businessRegistrationNumber: { type: "string", nullable: true, example: "202401234H", description: "Business Registration No. sourced from BC gstUEN. Nullable, non-unique, and read-only in E-Ordering.", maxLength: 50 },
                company: { type: "string", nullable: false, example: "PT Acme Updated", description: "Customer company name. Must be unique.", maxLength: 150 },
                name: { type: "string", nullable: false, example: "Jane Doe", description: "Primary customer contact or PIC name.", maxLength: 120 },
                email: { type: "string", format: "email", nullable: false, example: "pic.updated@acme.com", description: "PIC email for manual app updates. Optional on partial update, but cannot be null when provided.", maxLength: 254 },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], nullable: false, example: "ACTIVE", description: "Customer status." },
                phone: { type: "string", maxLength: 30, nullable: true, example: "+6281299998888", description: "Customer phone number. Send null to clear the phone." },
                postalCode: { type: "string", maxLength: 20, nullable: true, example: "12910", description: "Customer postal code. Send null to clear the postal code." },
                fullAddress: { type: "string", nullable: true, example: "Jl. Updated No. 45", description: "Customer full address.", maxLength: 500 },
                otherDetails: { type: "string", nullable: true, example: "Updated customer operational note", description: "Additional customer notes or operational details." }
              }
            },
            examples: {
              "Update Customer Admin Fields": {
                summary: "Update E-Ordering-owned customer fields",
                description: "Customer Admin updates are restricted to E-Ordering-owned fields.",
                value: {
                  status: "ACTIVE",
                  otherDetails: "Updated customer operational note"
                }
              },
              "Update BC-linked Customer": {
                summary: "Update E-Ordering-owned customer details",
                description: "For BC-owned customer data, only E-Ordering-owned fields such as status and otherDetails are editable.",
                value: {
                  status: "INACTIVE",
                  otherDetails: "Updated customer operational note"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Customer updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data updated successfully", description: "Success message" }
              }
            }
          }
        }
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    await updateCustomerUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Soft-delete a customer (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Customer soft-delete contract; the endpoint currently returns 503 because Customers are managed from Business Central sync/import.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Customer ID (UUID)',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual Customer deletion is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[503] = {
        description: 'Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual delete path if Customer lifecycle is re-enabled:
    // call softDeleteCustomerUseCase.execute(req.params.id), then return DataDeletedSuccessfully.
    rejectCustomerAdminLifecycle()
  }

  async handleBulkDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Bulk soft-delete customers (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Customer bulk soft-delete contract; the endpoint currently returns 503 because Customers are managed from Business Central sync/import.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Legacy bulk delete payload. Currently ignored because this endpoint returns 503.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: {
                  type: "array",
                  description: "Customer IDs to soft-delete. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Customer ID",
                    example: "01942b3a-5678-7def-8abc-987654321abc"
                  },
                  example: ["01942b3a-5678-7def-8abc-987654321abc", "01942b3a-5678-7def-8abc-987654321abd"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual bulk Customer deletion is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total customers soft-deleted", example: 2 }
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
        description: 'Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual bulk delete path if Customer lifecycle is re-enabled:
    // call bulkSoftDeleteCustomerUseCase.execute(req.body), then return DataDeletedSuccessfully.
    rejectCustomerAdminLifecycle()
  }

  async handleRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Restore a soft-deleted customer (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Customer restore contract; the endpoint currently returns 503 because Customers are managed from Business Central sync/import.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Customer ID (UUID)',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual Customer restore is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[503] = {
        description: 'Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual restore path if Customer lifecycle is re-enabled:
    // call restoreCustomerUseCase.execute(req.params.id), then return DataUpdatedSuccessfully.
    rejectCustomerAdminLifecycle()
  }

  async handleBulkRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Customer']
      #swagger.summary = 'Bulk restore customers (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Customer bulk restore contract; the endpoint currently returns 503 because Customers are managed from Business Central sync/import.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Legacy bulk restore payload. Currently ignored because this endpoint returns 503.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: {
                  type: "array",
                  description: "Customer IDs to restore. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Customer ID",
                    example: "01942b3a-5678-7def-8abc-987654321abc"
                  },
                  example: ["01942b3a-5678-7def-8abc-987654321abc", "01942b3a-5678-7def-8abc-987654321abd"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual bulk Customer restore is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total customers restored", example: 2 }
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
        description: 'Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Customer manual create/delete lifecycle is temporarily unavailable because Customer data is managed from Business Central",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual bulk restore path if Customer lifecycle is re-enabled:
    // call bulkRestoreCustomerUseCase.execute(req.body), then return DataUpdatedSuccessfully.
    rejectCustomerAdminLifecycle()
  }
}

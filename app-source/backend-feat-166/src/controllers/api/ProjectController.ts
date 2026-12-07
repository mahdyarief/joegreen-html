import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
  bulkRestoreProjectUseCase,
  getProjectUseCase,
  listProjectsUseCase,
  restoreProjectUseCase,
  updateProjectUseCase,
  assignAccountsToProjectUseCase,
  unassignAccountsFromProjectUseCase,
  listAllowedProductsUseCase,
  updateAllowedProductsUseCase,
  updateAllowedProductSelfCollectionUseCase,
} from '../../usecases/project'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'
import { serviceUnavailable } from '../../helpers/ErrorHelper'

/**
 * ProjectController - Manage customer projects
 */
export default class ProjectController extends ApiController {
  /**
   * Create a new project
   */
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Create a new project (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy manual Project create contract; the endpoint currently returns 503 because Projects are managed from Business Central BSO import/sync.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Legacy manual Project data. Currently ignored because this endpoint returns 503.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["code", "name", "CustomerId", "siteAddress"],
              properties: {
                code: {
                  type: "string",
                  nullable: false,
                  example: "PRJ-CUSTOM-001",
                  description: "Project code (max 20 chars, unique)",
                  maxLength: 20
                },
                name: {
                  type: "string",
                  nullable: false,
                  example: "Project Alpha",
                  description: "Project name (max 150 chars)",
                  maxLength: 150
                },
                CustomerId: {
                  type: "string",
                  format: "uuid",
                  nullable: false,
                  example: "01942b3a-5678-7def-8abc-987654321abc",
                  description: "Customer ID (UUID)"
                },
                status: {
                  type: "string",
                  nullable: true,
                  enum: ["ACTIVE", "INACTIVE"],
                  example: "ACTIVE",
                  description: "Project status. Defaults to ACTIVE."
                },
                siteAddress: {
                  type: "string",
                  nullable: false,
                  example: "Jl. Sudirman No. 1, Jakarta",
                  description: "Delivery/site address (max 500 chars)",
                  maxLength: 500
                },
                postalCode: {
                  type: "string",
                  nullable: true,
                  example: "12345",
                  description: "Postal code (max 20 chars)",
                  maxLength: 20
                },
                shipToContact: {
                  type: "string",
                  nullable: true,
                  example: "Site PIC",
                  description: "Ship-to contact (max 100 chars)",
                  maxLength: 100
                },
                notes: {
                  type: "string",
                  nullable: true,
                  example: "Priority project for Q1",
                  description: "Additional notes"
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Legacy response if manual Project creation is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Project created successfully", description: "Success message" },
                data: {
                  type: "object",
                  nullable: false,
                  properties: {
                    id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-9999-7def-8abc-projectidxxx", description: "Project ID" },
                    code: { type: "string", nullable: false, example: "PRJ-CUSTOM-001", description: "Project code" }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[503] = {
        description: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Project manual create/delete is temporarily unavailable because projects are managed from Business Central.",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual create path if Project lifecycle is re-enabled:
    // call createProjectUseCase.execute(req.body), then return 201 ProjectCreatedSuccessfully.
    throw serviceUnavailable('ProjectManagementUnderMaintenance')
  }

  /**
   * Get a project by ID
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Get project by ID'
      #swagger.description = 'Retrieves a single project with customer info, account count, allowed product count, assigned accounts, and self-collection summary.'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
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
        description: 'Project retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  nullable: false,
                  description: "Project detail response",
                  properties: {
                    id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-9999-7def-8abc-projectidxxx", description: "Project ID" },
                    code: { type: "string", nullable: false, maxLength: 20, example: "JOE/QF/2896/FR1.6/C", description: "Project Code. For BC-owned Projects this comes from BC BSO projectcode, not BSO No." },
                    bcBlanketOrderNo: { type: "string", nullable: true, maxLength: 20, example: "BSO-JGMPL18-00084", description: "BC BSO No. Stored separately from Project Code and used by SO staging as blanketOrderNo." },
                    name: { type: "string", nullable: false, maxLength: 150, example: "2 DRAYCOTT PARK \" HAMPTON COURT\"", description: "Project Name. For BC-owned Projects this comes from BC BSO projectName or falls back to Project Code, then BSO No." },
                    status: { type: "string", nullable: false, enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Project status" },
                    bsoStatus: { type: "string", nullable: false, enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used to guard new transactions. Completed Projects remain visible for history/audit." },
                    siteAddress: { type: "string", nullable: false, maxLength: 500, example: "Hampton Court", description: "Project site address. For BC-owned Projects this is populated from BC shipToAddress2 and remains editable for MVP, but BC sync/import overwrites it." },
                    postalCode: { type: "string", maxLength: 20, example: "259385", description: "Project postal code. For BC-owned Projects this is populated from BC shipToPostCode and remains editable for MVP, but BC sync/import overwrites it.", nullable: true },
                    shipToContact: { type: "string", maxLength: 100, example: "Site PIC", description: "Project ship-to contact. For BC-owned Projects this is populated from BC shipToContact and remains editable for MVP, but BC sync/import overwrites it.", nullable: true },
                    notes: { type: "string", example: "Priority project", description: "Notes", nullable: true },
                    createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-07-31T03:00:00.000Z", description: "Creation timestamp" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, example: "2026-07-31T04:00:00.000Z", description: "Last update timestamp" },
                    deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the project is still active.", nullable: true, example: null },
                    Customer: {
                      type: "object",
                      nullable: false,
                      description: "Customer details",
                      properties: {
                        id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                        company: { type: "string", nullable: false, example: "PT ABC Indonesia", description: "Company name" },
                        registrationNumber: { type: "string", nullable: false, example: "C-00217", description: "Customer No. / system customer identity" },
                        name: { type: "string", nullable: false, example: "Budi Santoso", description: "Customer name" },
                        phone: { type: "string", example: "+62 812-3456-7890", description: "Customer phone", nullable: true }
                      }
                    },
                    Accounts: {
                      type: "array",
                      nullable: false,
                      description: "List of assigned accounts",
                      example: [{ id: "01942b3a-9999-7def-8abc-accountidxxx", fullName: "John Doe", email: "user@example.com", status: "ACTIVE", Role: { id: "019bc01c-0bcc-744f-83e0-5643f68d4380", name: "Admin" } }],
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-9999-7def-8abc-accountidxxx", description: "Account ID" },
                          fullName: { type: "string", nullable: false, example: "John Doe", description: "Full name" },
                          email: { type: "string", nullable: false, example: "user@example.com", description: "Email address" },
                          status: { type: "string", nullable: false, enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Account status" },
                          Role: {
                            type: "object",
                            nullable: false,
                            description: "Account role summary",
                            properties: {
                              id: { type: "string", format: "uuid", nullable: false, example: "019bc01c-0bcc-744f-83e0-5643f68d4380", description: "Role ID" },
                              name: { type: "string", nullable: true, example: "Admin", description: "Role name" }
                            }
                          }
                        }
                      }
                    },
                    externalKey: { type: "string", nullable: true, description: "External BC identity for BC-owned projects. Uses BC:BSO:{no}.", example: "BC:BSO:BSO-JGMPL18-00084" },
                    accountCount: { type: "integer", nullable: false, example: 5, description: "Total number of accounts assigned" },
                    allowedProductCount: { type: "integer", nullable: false, example: 10, description: "Total number of allowed products" },
                    selfCollectionMode: {
                      type: "string",
                      nullable: false,
                      enum: ["NONE", "ACCESSORY_ONLY", "PANEL_ONLY", "BOTH"],
                      example: "BOTH",
                      description: "Derived project self-collection capability based on allowed products with selfCollectionEnabled=true. NONE means no allowed product is enabled for self collection, ACCESSORY_ONLY means only accessory products are enabled, PANEL_ONLY means only panel products are enabled, and BOTH means both categories are enabled."
                    }
                  }
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const deletedScope = softDeleteQueryHelper.resolveDeletedScope(req.query)
    const result = await getProjectUseCase.execute(id, deletedScope)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * List all projects with pagination
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'List all projects'
      #swagger.description = 'Retrieves a paginated list of projects with optional filters.'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by project name, Project Code, or BC BSO No.',
        example: 'BSO-JGMPL18'
      }
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        type: 'string',
        format: 'uuid',
        description: 'Filter by customer ID',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        enum: ['ACTIVE', 'INACTIVE'],
        description: 'Filter by status',
        example: 'ACTIVE'
      }
      #swagger.parameters['bsoStatus'] = {
        in: 'query',
        type: 'string',
        enum: ['IN_PROGRESS', 'COMPLETED'],
        nullable: true,
        description: 'Optional filter by canonical EO BSO business status.',
        example: 'IN_PROGRESS'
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
        description: 'Projects retrieved successfully',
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
                          id: { type: "string", format: "uuid", example: "01942b3a-9999-7def-8abc-projectidxxx", description: "Project ID" },
                          code: { type: "string", maxLength: 20, example: "JOE/QF/2896/FR1.6/C", description: "Project Code. For BC-owned projects this comes from BC BSO projectcode." },
                          bcBlanketOrderNo: { type: "string", nullable: true, maxLength: 20, example: "BSO-JGMPL18-00084", description: "BC BSO No. Stored separately from Project Code and used by SO staging." },
                          externalKey: { type: "string", nullable: true, example: "BC:BSO:BSO-JGMPL18-00084", description: "External BC identity for BC-owned projects" },
                          name: { type: "string", maxLength: 150, example: "Project Alpha", description: "Project Name. For BC-owned projects this comes from BSO projectName or falls back to Project Code, then BSO No." },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                          bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used to guard new transactions. Completed Projects remain visible for history/audit." },
                          postalCode: { type: "string", maxLength: 20, example: "259385", description: "Postal code", nullable: true },
                          shipToContact: { type: "string", nullable: true, maxLength: 100, example: "Site PIC", description: "Ship-to contact" },
                          createdAt: { type: "string", format: "date-time", description: "Creation Timestamp" },
                          updatedAt: { type: "string", format: "date-time", description: "Last Update Timestamp", nullable: true },
                          deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the project is still active.", nullable: true, example: null },
                          Customer: {
                            type: "object",
                            nullable: true,
                            description: "Customer details",
                            properties: {
                              id: { type: "string", format: "uuid", example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                              company: { type: "string", example: "PT ABC Indonesia", description: "Company name" },
                              registrationNumber: { type: "string", example: "CUST-0001", description: "Customer No. / system customer identity" },
                              name: { type: "string", example: "Budi Santoso", description: "PIC Name" }
                            }
                          },
                          accountCount: { type: "integer", example: 5, description: "Total number of accounts assigned" },
                          allowedProductCount: { type: "integer", example: 10, description: "Total number of allowed products" }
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
    const result = await listProjectsUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update an existing project
   */
  async handleUpdate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Update a project'
      #swagger.description = 'Updates local-owned project fields only. Project code, name, customer, and BC BSO linkage are managed by Business Central import/sync.'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }
 
      #swagger.requestBody = {
        required: true,
        description: 'Local-owned project fields',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["status", "siteAddress"],
              properties: {
                status: { 
                  type: "string", 
                  nullable: false,
                  enum: ["ACTIVE", "INACTIVE"],
                  example: "ACTIVE",
                  description: "Local project status. BC sync may also set a project inactive when the source BSO is no longer present."
                },
                siteAddress: { 
                  type: "string", 
                  nullable: false,
                  example: "Jl. Sudirman No. 2, Jakarta",
                  maxLength: 500,
                  description: "Local delivery/site address managed in E-Ordering."
                },
                postalCode: {
                  type: "string",
                  nullable: true,
                  example: "259385",
                  maxLength: 20,
                  description: "Local postal code managed in E-Ordering. For BC-owned Projects this is overwritten by BC sync/import in MVP."
                },
                shipToContact: {
                  type: "string",
                  nullable: true,
                  example: "Site PIC",
                  maxLength: 100,
                  description: "Local ship-to contact managed in E-Ordering. For BC-owned Projects this is overwritten by BC sync/import in MVP."
                },
                notes: { 
                  type: "string", 
                  nullable: true,
                  example: "Updated notes",
                  description: "Local notes managed in E-Ordering."
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[200] = {
        description: 'Project updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Project updated successfully", description: "Success message" }
              }
            }
          }
        }
      }
 
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    await updateProjectUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('ProjectUpdatedSuccessfully'),
    })
  }

  async handleDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Soft-delete a project (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Project soft-delete contract; the endpoint currently returns 503 because Projects are managed from Business Central BSO import/sync.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual Project deletion is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Data deleted successfully" }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[503] = {
        description: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Project manual create/delete is temporarily unavailable because projects are managed from Business Central.",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual delete path if Project lifecycle is re-enabled:
    // call softDeleteProjectUseCase.execute(req.params.id), then return DataDeletedSuccessfully.
    throw serviceUnavailable('ProjectManagementUnderMaintenance')
  }

  async handleBulkDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Bulk soft-delete projects (deprecated)'
      #swagger.deprecated = true
      #swagger.description = 'Deprecated/currently unavailable. This is the legacy Project bulk soft-delete contract; the endpoint currently returns 503 because Projects are managed from Business Central BSO import/sync.'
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
                  nullable: false,
                  description: "Project IDs to soft-delete. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Project ID",
                    example: "01942b3a-9999-7def-8abc-projectidxxx"
                  },
                  example: ["01942b3a-9999-7def-8abc-projectidxxx", "01942b3a-9999-7def-8abc-projectidyyy"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Legacy response if manual bulk Project deletion is re-enabled.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, description: "Success message", example: "Data deleted successfully" },
                data: {
                  type: "object",
                  nullable: false,
                  properties: {
                    count: { type: "integer", nullable: false, description: "Total projects soft-deleted", example: 2 }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[503] = {
        description: 'Project manual create/delete is temporarily unavailable because projects are managed from Business Central.',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  example: "Project manual create/delete is temporarily unavailable because projects are managed from Business Central.",
                  description: "Service unavailable message"
                }
              }
            }
          }
        }
      }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    // Legacy manual bulk delete path if Project lifecycle is re-enabled:
    // call bulkSoftDeleteProjectUseCase.execute(req.body), then return DataDeletedSuccessfully.
    throw serviceUnavailable('ProjectManagementUnderMaintenance')
  }

  async handleRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Restore a soft-deleted project'
      #swagger.description = 'Restores one previously soft-deleted project by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }

      #swagger.responses[200] = {
        description: 'Project restored successfully',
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    await restoreProjectUseCase.execute(req.params.id)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleBulkRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Bulk restore projects'
      #swagger.description = 'Restores multiple soft-deleted projects in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: {
                  type: "array",
                  description: "Project IDs to restore. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Project ID",
                    example: "01942b3a-9999-7def-8abc-projectidxxx"
                  },
                  example: ["01942b3a-9999-7def-8abc-projectidxxx", "01942b3a-9999-7def-8abc-projectidyyy"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Projects restored successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total projects restored", example: 2 }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await bulkRestoreProjectUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * Assign accounts to a project
   */
  async handleAssignAccounts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Assign accounts to a project'
      #swagger.description = 'Assigns customer accounts to a project. Add-only behavior (existing assignments are preserved).'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Project ID (UUID)'
      }
 
      #swagger.requestBody = {
        required: true,
        description: 'Account IDs to assign',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["AccountIds"],
              properties: {
                AccountIds: { 
                  type: "array", 
                  items: { type: "string", format: "uuid" },
                  example: ["01942b3a-9999-7def-8abc-accountidxxx"],
                  description: "Array of Account IDs to assign"
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[200] = {
        description: 'Accounts assigned successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Accounts assigned successfully", description: "Success message" },
                data: { 
                  type: "object",
                  properties: {
                    assignedCount: { type: "integer", example: 3, description: "Number of accounts assigned" }
                  }
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const result = await assignAccountsToProjectUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('AccountsAssignedSuccessfully'),
      data: result,
    })
  }

  /**
   * Unassign accounts from a project
   */
  async handleUnassignAccounts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Unassign accounts from a project'
      #swagger.description = 'Removes account assignments from a project. Remove-only behavior.'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        nullable: false,
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }
 
      #swagger.requestBody = {
        required: true,
        description: 'Account IDs to unassign',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["AccountIds"],
              properties: {
                AccountIds: { 
                  type: "array", 
                  items: { type: "string", format: "uuid" },
                  nullable: false,
                  example: ["01942b3a-aaaa-7def-8abc-111111111111", "01942b3a-bbbb-7def-8abc-222222222222"],
                  description: "Array of Account IDs to unassign (must belong to the same customer as the project)"
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[200] = {
        description: 'Accounts unassigned successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Accounts unassigned successfully", description: "Success message" },
                data: { 
                  type: "object",
                  nullable: false,
                  properties: {
                    removedCount: { type: "integer", example: 2, description: "Number of assignments removed" }
                  }
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const result = await unassignAccountsFromProjectUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('AccountsUnassignedSuccessfully'),
      data: result,
    })
  }

  /**
   * List allowed products for a project
   */
  async handleListAllowedProducts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'List allowed products for a project'
      #swagger.description = 'Retrieves list of published products with allowed status (isAllowed) for the project. For allowed products, the response also includes selfCollectionEnabled and BC BSO line summary with active/inactive line status, without quantity/outstanding quantity.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }
      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by product code or name',
        example: 'Panel'
      }
      #swagger.parameters['category'] = {
        in: 'query',
        type: 'string',
        enum: ['PANEL', 'ACCESSORY'],
        description: 'Filter by product category',
        example: 'PANEL'
      }
      #swagger.parameters['isAllowed'] = {
        in: 'query',
        type: 'string',
        enum: ['true', 'false'],
        description: 'Filter by allowed status. Default (when omitted): all published products. Use true for allowed only; false for not-allowed only.',
        example: 'true'
      }

      #swagger.responses[200] = {
        description: 'Allowed products retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", nullable: false, example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Paginated allowed product list for the selected project",
                  properties: {
                    count: { type: "integer", nullable: false, example: 50, description: "Total number of matching products" },
                      records: {
                        type: "array",
                        nullable: false,
                        description: "List of published products with project allowance flags",
                        example: [
                          {
                            id: "01942b3a-1111-7def-8abc-productidxxx",
                            code: "PX1006407600XXXXW30",
                            name: "Panel PX 100mm",
                            description: "High-strength panel",
                            category: "PANEL",
                            displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
                            dryWeightPerM2: 12.5,
                            unitWeightKg: null,
                            status: "PUBLISHED",
                            isAllowed: true,
                            selfCollectionEnabled: true,
                            bsoLineCount: 2,
                            bsoLineSummary: [
                              {
                                bcBlanketOrderNo: "BSO-JGP26-00001",
                                bcBlanketOrderLineNo: 10000,
                                bcBlanketOrderLineItemNo: "ITEM001",
                                lengthMm: 3000,
                                status: "ACTIVE"
                              },
                              {
                                bcBlanketOrderNo: "BSO-JGP26-00001",
                                bcBlanketOrderLineNo: 20000,
                                bcBlanketOrderLineItemNo: "ITEM002",
                                lengthMm: 3200,
                                status: "INACTIVE"
                              }
                            ]
                          }
                        ],
                        items: {
                          type: "object",
                          properties: {
                          id: { type: "string", format: "uuid", nullable: false, example: "01942b3a-1111-7def-8abc-productidxxx", description: "Product Master ID" },
                          code: { type: "string", nullable: false, example: "PX1006407600XXXXW30", description: "Product Code" },
                          name: { type: "string", nullable: false, example: "Panel PX 100mm", description: "Product Name" },
                          description: { type: "string", nullable: true, example: "High-strength accessory for mounting", description: "Optional product description" },
                          category: { type: "string", nullable: false, enum: ["PANEL", "ACCESSORY"], description: "Product Category", example: "ACCESSORY" },
                          displaySpecification: { type: "string", nullable: true, example: "100 x 64 x 7 x 600 mm (W30)", description: "Display specification shown in product lists" },
                          dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "[PANEL] Dry weight in kg/m2" },
                          unitWeightKg: { type: "number", nullable: true, example: 2.5, description: "[ACCESSORY] Unit weight in kg" },
                          status: { type: "string", nullable: false, enum: ["DRAFT", "PUBLISHED", "INACTIVE"], example: "PUBLISHED", description: "Product lifecycle status" },
                          isAllowed: { type: "boolean", nullable: false, description: "Whether the product is currently allowed for this project", example: true },
                          selfCollectionEnabled: { type: "boolean", nullable: false, description: "Whether self collection is enabled for this allowed product. Returns false for products that are not currently allowed in the selected project.", example: true },
                          bsoLineCount: { type: "integer", nullable: false, description: "Number of linked BSO lines returned in bsoLineSummary, including inactive BC lines for internal visibility", example: 2 },
                          bsoLineSummary: {
                            type: "array",
                            nullable: false,
                            description: "Linked BSO line summary including active and inactive BC line status. Does not include quantity or outstanding quantity.",
                            example: [
                              {
                                bcBlanketOrderNo: "BSO-JGP26-00001",
                                bcBlanketOrderLineNo: 10000,
                                bcBlanketOrderLineItemNo: "ITEM001",
                                lengthMm: 3000,
                                status: "ACTIVE"
                              }
                            ],
                            items: {
                              type: "object",
                              description: "Linked BSO line mapping summary for this allowed product",
                              properties: {
                                bcBlanketOrderNo: { type: "string", nullable: false, description: "BC BSO No.", example: "BSO-JGP26-00001" },
                                bcBlanketOrderLineNo: { type: "integer", nullable: false, description: "BC BSO line no.", example: 10000 },
                                bcBlanketOrderLineItemNo: { type: "string", nullable: true, description: "BC item no.", example: "ITEM001" },
                                lengthMm: { type: "integer", nullable: true, description: "Matched local item length in mm", example: 3000 },
                                status: { type: "string", nullable: false, enum: ["ACTIVE", "INACTIVE"], description: "BC line mapping status in E-Ordering. ACTIVE means the line was present in the latest BC Project sync/import; INACTIVE means the line is retained for visibility but is no longer selectable for SO.", example: "ACTIVE" }
                              }
                            }
                          }
                        }
                      }
                    },
                    page: { type: "integer", nullable: false, example: 1, description: "Current page number" },
                    pageSize: { type: "integer", nullable: false, example: 10, description: "Requested page size" },
                    pageNum: { type: "integer", nullable: false, example: 5, description: "Total number of pages" }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const result = await listAllowedProductsUseCase.execute(id, req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update allowed products for a project (PATCH delta)
   */
  async handleUpdateAllowedProducts(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Update allowed products for a project'
      #swagger.description = 'Add or remove products from the project whitelist for manually managed projects. BC-owned projects (externalKey is not null) reject manual add/remove because allowed products are generated from BC BSO lines. Use the self-collection endpoint to toggle self collection for existing allowed products.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                add: {
                  type: "array",
                  description: "List of Product IDs to add to whitelist",
                  items: { type: "string", format: "uuid" },
                  example: ["01942b3a-1111-7def-8abc-product1xxxx", "01942b3a-2222-7def-8abc-product2xxxx"]
                },
                remove: {
                  type: "array",
                  description: "List of Product IDs to remove from whitelist",
                  items: { type: "string", format: "uuid" },
                  example: ["01942b3a-3333-7def-8abc-product3xxxx"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Allowed products updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Allowed products updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    addedCount: { type: "integer", example: 2, description: "Number of products added" },
                    removedCount: { type: "integer", example: 1, description: "Number of products removed" }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[400] = { 
        description: 'Business rule or validation error (e.g. products not published, BC-owned project allowed products cannot be changed manually)',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Business rule or validation error message",
                  example: "Allowed products for this project are managed from Business Central and cannot be changed manually."
                }
              }
            }
          }
        }
      }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const result = await updateAllowedProductsUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('AllowedProductsUpdatedSuccessfully'),
      data: result,
    })
  }

  async handleUpdateAllowedProductSelfCollection(req: Request, res: Response) {
    /*
      #swagger.tags = ['Project']
      #swagger.summary = 'Update self collection flags for allowed products'
      #swagger.description = 'Bulk updates the self collection toggle for existing allowed products in a project. Only products that are already in the project allowed-product whitelist can be updated.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Project ID (UUID)',
        example: '01942b3a-9999-7def-8abc-projectidxxx'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["items"],
              properties: {
                items: {
                  type: "array",
                  nullable: false,
                  description: "List of allowed products to update for self collection eligibility",
                  items: {
                    type: "object",
                    description: "Self collection toggle update payload for one allowed product",
                    required: ["ProductMasterId", "selfCollectionEnabled"],
                    properties: {
                      ProductMasterId: {
                        type: "string",
                        format: "uuid",
                        nullable: false,
                        description: "Allowed Product Master ID that belongs to the selected project",
                        example: "01942b3a-1111-7def-8abc-product1xxxx"
                      },
                      selfCollectionEnabled: {
                        type: "boolean",
                        nullable: false,
                        description: "Whether self collection is enabled for this allowed product",
                        example: true
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Enable and Disable Toggles": {
                summary: "Bulk update self collection flags",
                description: "Enables self collection for one allowed panel product and disables it for another allowed accessory product",
                value: {
                  items: [
                    {
                      ProductMasterId: "01942b3a-1111-7def-8abc-product1xxxx",
                      selfCollectionEnabled: true
                    },
                    {
                      ProductMasterId: "01942b3a-2222-7def-8abc-product2xxxx",
                      selfCollectionEnabled: false
                    }
                  ]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Allowed product self collection updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Success message",
                  example: "Allowed product self collection updated successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  properties: {
                    updatedCount: {
                      type: "integer",
                      nullable: false,
                      description: "Number of allowed product rows updated",
                      example: 2
                    }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[400] = {
        description: 'Business rule error (e.g. product is not allowed for the project)',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Business rule error message",
                  example: "Self collection can only be enabled for accessory products"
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
    const { id } = req.params
    const result = await updateAllowedProductSelfCollectionUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('AllowedProductSelfCollectionUpdatedSuccessfully'),
      data: result,
    })
  }
}

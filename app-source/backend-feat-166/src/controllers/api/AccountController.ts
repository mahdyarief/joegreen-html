import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
  bulkRestoreAccountUseCase,
  bulkSoftDeleteAccountUseCase,
  createAccountUseCase,
  getAccountUseCase,
  listAccountsUseCase,
  restoreAccountUseCase,
  softDeleteAccountUseCase,
  updateAccountUseCase,
} from '../../usecases/account'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

/**
 * AccountController - Account/User management endpoints
 * Works for both internal users and customer users
 */
export default class AccountController extends ApiController {
  /**
   * Create a new account (user)
   */
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Create a new account (user)'
      #swagger.description = 'Creates a new account. For customer roles, CustomerId and ProjectIds are required. For internal roles, CustomerId must be null and ProjectIds should be omitted.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email", "password", "confirmPassword", "fullName", "RoleId"],
              properties: {
                email: { type: "string", format: "email", description: "Email address (unique, used for login)", example: "user@example.com" },
                password: { type: "string", description: "Password (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char)", example: "Password1!" },
                confirmPassword: { type: "string", description: "Password confirmation (must match password)", example: "Password1!" },
                fullName: { type: "string", description: "Full name of the user (max 120 chars)", example: "John Doe" },
                RoleId: { type: "string", format: "uuid", description: "Role ID to assign to this account", example: "01942b3a-1234-7def-8abc-123456789abc" },
                CustomerId: { type: "string", format: "uuid", description: "Customer ID (required for customer roles, null/omit for internal roles)", nullable: true, example: "01942b3a-5678-7def-8abc-987654321abc" },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", description: "Account status (ACTIVE or INACTIVE)", example: "ACTIVE" },
                ProjectIds: { type: "array", items: { type: "string", format: "uuid" }, description: "Project IDs to assign (required for customer roles, omit for internal roles)", nullable: true, example: ["01942b3a-aaaa-7def-8abc-111111111111", "01942b3a-bbbb-7def-8abc-222222222222"] }
              }
            },
            examples: {
              "Internal User": {
                summary: "Create internal/admin user",
                description: "Internal users do not have CustomerId or ProjectIds",
                value: {
                  email: "admin@company.com",
                  password: "SecurePass1!",
                  confirmPassword: "SecurePass1!",
                  fullName: "Admin User",
                  RoleId: "01942b3a-1234-7def-8abc-123456789abc",
                  status: "ACTIVE"
                }
              },
              "Customer User": {
                summary: "Create customer user",
                description: "Customer users must have CustomerId and at least one ProjectId",
                value: {
                  email: "customer@client.com",
                  password: "SecurePass1!",
                  confirmPassword: "SecurePass1!",
                  fullName: "Customer User",
                  RoleId: "019bc01c-0bd3-734b-954f-f1c82c5b73bf",
                  CustomerId: "01942b3a-5678-7def-8abc-987654321abc",
                  ProjectIds: ["01942b3a-aaaa-7def-8abc-111111111111"],
                  status: "ACTIVE"
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Account created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data created successfully", description: "Success message" },
                data: { 
                  type: "object",
                  description: "Created account data",
                  properties: {
                    id: { type: "string", format: "uuid", example: "01942b3a-9999-7def-8abc-123456789abc", description: "Created Account ID" }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await createAccountUseCase.execute(req.body)
    res.status(201).json({
      message: langHelper.t('DataCreatedSuccessfully'),
      data: result,
    })
  }

  /**
   * Get a single account by ID
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Get an account by ID'
      #swagger.description = 'Retrieves a single account with role and optional customer data. Password is never returned.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Account ID (UUID)',
        example: '01942b3a-9999-7def-8abc-123456789abc'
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
        description: 'Account retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  description: "Account details",
                  properties: {
                    id: { type: "string", format: "uuid", example: "01942b3a-9999-7def-8abc-123456789abc", description: "Account ID" },
                    email: { type: "string", format: "email", example: "user@example.com", description: "Email Address" },
                    fullName: { type: "string", example: "John Doe", description: "Full Name" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                    RoleId: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-123456789abc", description: "Role ID" },
                    CustomerId: { type: "string", format: "uuid", nullable: true, example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID (if customer user)" },
                    Role: {
                      type: "object",
                      description: "Role details",
                      properties: {
                        id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-123456789abc", description: "Role ID" },
                        name: { type: "string", example: "Customer User", description: "Role Name" }
                      }
                    },
                    Customer: {
                      type: "object",
                      nullable: true,
                      description: "Customer details (if customer user)",
                      properties: {
                        id: { type: "string", format: "uuid", example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                        company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                        registrationNumber: { type: "string", example: "CUST-0001", description: "Customer No. / system customer identity" }
                      }
                    },
                    Projects: {
                      type: "array",
                      description: "Assigned projects (if customer user)",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", example: "01942b3a-aaaa-7def-8abc-111111111111", description: "Project ID" },
                          name: { type: "string", example: "Project Alpha", description: "Project Name" }
                        }
                      }
                    },
                    createdAt: { type: "string", format: "date-time", example: "2024-01-01T10:00:00Z", description: "Creation Timestamp" },
                    updatedAt: { type: "string", format: "date-time", example: "2024-01-02T10:00:00Z", description: "Last Update Timestamp", nullable: true },
                    deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the account is still active.", nullable: true, example: null }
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
    const result = await getAccountUseCase.execute(id, deletedScope)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * List all accounts with pagination
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'List all accounts'
      #swagger.description = 'Retrieves a paginated list of all accounts (internal and customer). Password is never returned.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        description: 'Search by fullName or email',
        example: 'John'
      }
      #swagger.parameters['RoleId'] = {
        in: 'query',
        type: 'string',
        format: 'uuid',
        nullable: true,
        description: 'Filter by Role ID',
        example: '01942b3a-1234-7def-8abc-123456789abc'
      }
      #swagger.parameters['CustomerId'] = {
        in: 'query',
        type: 'string',
        format: 'uuid',
        nullable: true,
        description: 'Filter by Customer ID',
        example: '01942b3a-5678-7def-8abc-987654321abc'
      }
      #swagger.parameters['status'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        enum: ['ACTIVE', 'INACTIVE'],
        description: 'Filter by status',
        example: 'ACTIVE'
      }
      #swagger.parameters['accountType'] = {
        in: 'query',
        type: 'string',
        nullable: true,
        enum: ['INTERNAL', 'EXTERNAL'],
        description: 'Filter by account type: INTERNAL (CustomerId is null) or EXTERNAL (CustomerId is not null).',
        example: 'EXTERNAL'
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
        description: 'Accounts retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  description: "Paginated account result",
                  properties: {
                    count: { type: "integer", example: 50, description: "Total records" },
                    records: { 
                      type: "array",
                      description: "List of accounts",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", example: "01942b3a-9999-7def-8abc-123456789abc", description: "Account ID" },
                          email: { type: "string", format: "email", example: "user@example.com", description: "Email Address" },
                          fullName: { type: "string", example: "John Doe", description: "Full Name" },
                          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                          RoleId: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-123456789abc", description: "Role ID" },
                          CustomerId: { type: "string", format: "uuid", nullable: true, example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                          Role: { 
                            type: "object",
                            description: "Role details",
                            properties: {
                              id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-123456789abc", description: "Role ID" },
                              name: { type: "string", example: "Customer User", description: "Role Name" }
                            }
                          },
                          Customer: {
                            type: "object",
                            nullable: true,
                            description: "Customer details",
                            properties: {
                              id: { type: "string", format: "uuid", example: "01942b3a-5678-7def-8abc-987654321abc", description: "Customer ID" },
                              company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                              registrationNumber: { type: "string", example: "CUST-0001", description: "Customer No. / system customer identity" }
                            }
                          },
                          Projects: {
                            type: "array",
                            description: "Assigned projects",
                            items: {
                              type: "object",
                              properties: {
                                id: { type: "string", format: "uuid", example: "01942b3a-aaaa-7def-8abc-111111111111", description: "Project ID" },
                                name: { type: "string", example: "Project Alpha", description: "Project Name" }
                              }
                            }
                          },
                          createdAt: { type: "string", format: "date-time", example: "2024-01-01T10:00:00Z", description: "Creation Timestamp" },
                          updatedAt: { type: "string", format: "date-time", example: "2024-01-02T10:00:00Z", description: "Last Update Timestamp", nullable: true },
                          deletedAt: { type: "string", format: "date-time", description: "Soft-delete timestamp. Null when the account is still active.", nullable: true, example: null }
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
    const result = await listAccountsUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update an existing account
   */
  async handleUpdate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Update an account'
      #swagger.description = 'Updates an existing account. Role category switch (internal <-> customer) is not allowed. If changing CustomerId, ProjectIds is required. For customer roles, at least one ProjectId must be assigned.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Account ID (UUID)',
        example: '01942b3a-9999-7def-8abc-123456789abc'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                email: { type: "string", format: "email", description: "Email address (unique, used for login)", example: "updated@example.com" },
                password: { type: "string", description: "New password (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char). Requires confirmPassword.", example: "NewPass1!" },
                confirmPassword: { type: "string", description: "Password confirmation (required if password is provided)", example: "NewPass1!" },
                fullName: { type: "string", description: "Full name of the user (max 120 chars)", example: "Updated Name" },
                RoleId: { type: "string", format: "uuid", description: "Role ID (cannot switch between internal and customer role categories)", example: "01942b3a-1234-7def-8abc-123456789abc" },
                CustomerId: { type: "string", format: "uuid", description: "Customer ID (required for customer roles, null for internal roles). If changed, ProjectIds is required.", nullable: true, example: "01942b3a-5678-7def-8abc-987654321abc" },
                status: { type: "string", enum: ["ACTIVE", "INACTIVE"], description: "Account status (ACTIVE or INACTIVE)", example: "ACTIVE" },
                ProjectIds: { type: "array", items: { type: "string", format: "uuid" }, description: "Project IDs to assign (replaces all existing assignments). Required for customer roles when changing CustomerId.", nullable: true, example: ["01942b3a-aaaa-7def-8abc-111111111111"] }
              }
            },
            examples: {
              "Update Internal User": {
                summary: "Update internal/admin user fields",
                description: "Update name, email, or status for internal user",
                value: {
                  fullName: "Updated Admin Name",
                  email: "newadmin@company.com",
                  status: "ACTIVE"
                }
              },
              "Update Customer User": {
                summary: "Update customer user with project reassignment",
                description: "Update customer user and reassign projects",
                value: {
                  fullName: "Updated Customer Name",
                  CustomerId: "01942b3a-5678-7def-8abc-987654321abc",
                  ProjectIds: ["01942b3a-aaaa-7def-8abc-111111111111", "01942b3a-bbbb-7def-8abc-222222222222"],
                  status: "ACTIVE"
                }
              },
              "Change Password": {
                summary: "Update user password",
                description: "Change password (requires both password and confirmPassword)",
                value: {
                  password: "NewSecurePass1!",
                  confirmPassword: "NewSecurePass1!"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Account updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data updated successfully", description: "Success message" }
              }
            }
          }
        }
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    await updateAccountUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Soft-delete an account'
      #swagger.description = 'Soft-deletes an account by ID. The row is retained and can be restored later.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Account ID (UUID)',
        example: '01942b3a-9999-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Account soft-deleted successfully',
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
      #swagger.responses[404] = { $ref: '#/components/responses/404' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const { id: actorAccountId } = res.locals.userActive
    await softDeleteAccountUseCase.execute(id, actorAccountId)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
    })
  }

  async handleBulkDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Bulk soft-delete accounts'
      #swagger.description = 'Soft-deletes multiple accounts in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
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
                  description: "Account IDs to soft-delete. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Account ID",
                    example: "01942b3a-9999-7def-8abc-123456789abc"
                  },
                  example: ["01942b3a-9999-7def-8abc-123456789abc", "01942b3a-9999-7def-8abc-123456789abd"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Accounts soft-deleted successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total accounts soft-deleted", example: 2 }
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
    const { id: actorAccountId } = res.locals.userActive
    const result = await bulkSoftDeleteAccountUseCase.execute(req.body, actorAccountId)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
      data: result,
    })
  }

  async handleRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Restore a soft-deleted account'
      #swagger.description = 'Restores one previously soft-deleted account by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Account ID (UUID)',
        example: '01942b3a-9999-7def-8abc-123456789abc'
      }

      #swagger.responses[200] = {
        description: 'Account restored successfully',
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
    const { id } = req.params
    await restoreAccountUseCase.execute(id)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleBulkRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Account']
      #swagger.summary = 'Bulk restore accounts'
      #swagger.description = 'Restores multiple soft-deleted accounts in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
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
                  description: "Account IDs to restore. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Account ID",
                    example: "01942b3a-9999-7def-8abc-123456789abc"
                  },
                  example: ["01942b3a-9999-7def-8abc-123456789abc", "01942b3a-9999-7def-8abc-123456789abd"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Accounts restored successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total accounts restored", example: 2 }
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
    const result = await bulkRestoreAccountUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }
}

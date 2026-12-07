import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
  bulkRestoreRoleUseCase,
  bulkSoftDeleteRoleUseCase,
  createRoleUseCase,
  getRoleUseCase,
  listRolesUseCase,
  restoreRoleUseCase,
  updateRoleUseCase,
  deleteRoleUseCase,
} from '../../usecases/role'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

/**
 * RoleController - Role management endpoints
 */
export default class RoleController extends ApiController {
  /**
   * Create a new role
   */
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Create a new role'
      #swagger.description = 'Creates a new role for RBAC.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "roleType"],
              properties: {
                name: { 
                  type: "string", 
                  example: "Admin",
                  description: "Role name (unique, max 50 chars)"
                },
                roleType: {
                  type: "string",
                  enum: ["INTERNAL", "EXTERNAL"],
                  example: "INTERNAL",
                  description: "Role category"
                },
                PermissionIds: {
                  type: "array",
                  description: "Selected permission IDs (read permissions may be auto-included by policy)",
                  items: {
                    type: "string",
                    format: "uuid",
                    example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c"
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Role created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data created successfully" },
                data: { 
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", example: "019461a0-0000-7000-8000-000000000000", description: "Created role ID" },
                    roleType: { type: "string", enum: ["INTERNAL", "EXTERNAL"], example: "INTERNAL", description: "Role category" },
                    PermissionIds: {
                      type: "array",
                      description: "Final permission IDs assigned to role (including implied reads)",
                      items: { type: "string", format: "uuid", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" }
                    }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await createRoleUseCase.execute(req.body)
    res.status(201).json({
      message: langHelper.t('DataCreatedSuccessfully'),
      data: result,
    })
  }

  /**
   * Get a single role by ID
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Get a role by ID'
      #swagger.description = 'Retrieves a single role by its ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Role ID (UUID)',
        example: '019461a0-0000-7000-8000-000000000000'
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
        description: 'Role retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", example: "019461a0-0000-7000-8000-000000000000", description: "Role ID" },
                    name: { type: "string", example: "Admin", description: "Role name" },
                    roleType: { type: "string", enum: ["INTERNAL", "EXTERNAL"], example: "INTERNAL", description: "Role category" },
                    PermissionIds: {
                      type: "array",
                      description: "Permission IDs assigned to this role",
                      items: { type: "string", format: "uuid", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" }
                    },
                    permissions: {
                      type: "array",
                      description: "Permission detail list sorted by code",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Permission ID", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" },
                          code: { type: "string", description: "Permission code", example: "master_data.truck.read" },
                          name: { type: "string", description: "Permission name", example: "Read Truck" }
                        }
                      }
                    },
                    createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-02-18T03:10:00.000Z" },
                    updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-02-18T03:11:00.000Z" },
                    deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the role is still active.", example: null }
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
    const result = await getRoleUseCase.execute(id, deletedScope)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * List all roles with pagination
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'List all roles'
      #swagger.description = 'Retrieves a paginated list of roles.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by name'
      }
      #swagger.parameters['roleType'] = {
        in: 'query',
        type: 'string',
        enum: ['INTERNAL', 'EXTERNAL'],
        description: 'Filter by role category',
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
        description: 'Roles retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "object",
                  properties: {
                    count: { type: "integer", example: 4 },
                    records: { 
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", description: "Role ID", example: "019461a0-0000-7000-8000-000000000000" },
                          name: { type: "string", description: "Role name", example: "Admin" },
                          roleType: { type: "string", enum: ["INTERNAL", "EXTERNAL"], description: "Role category", example: "INTERNAL" },
                          createdAt: { type: "string", format: "date-time", description: "Creation timestamp", example: "2026-02-18T03:10:00.000Z" },
                          updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last update timestamp", example: "2026-02-18T03:11:00.000Z" },
                          deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the role is still active.", example: null }
                        }
                      }
                    },
                    page: { type: "integer", example: 1 },
                    pageSize: { type: "integer", example: 10 },
                    pageNum: { type: "integer", example: 1 }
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
    const result = await listRolesUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update an existing role
   */
  async handleUpdate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Update a role'
      #swagger.description = 'Updates an existing role by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Role ID (UUID)'
      }

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                name: { 
                  type: "string", 
                  example: "Updated Role",
                  description: "Role name"
                },
                PermissionIds: {
                  type: "array",
                  description: "Replace role permissions with this set (read permissions may be auto-included by policy)",
                  items: {
                    type: "string",
                    format: "uuid",
                    example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c"
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Role updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid", example: "019461a0-0000-7000-8000-000000000000", description: "Role ID" },
                    roleType: { type: "string", enum: ["INTERNAL", "EXTERNAL"], example: "INTERNAL", description: "Role category" },
                    PermissionIds: {
                      type: "array",
                      description: "Final permission IDs assigned to role (including implied reads)",
                      items: { type: "string", format: "uuid", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" }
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
      #swagger.responses[409] = { $ref: '#/components/responses/409' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { id } = req.params
    const result = await updateRoleUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }

  /**
   * Delete a role
   */
  async handleDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Soft-delete a role'
      #swagger.description = 'Soft-deletes a role by ID. The row is retained and can be restored later.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Role ID (UUID)',
        example: '019461a0-0000-7000-8000-000000000000'
      }

      #swagger.responses[200] = {
        description: 'Role deleted successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data deleted successfully" }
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
    await deleteRoleUseCase.execute(id)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
    })
  }

  async handleBulkDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Bulk soft-delete roles'
      #swagger.description = 'Soft-deletes multiple roles in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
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
                  description: "Role IDs to soft-delete. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Role ID",
                    example: "019461a0-0000-7000-8000-000000000000"
                  },
                  example: ["019461a0-0000-7000-8000-000000000000", "019461a0-0000-7000-8000-000000000001"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Roles soft-deleted successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data deleted successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total roles soft-deleted", example: 2 }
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
    const result = await bulkSoftDeleteRoleUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
      data: result,
    })
  }

  async handleRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Restore a soft-deleted role'
      #swagger.description = 'Restores one previously soft-deleted role by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        format: 'uuid',
        description: 'Role ID (UUID)',
        example: '019461a0-0000-7000-8000-000000000000'
      }

      #swagger.responses[200] = {
        description: 'Role restored successfully',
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
    await restoreRoleUseCase.execute(id)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  async handleBulkRestore(req: Request, res: Response) {
    /*
      #swagger.tags = ['Role']
      #swagger.summary = 'Bulk restore roles'
      #swagger.description = 'Restores multiple soft-deleted roles in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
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
                  description: "Role IDs to restore. Maximum 100 IDs per request.",
                  minItems: 1,
                  maxItems: 100,
                  items: {
                    type: "string",
                    format: "uuid",
                    description: "Role ID",
                    example: "019461a0-0000-7000-8000-000000000000"
                  },
                  example: ["019461a0-0000-7000-8000-000000000000", "019461a0-0000-7000-8000-000000000001"]
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Roles restored successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                data: {
                  type: "object",
                  properties: {
                    count: { type: "integer", description: "Total roles restored", example: 2 }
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
    const result = await bulkRestoreRoleUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }
}

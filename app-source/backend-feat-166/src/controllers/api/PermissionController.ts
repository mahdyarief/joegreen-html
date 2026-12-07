import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { listPermissionsUseCase, syncPermissionsUseCase } from '../../usecases/permission'

export default class PermissionController {
    async handleReadAll(req: Request, res: Response) {
        /*
            #swagger.tags = ['Permission']
            #swagger.summary = 'List permission catalog by role type'
            #swagger.description = 'Returns permission catalog filtered by roleType. Response shape can be selected using view=flat|tree|both.'
            #swagger.security = [{ bearerAuth: [] }]

            #swagger.parameters['roleType'] = {
                in: 'query',
                required: true,
                type: 'string',
                enum: ['INTERNAL', 'EXTERNAL'],
                description: 'Target role type used to filter permission audience (INTERNAL = internal user, EXTERNAL = external user)',
                example: 'INTERNAL'
            }
            #swagger.parameters['view'] = {
                in: 'query',
                required: false,
                type: 'string',
                enum: ['flat', 'tree', 'both'],
                default: 'both',
                description: 'Response shape selector. flat = permissionsFlat only, tree = permissionsTree only, both = both structures',
                example: 'both'
            }

            #swagger.responses[200] = {
                description: 'Permission catalog retrieved successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                                data: {
                                    type: "object",
                                    description: "Permission catalog payload",
                                    properties: {
                                        roleType: {
                                            type: "string",
                                            enum: ["INTERNAL", "EXTERNAL"],
                                            description: "Role type used for filtering",
                                            example: "INTERNAL"
                                        },
                                        permissionsFlat: {
                                            type: "array",
                                            nullable: true,
                                            description: "Flat permission list for lookup/checklist states",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    id: { type: "string", format: "uuid", description: "Permission ID", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" },
                                                    code: { type: "string", description: "Stable permission code", example: "master_data.truck.update" },
                                                    name: { type: "string", description: "Display name", example: "Update Truck" },
                                                    description: { type: "string", nullable: true, description: "Permission detail for UI helper text", example: "Allow updating truck data" },
                                                    audience: { type: "string", enum: ["INTERNAL", "EXTERNAL", "BOTH"], description: "Permission audience scope", example: "INTERNAL" },
                                                    path: {
                                                        type: "array",
                                                        description: "Hierarchy path used to build menu/submenu tree",
                                                        items: { type: "string", description: "Hierarchy segment", example: "Master Data" },
                                                    },
                                                    implies: {
                                                        type: "array",
                                                        description: "Permission codes that must be auto-included when this permission is selected",
                                                        items: { type: "string", description: "Implied permission code", example: "master_data.truck.read" }
                                                    },
                                                }
                                            }
                                        },
                                        permissionsTree: {
                                            type: "array",
                                            nullable: true,
                                            description: "Tree structure grouped by path for FE rendering",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    key: { type: "string", description: "Stable node key for FE state/expand mapping", example: "master_data" },
                                                    label: { type: "string", description: "Node label", example: "Master Data" },
                                                    children: {
                                                        type: "array",
                                                        nullable: true,
                                                        description: "Nested child nodes (if any)",
                                                        items: {
                                                            type: "object",
                                                            properties: {
                                                                key: { type: "string", description: "Stable node key for FE state/expand mapping", example: "master_data.truck" },
                                                                label: { type: "string", description: "Node label", example: "Truck" },
                                                                children: { type: "array", nullable: true, description: "Nested child nodes", items: { type: "object" } },
                                                                permissions: {
                                                                    type: "array",
                                                                    nullable: true,
                                                                    description: "Permission leaves under this node",
                                                                    items: {
                                                                        type: "object",
                                                                        properties: {
                                                                            id: { type: "string", format: "uuid", description: "Permission ID", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" },
                                                                            code: { type: "string", description: "Stable permission code", example: "master_data.truck.update" },
                                                                            label: { type: "string", description: "Display label", example: "Update Truck" },
                                                                            description: { type: "string", nullable: true, description: "Permission detail for FE", example: "Allow updating truck data" },
                                                                            implies: {
                                                                                type: "array",
                                                                                description: "Permission codes that must be auto-included when this permission is selected",
                                                                                items: { type: "string", description: "Implied permission code", example: "master_data.truck.read" }
                                                                            }
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    },
                                                    permissions: {
                                                        type: "array",
                                                        nullable: true,
                                                        description: "Permission leaves directly under this node",
                                                        items: {
                                                            type: "object",
                                                            properties: {
                                                                id: { type: "string", format: "uuid", description: "Permission ID", example: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c" },
                                                                code: { type: "string", description: "Stable permission code", example: "master_data.truck.read" },
                                                                label: { type: "string", description: "Display label", example: "Read Truck" },
                                                                description: { type: "string", nullable: true, description: "Permission detail for FE", example: "Allow viewing truck data" },
                                                                implies: {
                                                                    type: "array",
                                                                    description: "Permission codes that must be auto-included when this permission is selected",
                                                                    items: { type: "string", description: "Implied permission code", example: "master_data.truck.read" }
                                                                }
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
                                "Internal Permissions": {
                                    summary: "Permissions filtered for INTERNAL role",
                                    value: {
                                        message: "Data retrieved successfully",
                                        data: {
                                            roleType: "INTERNAL",
                                            permissionsFlat: [
                                                {
                                                    id: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c",
                                                    code: "master_data.truck.read",
                                                    name: "Read Truck",
                                                    description: "Allow viewing truck data",
                                                    audience: "INTERNAL",
                                                    path: ["Master Data", "Truck"],
                                                    implies: []
                                                },
                                                {
                                                    id: "27f370ca-6646-553b-831b-6f944a4f9caa",
                                                    code: "master_data.truck.update",
                                                    name: "Update Truck",
                                                    description: "Allow updating truck data",
                                                    audience: "INTERNAL",
                                                    path: ["Master Data", "Truck"],
                                                    implies: ["master_data.truck.read"]
                                                }
                                            ],
                                            permissionsTree: [
                                                {
                                                    key: "master_data",
                                                    label: "Master Data",
                                                    children: [
                                                        {
                                                            key: "master_data.truck",
                                                            label: "Truck",
                                                            permissions: [
                                                                {
                                                                    id: "6c6d0fd4-9af7-5a3a-9d4b-f7a1f4f70f4c",
                                                                    code: "master_data.truck.read",
                                                                    label: "Read Truck",
                                                                    description: "Allow viewing truck data",
                                                                    implies: []
                                                                },
                                                                {
                                                                    id: "27f370ca-6646-553b-831b-6f944a4f9caa",
                                                                    code: "master_data.truck.update",
                                                                    label: "Update Truck",
                                                                    description: "Allow updating truck data",
                                                                    implies: ["master_data.truck.read"]
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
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
        const result = await listPermissionsUseCase.execute(req.query)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    async handleSync(req: Request, res: Response) {
        /*
            #swagger.tags = ['Permission']
            #swagger.summary = 'Sync permission registry'
            #swagger.description = 'Synchronize DB permissions with backend registry. Upserts current registry, removes obsolete permissions based on removeInUse policy, and auto-merges all INTERNAL/BOTH permissions to Admin role.'
            #swagger.security = [{ bearerAuth: [] }]

            #swagger.requestBody = {
                required: false,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                removeInUse: {
                                    type: "boolean",
                                    default: false,
                                    description: "When true, obsolete permissions are deleted even if currently assigned to roles",
                                    example: false
                                }
                            }
                        },
                        examples: {
                            "Safe Sync": {
                                summary: "Keep obsolete permissions still used by roles",
                                value: {
                                    removeInUse: false
                                }
                            },
                            "Force Remove In Use": {
                                summary: "Delete obsolete permissions including role assignments",
                                value: {
                                    removeInUse: true
                                }
                            }
                        }
                    }
                }
            }

            #swagger.responses[200] = {
                description: 'Permission registry synchronized successfully',
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: { type: "string", description: "Success message", example: "Data updated successfully" },
                                data: {
                                    type: "object",
                                    description: "Sync result summary",
                                    properties: {
                                        totalRegistry: { type: "integer", description: "Total permission records in registry", example: 120 },
                                        created: { type: "integer", description: "New permissions inserted", example: 3 },
                                        updated: { type: "integer", description: "Existing permissions updated", example: 5 },
                                        unchanged: { type: "integer", description: "Permissions unchanged", example: 110 },
                                        deleted: { type: "integer", description: "Permissions deleted from DB", example: 2 },
                                        skippedInUse: {
                                            type: "array",
                                            description: "Obsolete permissions skipped because still used by roles (removeInUse=false)",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    id: { type: "string", format: "uuid", description: "Permission ID", example: "fd68db34-50a4-5eb1-8ea1-c56f75f6fca2" },
                                                    code: { type: "string", description: "Permission code", example: "legacy.order.export" },
                                                    usageCount: { type: "integer", description: "Number of role-permission rows using this permission", example: 4 }
                                                }
                                            }
                                        },
                                        removedInUse: {
                                            type: "array",
                                            description: "Obsolete permissions removed even though used by roles (removeInUse=true)",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    id: { type: "string", format: "uuid", description: "Permission ID", example: "fd68db34-50a4-5eb1-8ea1-c56f75f6fca2" },
                                                    code: { type: "string", description: "Permission code", example: "legacy.order.export" },
                                                    usageCount: { type: "integer", description: "Number of role-permission rows affected", example: 4 }
                                                }
                                            }
                                        },
                                        affectedRolePermissionRows: { type: "integer", description: "Total role-permission rows removed due to removeInUse=true", example: 4 }
                                    }
                                }
                            },
                            examples: {
                                "Safe Sync Result": {
                                    summary: "Sync with removeInUse=false",
                                    value: {
                                        message: "Data updated successfully",
                                        data: {
                                            totalRegistry: 120,
                                            created: 3,
                                            updated: 5,
                                            unchanged: 110,
                                            deleted: 1,
                                            skippedInUse: [
                                                {
                                                    id: "fd68db34-50a4-5eb1-8ea1-c56f75f6fca2",
                                                    code: "legacy.order.export",
                                                    usageCount: 4
                                                }
                                            ],
                                            removedInUse: [],
                                            affectedRolePermissionRows: 0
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
            #swagger.responses[422] = { $ref: '#/components/responses/422' }
            #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await syncPermissionsUseCase.execute(req.body)
        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }
}

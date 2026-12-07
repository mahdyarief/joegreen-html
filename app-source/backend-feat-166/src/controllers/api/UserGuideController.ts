import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
    createUserGuideUseCase,
    deleteUserGuideUseCase,
    getUserGuideUseCase,
    listUserGuidesUseCase,
    patchUserGuideUseCase,
} from '../../usecases/userGuide'
import { userGuideAccessHelper } from '../../usecases/userGuide/helpers/UserGuideAccessHelper'

/** HTTP adapter for the User Guide CRUD endpoints. */
export class UserGuideController {
    /** Lists User Guides using the frozen paginated API contract. */
    async handleReadAll(req: Request, res: Response): Promise<void> {
        /*
          #swagger.tags = ['UserGuide']
          #swagger.operationId = 'listUserGuides'
          #swagger.summary = 'List user guides'
          #swagger.description = 'Returns paginated user guides. Management roles can see every guide; read-only roles only see guides mapped to their active role. PDF and video URLs are public direct URLs.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['search'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            maxLength: 150,
            description: 'Case-insensitive title search. Empty values are treated as omitted.',
            example: 'installation'
          }
          #swagger.parameters['format'] = {
            in: 'query',
            required: false,
            type: 'string',
            nullable: false,
            enum: ['pdf', 'video', 'both'],
            description: 'PDF and video filters include guides that have both formats. The both filter requires both files.',
            example: 'pdf'
          }

          #swagger.responses[200] = {
            description: 'User guides retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message', 'data'],
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Result message', example: 'Data retrieved successfully' },
                    data: {
                      type: 'object',
                      nullable: false,
                      description: 'Paginated user guide result',
                      example: { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 },
                      required: ['count', 'records', 'page', 'pageSize', 'pageNum'],
                      properties: {
                        count: { type: 'integer', nullable: false, minimum: 0, description: 'Total matching guides', example: 1 },
                        records: {
                          type: 'array',
                          nullable: false,
                          description: 'Guides for the requested page',
                          example: [],
                          items: {
                            type: 'object',
                            nullable: false,
                            description: 'User guide summary',
                            example: { id: '0198f2c1-9300-7000-8000-000000000002', title: 'Panel Installation Guide', description: 'Installation instructions for precast wall panels.', PdfUpload: { id: '0198f2c1-9300-7000-8000-000000000001', objectKey: 'permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf', isPublic: true, originalName: 'panel-installation-guide.pdf', url: 'https://cdn.example.com/permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' }, VideoUpload: null, VisibleToRoles: [], createdAt: '2026-09-03T01:00:00.000Z', updatedAt: '2026-09-03T02:00:00.000Z' },
                            required: ['id', 'title', 'description', 'PdfUpload', 'VideoUpload', 'VisibleToRoles', 'createdAt', 'updatedAt'],
                            properties: {
                              id: { type: 'string', format: 'uuid', nullable: false, description: 'User guide UUID', example: '0198f2c1-9300-7000-8000-000000000002' },
                              title: { type: 'string', nullable: false, maxLength: 150, description: 'Guide title', example: 'Panel Installation Guide' },
                              description: { type: 'string', nullable: false, maxLength: 500, description: 'Guide description', example: 'Installation instructions for precast wall panels.' },
                              PdfUpload: {
                                type: 'object',
                                nullable: true,
                                description: 'Confirmed public PDF upload or null when the guide has no PDF',
                                example: null,
                                required: ['id', 'objectKey', 'isPublic', 'originalName', 'url'],
                                properties: {
                                  id: { type: 'string', format: 'uuid', nullable: false, description: 'PDF upload UUID', example: '0198f2c1-9300-7000-8000-000000000001' },
                                  objectKey: { type: 'string', nullable: false, description: 'Permanent object storage key', example: 'permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' },
                                  isPublic: { type: 'boolean', nullable: false, description: 'Whether the object is publicly readable', example: true },
                                  originalName: { type: 'string', nullable: false, description: 'Original PDF filename', example: 'panel-installation-guide.pdf' },
                                  url: { type: 'string', format: 'uri', nullable: false, description: 'Direct public PDF URL', example: 'https://cdn.example.com/permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' }
                                }
                              },
                              VideoUpload: {
                                type: 'object',
                                nullable: true,
                                description: 'Confirmed public MP4 upload or null when the guide has no video',
                                example: null,
                                required: ['id', 'objectKey', 'isPublic', 'originalName', 'url'],
                                properties: {
                                  id: { type: 'string', format: 'uuid', nullable: false, description: 'Video upload UUID', example: '0198f2c1-9300-7000-8000-000000000003' },
                                  objectKey: { type: 'string', nullable: false, description: 'Permanent object storage key', example: 'permanent/user-guides/video/0198f2c1-9300-7000-8000-000000000003.mp4' },
                                  isPublic: { type: 'boolean', nullable: false, description: 'Whether the object is publicly readable', example: true },
                                  originalName: { type: 'string', nullable: false, description: 'Original video filename', example: 'panel-installation-guide.mp4' },
                                  url: { type: 'string', format: 'uri', nullable: false, description: 'Direct public video URL', example: 'https://cdn.example.com/permanent/user-guides/video/0198f2c1-9300-7000-8000-000000000003.mp4' }
                                }
                              },
                              VisibleToRoles: {
                                type: 'array',
                                nullable: false,
                                description: 'Active mapped roles for managers. Read-only callers receive an empty array; for managers, empty means management-only.',
                                example: [{ id: '0198f2c1-9300-7000-8000-000000000004', name: 'Customer Creator', roleType: 'EXTERNAL' }],
                                items: {
                                  type: 'object',
                                  nullable: false,
                                  description: 'Active mapped role',
                                  example: { id: '0198f2c1-9300-7000-8000-000000000004', name: 'Customer Creator', roleType: 'EXTERNAL' },
                                  required: ['id', 'name', 'roleType'],
                                  properties: {
                                    id: { type: 'string', format: 'uuid', nullable: false, description: 'Visible role UUID', example: '0198f2c1-9300-7000-8000-000000000004' },
                                    name: { type: 'string', nullable: false, maxLength: 50, description: 'Visible role name', example: 'Customer Creator' },
                                    roleType: { type: 'string', nullable: false, enum: ['INTERNAL', 'EXTERNAL'], description: 'Visible role audience type', example: 'EXTERNAL' }
                                  }
                                }
                              },
                              createdAt: { type: 'string', format: 'date-time', nullable: false, description: 'Creation time in UTC', example: '2026-09-03T01:00:00.000Z' },
                              updatedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Last update time in UTC', example: '2026-09-03T02:00:00.000Z' }
                            }
                          }
                        },
                        page: { type: 'integer', nullable: false, minimum: 1, description: 'Current page', example: 1 },
                        pageSize: { type: 'integer', nullable: false, minimum: 1, maximum: 100, description: 'Records per page', example: 10 },
                        pageNum: { type: 'integer', nullable: false, minimum: 0, description: 'Total pages', example: 1 }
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
        const accessContext = await userGuideAccessHelper.resolve(res.locals.userActive.RoleId)
        const data = await listUserGuidesUseCase.execute(req.query, accessContext)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /** Returns one User Guide, including its available public file metadata. */
    async handleRead(req: Request, res: Response): Promise<void> {
        /*
          #swagger.tags = ['UserGuide']
          #swagger.operationId = 'getUserGuide'
          #swagger.summary = 'Get a user guide'
          #swagger.description = 'Returns one user guide with its confirmed public PDF and video uploads. Management roles can read every guide; read-only roles receive 404 when the guide is not mapped to their active role.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'string',
            format: 'uuid',
            nullable: false,
            description: 'User guide UUID',
            example: '0198f2c1-9300-7000-8000-000000000002'
          }

          #swagger.responses[200] = {
            description: 'User guide retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message', 'data'],
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Result message', example: 'Data retrieved successfully' },
                    data: {
                      type: 'object',
                      nullable: false,
                      description: 'User guide detail',
                      example: { id: '0198f2c1-9300-7000-8000-000000000002', title: 'Panel Installation Guide', description: 'Installation instructions for precast wall panels.', PdfUpload: { id: '0198f2c1-9300-7000-8000-000000000001', objectKey: 'permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf', isPublic: true, originalName: 'panel-installation-guide.pdf', url: 'https://cdn.example.com/permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' }, VideoUpload: null, VisibleToRoles: [], createdAt: '2026-09-03T01:00:00.000Z', updatedAt: '2026-09-03T02:00:00.000Z' },
                      required: ['id', 'title', 'description', 'PdfUpload', 'VideoUpload', 'VisibleToRoles', 'createdAt', 'updatedAt'],
                      properties: {
                        id: { type: 'string', format: 'uuid', nullable: false, description: 'User guide UUID', example: '0198f2c1-9300-7000-8000-000000000002' },
                        title: { type: 'string', nullable: false, maxLength: 150, description: 'Guide title', example: 'Panel Installation Guide' },
                        description: { type: 'string', nullable: false, maxLength: 500, description: 'Guide description', example: 'Installation instructions for precast wall panels.' },
                        PdfUpload: {
                          type: 'object',
                          nullable: true,
                          description: 'Confirmed public PDF upload or null when the guide has no PDF',
                          example: null,
                          required: ['id', 'objectKey', 'isPublic', 'originalName', 'url'],
                          properties: {
                            id: { type: 'string', format: 'uuid', nullable: false, description: 'PDF upload UUID', example: '0198f2c1-9300-7000-8000-000000000001' },
                            objectKey: { type: 'string', nullable: false, description: 'Permanent object storage key', example: 'permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' },
                            isPublic: { type: 'boolean', nullable: false, description: 'Whether the object is publicly readable', example: true },
                            originalName: { type: 'string', nullable: false, description: 'Original PDF filename', example: 'panel-installation-guide.pdf' },
                            url: { type: 'string', format: 'uri', nullable: false, description: 'Direct public PDF URL', example: 'https://cdn.example.com/permanent/user-guides/pdf/0198f2c1-9300-7000-8000-000000000001.pdf' }
                          }
                        },
                        VideoUpload: {
                          type: 'object',
                          nullable: true,
                          description: 'Confirmed public MP4 upload or null when the guide has no video',
                          example: null,
                          required: ['id', 'objectKey', 'isPublic', 'originalName', 'url'],
                          properties: {
                            id: { type: 'string', format: 'uuid', nullable: false, description: 'Video upload UUID', example: '0198f2c1-9300-7000-8000-000000000003' },
                            objectKey: { type: 'string', nullable: false, description: 'Permanent object storage key', example: 'permanent/user-guides/video/0198f2c1-9300-7000-8000-000000000003.mp4' },
                            isPublic: { type: 'boolean', nullable: false, description: 'Whether the object is publicly readable', example: true },
                            originalName: { type: 'string', nullable: false, description: 'Original video filename', example: 'panel-installation-guide.mp4' },
                            url: { type: 'string', format: 'uri', nullable: false, description: 'Direct public video URL', example: 'https://cdn.example.com/permanent/user-guides/video/0198f2c1-9300-7000-8000-000000000003.mp4' }
                          }
                        },
                        VisibleToRoles: {
                          type: 'array',
                          nullable: false,
                          description: 'Active mapped roles for managers. Read-only callers receive an empty array; for managers, empty means management-only.',
                          example: [{ id: '0198f2c1-9300-7000-8000-000000000004', name: 'Customer Creator', roleType: 'EXTERNAL' }],
                          items: {
                            type: 'object',
                            nullable: false,
                            description: 'Active mapped role',
                            example: { id: '0198f2c1-9300-7000-8000-000000000004', name: 'Customer Creator', roleType: 'EXTERNAL' },
                            required: ['id', 'name', 'roleType'],
                            properties: {
                              id: { type: 'string', format: 'uuid', nullable: false, description: 'Visible role UUID', example: '0198f2c1-9300-7000-8000-000000000004' },
                              name: { type: 'string', nullable: false, maxLength: 50, description: 'Visible role name', example: 'Customer Creator' },
                              roleType: { type: 'string', nullable: false, enum: ['INTERNAL', 'EXTERNAL'], description: 'Visible role audience type', example: 'EXTERNAL' }
                            }
                          }
                        },
                        createdAt: { type: 'string', format: 'date-time', nullable: false, description: 'Creation time in UTC', example: '2026-09-03T01:00:00.000Z' },
                        updatedAt: { type: 'string', format: 'date-time', nullable: true, description: 'Last update time in UTC', example: '2026-09-03T02:00:00.000Z' }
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
        const accessContext = await userGuideAccessHelper.resolve(res.locals.userActive.RoleId)
        const data = await getUserGuideUseCase.execute(req.params, accessContext)
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /** Creates a User Guide after its selected pending uploads are finalized. */
    async handleCreate(req: Request, res: Response): Promise<void> {
        /*
          #swagger.tags = ['UserGuide']
          #swagger.operationId = 'createUserGuide'
          #swagger.summary = 'Create a user guide'
          #swagger.description = 'Creates a guide with at least one pending PDF or MP4 upload owned by the active account. VisibleToRoleIds is optional; omitted or empty means management-only.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['title', 'description'],
                  anyOf: [
                    { required: ['PdfUploadId'] },
                    { required: ['VideoUploadId'] }
                  ],
                  description: 'At least one of PdfUploadId or VideoUploadId is required.',
                  properties: {
                    title: { type: 'string', nullable: false, minLength: 1, maxLength: 150, description: 'Guide title', example: 'Panel Installation Guide' },
                    description: { type: 'string', nullable: false, minLength: 1, maxLength: 500, description: 'Guide description', example: 'Installation instructions for precast wall panels.' },
                    PdfUploadId: { type: 'string', format: 'uuid', nullable: false, description: 'Optional pending upload UUID with context user-guide:pdf', example: '0198f2c1-9300-7000-8000-000000000001' },
                    VideoUploadId: { type: 'string', format: 'uuid', nullable: false, description: 'Optional pending upload UUID with context user-guide:video', example: '0198f2c1-9300-7000-8000-000000000003' },
                    VisibleToRoleIds: {
                      type: 'array',
                      nullable: false,
                      maxItems: 100,
                      description: 'Optional array of unique active role UUIDs with effective settings.user_guide.read permission. Omit or send an empty array for management-only.',
                      example: ['0198f2c1-9300-7000-8000-000000000004'],
                      items: { type: 'string', format: 'uuid', nullable: false, description: 'Visible role UUID', example: '0198f2c1-9300-7000-8000-000000000004' }
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[201] = {
            description: 'User guide created successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message', 'data'],
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Result message', example: 'Data created successfully' },
                    data: {
                      type: 'object',
                      nullable: false,
                      description: 'Created user guide identifier',
                      example: { id: '0198f2c1-9300-7000-8000-000000000002' },
                      required: ['id'],
                      properties: {
                        id: { type: 'string', format: 'uuid', nullable: false, description: 'Created user guide UUID', example: '0198f2c1-9300-7000-8000-000000000002' }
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
        const result = await createUserGuideUseCase.execute(req.body, res.locals.userActive.id)
        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }

    /** Applies metadata and file changes while preserving the final-file invariant. */
    async handlePatch(req: Request, res: Response): Promise<void> {
        /*
          #swagger.tags = ['UserGuide']
          #swagger.operationId = 'patchUserGuide'
          #swagger.summary = 'Partially update a user guide'
          #swagger.description = 'Omit a file field to keep it, send a pending upload UUID to add or replace it, or send null to remove it. The final guide must retain at least one file. Omit VisibleToRoleIds to keep visibility, send the complete set to replace it, or send an empty array for management-only.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'string',
            format: 'uuid',
            nullable: false,
            description: 'User guide UUID',
            example: '0198f2c1-9300-7000-8000-000000000002'
          }
          #swagger.requestBody = {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  minProperties: 1,
                  description: 'Omitted file fields keep current files, UUID values add or replace files, and null values remove files. The final guide must retain at least one file. Omitted VisibleToRoleIds keeps visibility; an array replaces the complete set.',
                  properties: {
                    title: { type: 'string', nullable: false, minLength: 1, maxLength: 150, description: 'Optional updated guide title', example: 'Updated Panel Installation Guide' },
                    description: { type: 'string', nullable: false, minLength: 1, maxLength: 500, description: 'Optional updated guide description', example: 'Updated installation instructions.' },
                    PdfUploadId: { type: 'string', format: 'uuid', nullable: true, description: 'Pending PDF upload UUID, null to remove, or omitted to keep', example: '0198f2c1-9300-7000-8000-000000000001' },
                    VideoUploadId: { type: 'string', format: 'uuid', nullable: true, description: 'Pending MP4 upload UUID, null to remove, or omitted to keep', example: '0198f2c1-9300-7000-8000-000000000003' },
                    VisibleToRoleIds: {
                      type: 'array',
                      nullable: false,
                      maxItems: 100,
                      description: 'Optional replacement array of unique active role UUIDs with effective settings.user_guide.read permission. Omit to keep current visibility or send an empty array for management-only.',
                      example: ['0198f2c1-9300-7000-8000-000000000004'],
                      items: { type: 'string', format: 'uuid', nullable: false, description: 'Visible role UUID', example: '0198f2c1-9300-7000-8000-000000000004' }
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[200] = {
            description: 'User guide updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message', 'data'],
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Result message', example: 'Data updated successfully' },
                    data: {
                      type: 'object',
                      nullable: false,
                      description: 'Updated user guide identifier',
                      example: { id: '0198f2c1-9300-7000-8000-000000000002' },
                      required: ['id'],
                      properties: {
                        id: { type: 'string', format: 'uuid', nullable: false, description: 'Updated user guide UUID', example: '0198f2c1-9300-7000-8000-000000000002' }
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
        const result = await patchUserGuideUseCase.execute(
            req.params,
            req.body,
            res.locals.userActive.id
        )
        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }

    /** Hard-deletes a User Guide and schedules its associated uploads for cleanup. */
    async handleDelete(req: Request, res: Response): Promise<void> {
        /*
          #swagger.tags = ['UserGuide']
          #swagger.operationId = 'deleteUserGuide'
          #swagger.summary = 'Delete a user guide'
          #swagger.description = 'Hard-deletes the guide and schedules its associated uploads for asynchronous cleanup.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
            in: 'path',
            required: true,
            type: 'string',
            format: 'uuid',
            nullable: false,
            description: 'User guide UUID',
            example: '0198f2c1-9300-7000-8000-000000000002'
          }

          #swagger.responses[200] = {
            description: 'User guide deleted successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message'],
                  properties: {
                    message: { type: 'string', nullable: false, description: 'Result message', example: 'Data deleted successfully' }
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
        await deleteUserGuideUseCase.execute(req.params)
        res.json({
            message: langHelper.t('DataDeletedSuccessfully'),
        })
    }
}

export const userGuideController = new UserGuideController()

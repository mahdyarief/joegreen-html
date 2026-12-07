import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import {
  createNoteUseCase,
  getNoteUseCase,
  listNotesUseCase,
  updateNoteUseCase,
  deleteNoteUseCase,
  archiveNoteUseCase,
  bulkArchiveNotesUseCase,
} from '../../usecases/note'

/**
 * NoteController - Sample controller with UseCase pattern
 * Demonstrates thin controller that delegates to UseCases
 */
export default class NoteController extends ApiController {
  /**
   * Create a new note
   */
  async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Create a new note'
      #swagger.description = 'Creates a new note with title and optional content.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Note data',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["title"],
              properties: {
                title: { 
                  type: "string", 
                  example: "My Note",
                  description: "Note title (required, max 255 chars)"
                },
                content: { 
                  type: "string", 
                  example: "Note content here...",
                  description: "Note content (optional)"
                }
              }
            }
          }
        }
      }

      #swagger.responses[201] = {
        description: 'Note created successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data created successfully" },
                data: { 
                  type: "object",
                  properties: {
                    id: { type: "string", example: "550e8400-e29b-41d4-a716-446655440000", description: "Created note ID" }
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
    const result = await createNoteUseCase.execute(req.body)
    res.status(201).json({
      message: langHelper.t('DataCreatedSuccessfully'),
      data: result,
    })
  }

  /**
   * Get a single note by ID
   */
  async handleRead(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Get a note by ID'
      #swagger.description = 'Retrieves a single note by its ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Note ID (UUID)'
      }

      #swagger.responses[200] = {
        description: 'Note retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: { 
                  type: "object",
                  description: "Note data",
                  properties: {
                    id: { type: "string", example: "550e8400-e29b-41d4-a716-446655440000", description: "Note unique identifier (UUID)" },
                    title: { type: "string", example: "My Note", description: "Note title" },
                    content: { type: "string", example: "Note content", description: "Note content text" },
                    archived: { type: "boolean", example: false, description: "Whether note is archived" },
                    createdAt: { type: "string", format: "date-time", example: "2026-01-12T00:00:00.000Z", description: "Creation timestamp" },
                    updatedAt: { type: "string", format: "date-time", example: "2026-01-12T00:00:00.000Z", description: "Last update timestamp" }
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
    const result = await getNoteUseCase.execute(id)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * List all notes with pagination
   */
  async handleReadAll(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'List all notes'
      #swagger.description = 'Retrieves a paginated list of notes with optional search.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
      #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
      #swagger.parameters['search'] = {
        in: 'query',
        type: 'string',
        description: 'Search by title'
      }

      #swagger.responses[200] = {
        description: 'Notes retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully" },
                data: { 
                  type: "object",
                  properties: {
                    count: { type: "integer", example: 100, description: "Total records" },
                    records: { 
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", example: "550e8400-e29b-41d4-a716-446655440000" },
                          title: { type: "string", example: "My Note" },
                          content: { type: "string", example: "Note content" },
                          archived: { type: "boolean", example: false },
                          createdAt: { type: "string", format: "date-time" },
                          updatedAt: { type: "string", format: "date-time" }
                        }
                      }
                    },
                    page: { type: "integer", example: 1 },
                    pageSize: { type: "integer", example: 10 },
                    pageNum: { type: "integer", example: 10, description: "Total pages" }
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
    const result = await listNotesUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Update an existing note
   */
  async handleUpdate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Update a note'
      #swagger.description = 'Updates an existing note by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Note ID (UUID)'
      }

      #swagger.requestBody = {
        required: true,
        description: 'Updated note data',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["title"],
              properties: {
                title: { 
                  type: "string", 
                  example: "Updated Note",
                  description: "Note title (required)"
                },
                content: { 
                  type: "string", 
                  example: "Updated content...",
                  description: "Note content (optional)"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Note updated successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data updated successfully" }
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
    await updateNoteUseCase.execute(id, req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  /**
   * Delete a note
   */
  async handleDelete(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Delete a note'
      #swagger.description = 'Permanently deletes a note by ID.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Note ID (UUID)'
      }

      #swagger.responses[200] = {
        description: 'Note deleted successfully',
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
    await deleteNoteUseCase.execute(id)
    res.json({
      message: langHelper.t('DataDeletedSuccessfully'),
    })
  }

  /**
   * Archive a single note
   */
  async handleArchive(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Archive a note'
      #swagger.description = 'Sets the archived flag to true for a note.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['id'] = {
        in: 'path',
        required: true,
        type: 'string',
        description: 'Note ID (UUID)'
      }

      #swagger.responses[200] = {
        description: 'Note archived successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data updated successfully" }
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
    await archiveNoteUseCase.execute(id)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
    })
  }

  /**
   * Bulk archive multiple notes (ORCHESTRATOR demo)
   */
  async handleBulkArchive(req: Request, res: Response) {
    /*
      #swagger.tags = ['Note']
      #swagger.summary = 'Bulk archive notes'
      #swagger.description = 'Archives multiple notes in a single request. Demonstrates orchestrator pattern with partial success handling.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        description: 'Array of note IDs to archive',
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ids"],
              properties: {
                ids: { 
                  type: "array", 
                  items: { type: "string" },
                  example: ["id1", "id2", "id3"],
                  description: "Array of note IDs to archive"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Bulk archive completed (may have partial failures)',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data updated successfully" },
                data: { 
                  type: "object",
                  properties: {
                    successCount: { type: "integer", example: 2 },
                    failedCount: { type: "integer", example: 1 },
                    failedIds: { 
                      type: "array", 
                      items: { type: "string" },
                      example: ["id3"]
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
    const result = await bulkArchiveNotesUseCase.execute(req.body)
    res.json({
      message: langHelper.t('DataUpdatedSuccessfully'),
      data: result,
    })
  }
}

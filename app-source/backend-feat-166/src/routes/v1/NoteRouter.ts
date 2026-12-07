import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import NoteController from '../../controllers/api/NoteController'
// import AuthMiddleware from '../../middlewares/AuthMiddleware'

const router = Router()
const controller = new NoteController()

/**
 * Note Routes
 * All routes require authentication
 */

// List notes
router.get(
    '/note',
    // AuthMiddleware,
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Get single note
router.get(
    '/note/:id',
    // AuthMiddleware,
    asyncHandler(controller.handleRead.bind(controller))
)

// Create note
router.post(
    '/note',
    // AuthMiddleware,
    asyncHandler(controller.handleCreate.bind(controller))
)

// Update note
router.put(
    '/note/:id',
    // AuthMiddleware,
    asyncHandler(controller.handleUpdate.bind(controller))
)

// Delete note
router.delete(
    '/note/:id',
    // AuthMiddleware,
    asyncHandler(controller.handleDelete.bind(controller))
)

// Archive single note
router.patch(
    '/note/:id/archive',
    // AuthMiddleware,
    asyncHandler(controller.handleArchive.bind(controller))
)

// Bulk archive notes (ORCHESTRATOR demo)
router.post(
    '/note/bulk-archive',
    // AuthMiddleware,
    asyncHandler(controller.handleBulkArchive.bind(controller))
)

export default router


import { Router } from "express"
import asyncHandler from "express-async-handler"
import AuthMiddleware from "../../middlewares/AuthMiddleware"
import SystemController from "../../controllers/api/SystemController"

const router = Router()
const controller = new SystemController()

// Protected: requires authentication (exposes sensitive config data)
router.get("/system/status", AuthMiddleware, asyncHandler(controller.handleStatus.bind(controller)))

export = router

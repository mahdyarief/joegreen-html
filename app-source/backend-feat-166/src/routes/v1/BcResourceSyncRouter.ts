import { Router } from "express";
import asyncHandler from "express-async-handler";
import AuthMiddleware from "../../middlewares/AuthMiddleware";
import requirePermission from "../../middlewares/RequirePermissionMiddleware";
import { PERMISSION_CODE } from "../../constants/permissions";
import { bcResourceSyncController } from "../../controllers/api/BcResourceSyncController";

const router = Router();

router.post(
    "/bc/resource-sync/resources",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(
        bcResourceSyncController.handleEnqueue.bind(bcResourceSyncController),
    ),
);

router.get(
    "/bc/resource-sync/resources/status",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(
        bcResourceSyncController.handleStatus.bind(bcResourceSyncController),
    ),
);

export default router;

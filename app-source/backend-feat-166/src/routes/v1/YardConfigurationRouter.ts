import { Router } from "express";
import asyncHandler from "express-async-handler";
import AuthMiddleware from "../../middlewares/AuthMiddleware";
import requirePermission from "../../middlewares/RequirePermissionMiddleware";
import { PERMISSION_CODE } from "../../constants/permissions";
import { yardConfigurationController } from "../../controllers/api/YardConfigurationController";

const router = Router();

router.get(
    "/dropdown/yard-candidates",
    AuthMiddleware,
    asyncHandler(
        yardConfigurationController.handleCandidates.bind(
            yardConfigurationController,
        ),
    ),
);

router.get(
    "/dropdown/yard-candidates/:id/lanes",
    AuthMiddleware,
    asyncHandler(
        yardConfigurationController.handleCandidateLanes.bind(
            yardConfigurationController,
        ),
    ),
);

router.get(
    "/yard-configurations",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.YARD_CONFIGURATION.READ),
    asyncHandler(
        yardConfigurationController.handleList.bind(
            yardConfigurationController,
        ),
    ),
);

router.get(
    "/yard-configurations/:id",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.YARD_CONFIGURATION.READ),
    asyncHandler(
        yardConfigurationController.handleDetail.bind(
            yardConfigurationController,
        ),
    ),
);

router.post(
    "/yard-configurations",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.YARD_CONFIGURATION.CREATE),
    asyncHandler(
        yardConfigurationController.handleCreate.bind(
            yardConfigurationController,
        ),
    ),
);

router.put(
    "/yard-configurations/:id",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.YARD_CONFIGURATION.UPDATE),
    asyncHandler(
        yardConfigurationController.handleUpdate.bind(
            yardConfigurationController,
        ),
    ),
);

export default router;

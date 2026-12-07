import { Router } from "express";
import asyncHandler from "express-async-handler";
import AuthMiddleware from "../../middlewares/AuthMiddleware";
import requirePermission from "../../middlewares/RequirePermissionMiddleware";
import { requirePlanningInternal } from "../../middlewares/RequirePlanningInternalMiddleware";
import { PERMISSION_CODE } from "../../constants/permissions";
import { productionPlanningController } from "../../controllers/api/ProductionPlanningController";

const router = Router();
router.get(
    "/production-plannings/sales-order-candidates",
    AuthMiddleware,
    requirePlanningInternal,
    asyncHandler(
        productionPlanningController.handleSalesOrderCandidates.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/dropdown/yards",
    AuthMiddleware,
    requirePlanningInternal,
    asyncHandler(
        productionPlanningController.handleYards.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/dropdown/yards/:id/lanes",
    AuthMiddleware,
    requirePlanningInternal,
    asyncHandler(
        productionPlanningController.handleLanes.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/dropdown/production-planning-yards",
    AuthMiddleware,
    requirePlanningInternal,
    asyncHandler(
        productionPlanningController.handleHistoricalYards.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/production-plannings",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.READ),
    asyncHandler(
        productionPlanningController.handleList.bind(
            productionPlanningController,
        ),
    ),
);

router.post(
    "/production-plannings",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.CREATE),
    asyncHandler(
        productionPlanningController.handleCreate.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/production-plannings/:id",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.READ),
    asyncHandler(
        productionPlanningController.handleDetail.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/production-plannings/:id/bundles",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.READ),
    asyncHandler(
        productionPlanningController.handleBundles.bind(
            productionPlanningController,
        ),
    ),
);

router.get(
    "/production-plannings/:id/edit-data",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.UPDATE),
    asyncHandler(
        productionPlanningController.handleEditData.bind(
            productionPlanningController,
        ),
    ),
);

router.put(
    "/production-plannings/:id",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.UPDATE),
    asyncHandler(
        productionPlanningController.handleUpdate.bind(
            productionPlanningController,
        ),
    ),
);

router.delete(
    "/production-plannings/:id",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLANNING.DELETE),
    asyncHandler(
        productionPlanningController.handleDelete.bind(
            productionPlanningController,
        ),
    ),
);

export default router;

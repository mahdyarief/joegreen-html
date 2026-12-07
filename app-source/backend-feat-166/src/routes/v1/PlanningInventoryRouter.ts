import { Router } from "express";
import asyncHandler from "express-async-handler";
import AuthMiddleware from "../../middlewares/AuthMiddleware";
import requirePermission from "../../middlewares/RequirePermissionMiddleware";
import { requirePlanningInternal } from "../../middlewares/RequirePlanningInternalMiddleware";
import { PERMISSION_CODE } from "../../constants/permissions";
import { planningInventoryController } from "../../controllers/api/PlanningInventoryController";

const router = Router();
// Lookup remains authenticated-only; action eligibility is rechecked by writers.
router.get(
    "/inventory-bundles/lookup",
    AuthMiddleware,
    asyncHandler(
        planningInventoryController.handleLookup.bind(
            planningInventoryController,
        ),
    ),
);
router.get(
    "/inventory-movements",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ),
    asyncHandler(
        planningInventoryController.handleHistory.bind(
            planningInventoryController,
        ),
    ),
);
router.post(
    "/inventory-movements/stock-in",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN),
    asyncHandler(
        planningInventoryController.handleStockIn.bind(
            planningInventoryController,
        ),
    ),
);
router.post(
    "/inventory-movements/stock-out",
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT),
    asyncHandler(
        planningInventoryController.handleStockOut.bind(
            planningInventoryController,
        ),
    ),
);

// Keep static Summary before :id, with audience protection independent of RBAC enforcement.
router.get(
    "/production-plan-reports/summary",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ),
    asyncHandler(
        planningInventoryController.handleSummary.bind(
            planningInventoryController,
        ),
    ),
);
router.get(
    "/production-plan-reports",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ),
    asyncHandler(
        planningInventoryController.handleReports.bind(
            planningInventoryController,
        ),
    ),
);
router.get(
    "/production-plan-reports/:id",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.READ),
    asyncHandler(
        planningInventoryController.handleReportDetail.bind(
            planningInventoryController,
        ),
    ),
);
router.post(
    "/production-plan-reports/:id/lanes/:laneId/validate",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(
        PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
    ),
    asyncHandler(
        planningInventoryController.handleValidateLane.bind(
            planningInventoryController,
        ),
    ),
);

export default router;

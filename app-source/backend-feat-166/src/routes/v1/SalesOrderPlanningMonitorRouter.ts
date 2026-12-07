import { Router } from "express";
import asyncHandler from "express-async-handler";
import AuthMiddleware from "../../middlewares/AuthMiddleware";
import requirePermission from "../../middlewares/RequirePermissionMiddleware";
import { requirePlanningInternal } from "../../middlewares/RequirePlanningInternalMiddleware";
import { PERMISSION_CODE } from "../../constants/permissions";
import { salesOrderPlanningMonitorController } from "../../controllers/api/SalesOrderPlanningMonitorController";

const router = Router();

router.get(
    "/sales-order-planning-monitors",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(
        PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
    ),
    asyncHandler(
        salesOrderPlanningMonitorController.handleList.bind(
            salesOrderPlanningMonitorController,
        ),
    ),
);

router.get(
    "/sales-order-planning-monitors/:id",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(
        PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
    ),
    asyncHandler(
        salesOrderPlanningMonitorController.handleOverview.bind(
            salesOrderPlanningMonitorController,
        ),
    ),
);

router.get(
    "/sales-order-planning-monitors/:id/lines",
    AuthMiddleware,
    requirePlanningInternal,
    requirePermission(
        PERMISSION_CODE.INVENTORY.SALES_ORDER_PLANNING_MONITOR.READ,
    ),
    asyncHandler(
        salesOrderPlanningMonitorController.handleLines.bind(
            salesOrderPlanningMonitorController,
        ),
    ),
);

export default router;

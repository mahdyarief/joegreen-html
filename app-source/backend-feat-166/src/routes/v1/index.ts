import { Router, Request, Response } from "express";
import config from "../../config/AllConfig";
import SystemRouter from "./SystemRouter";
import NoteRouter from "./NoteRouter";
import RoleRouter from "./RoleRouter";
import AccountRouter from "./AccountRouter";
import CustomerRouter from "./CustomerRouter";
import ProjectRouter from "./ProjectRouter";
import AuthRouter from "./AuthRouter";
import DropdownRouter from "./DropdownRouter";
import ProductMasterRouter from "./ProductMasterRouter";
import OrderRouter from "./OrderRouter";
import TruckRouter from "./TruckRouter";
import NotificationRouter from "./NotificationRouter";
import SystemSettingRouter from "./SystemSettingRouter";
import DeliveryBlackoutRouter from "./DeliveryBlackoutRouter";
import UploadRouter from "./UploadRouter";
import ItemRouter from "./ItemRouter";
import QrBatchRouter from "./QrBatchRouter";
import QrRouter from "./QrRouter";
import QrBundleRouter from "./QrBundleRouter";
import StockMovementRouter from "./StockMovementRouter";
import ScanReportRouter from "./ScanReportRouter";
import StockReportRouter from "./StockReportRouter";
import EmailTestRouter from "./EmailTestRouter";
import JobSchedulerRouter from "./JobSchedulerRouter";
import CustomerActivityReportRouter from "./CustomerActivityReportRouter";
import CustomerComplaintReportRouter from "./CustomerComplaintReportRouter";
import ProductContributionReportRouter from "./ProductContributionReportRouter";
import OrderVolumeTrendReportRouter from "./OrderVolumeTrendReportRouter";
import PermissionRouter from "./PermissionRouter";
import OrderReplacementClaimRouter from "./OrderReplacementClaimRouter";
import AdjustmentRouter from "./AdjustmentRouter";
import UserGuideRouter from "./UserGuideRouter";
import BcIntegrationRouter from "./BcIntegrationRouter";
import YardConfigurationRouter from "./YardConfigurationRouter";
import ProductionPlanningRouter from "./ProductionPlanningRouter";
import PlanningInventoryRouter from "./PlanningInventoryRouter";
import SalesOrderPlanningMonitorRouter from "./SalesOrderPlanningMonitorRouter";
import BcResourceSyncRouter from "./BcResourceSyncRouter";

const router = Router();

router.get("/", (req: Request, res: Response) => {
    const { APP_NAME, APP_VERSION } = config.const;

    res.json({
        APP_NAME,
        APP_VERSION,
    });
});

// SystemRouter hanya aktif di non-production (expose sensitive config)
if (!config.env.IS_PRODUCTION) {
    router.use(SystemRouter);
    router.use(EmailTestRouter);
}

router.use(AuthRouter);
router.use(NoteRouter);
router.use(RoleRouter);
router.use(PermissionRouter);
router.use(AccountRouter);
router.use(CustomerRouter);
router.use(ProjectRouter);
router.use(DropdownRouter);
router.use(ProductMasterRouter);
router.use(ItemRouter);
router.use(QrBatchRouter);
router.use(QrBundleRouter);
router.use(QrRouter);
router.use(StockMovementRouter);
router.use(ScanReportRouter);
router.use(StockReportRouter);
router.use(AdjustmentRouter);
router.use(OrderRouter);
router.use(OrderReplacementClaimRouter);
router.use(TruckRouter);
router.use(NotificationRouter);
router.use(SystemSettingRouter);
router.use(DeliveryBlackoutRouter);
router.use(UploadRouter);
router.use(JobSchedulerRouter);
router.use(BcIntegrationRouter);
router.use(YardConfigurationRouter);
router.use(ProductionPlanningRouter);
router.use(PlanningInventoryRouter);
router.use(SalesOrderPlanningMonitorRouter);
router.use(BcResourceSyncRouter);
router.use(CustomerActivityReportRouter);
router.use(CustomerComplaintReportRouter);
router.use(ProductContributionReportRouter);
router.use(OrderVolumeTrendReportRouter);
router.use(UserGuideRouter);

export = router;

import inventoryMovementBundle from "./InventoryMovementBundleModel";
import inventoryMovement from "./InventoryMovementModel";
import { Sequelize } from "sequelize";
import { TModels } from "../types/TModels";
import note from "./NoteModel";
import productionPlanning from "./ProductionPlanningModel";
import productionPlanningSource from "./ProductionPlanningSourceModel";
import productionPlanningLane from "./ProductionPlanningLaneModel";
import productionPlanningPo from "./ProductionPlanningPoModel";
import productionPlanningPoLine from "./ProductionPlanningPoLineModel";
import productionPlanningBundle from "./ProductionPlanningBundleModel";
import yardCandidate from "./YardCandidateModel";
import yardConfiguration from "./YardConfigurationModel";
import yardLaneConfiguration from "./YardLaneConfigurationModel";
import bcResourceSyncState from "./BcResourceSyncStateModel";
import role from "./RoleModel";
import account from "./AccountModel";
import customer from "./CustomerModel";
import project from "./ProjectModel";
import projectAccount from "./ProjectAccountModel";
import productMaster from "./ProductMasterModel";
import projectAllowedProduct from "./ProjectAllowedProductModel";
import truck from "./TruckModel";
import order from "./OrderModel";
import orderItem from "./OrderItemModel";
import orderStatusLog from "./OrderStatusLogModel";
import notification from "./NotificationModel";
import systemSetting from "./SystemSettingModel";
import deliveryBlackout from "./DeliveryBlackoutModel";
import upload from "./UploadModel";
import item from "./ItemModel";
import qrBatch from "./QrBatchModel";
import qrBundle from "./QrBundleModel";
import stockMovement from "./StockMovementModel";
import stockMovementBundle from "./StockMovementBundleModel";
import repacking from "./RepackingModel";
import repackingGroup from "./RepackingGroupModel";
import repackingSourceBundle from "./RepackingSourceBundleModel";
import repackingResultBatch from "./RepackingResultBatchModel";
import permission from "./PermissionModel";
import rolePermission from "./RolePermissionModel";
import orderReplacementClaim from "./OrderReplacementClaimModel";
import orderReplacementClaimItem from "./OrderReplacementClaimItemModel";
import orderReplacementClaimItemPhoto from "./OrderReplacementClaimItemPhotoModel";
import orderChangeLog from "./OrderChangeLogModel";
import userGuide from "./UserGuideModel";
import userGuideRole from "./UserGuideRoleModel";
import bcIntegrationRun from "./BcIntegrationRunModel";
import bcIntegrationOutbox from "./BcIntegrationOutboxModel";
import bcCustomer from "./BcCustomerModel";
import bcItem from "./BcItemModel";
import bcItemUom from "./BcItemUomModel";
import bcBlanketSalesOrder from "./BcBlanketSalesOrderModel";
import bcBlanketSalesOrderLine from "./BcBlanketSalesOrderLineModel";
import bcReleasedProdOrder from "./BcReleasedProdOrderModel";
import bcReleasedProdOrderLine from "./BcReleasedProdOrderLineModel";
import bcResource from "./BcResourceModel";
import projectBsoLineProduct from "./ProjectBsoLineProductModel";
import bcSyncLog from "./BcSyncLogModel";
import bcSoStagingEntryLog from "./BcSoStagingEntryLogModel";

export default class AllModel {
    load(sequelize: Sequelize) {
        const Note = note.load(sequelize);
        const ProductionPlanning = productionPlanning.load(sequelize);
        const ProductionPlanningSource =
            productionPlanningSource.load(sequelize);
        const ProductionPlanningLane = productionPlanningLane.load(sequelize);
        const ProductionPlanningPo = productionPlanningPo.load(sequelize);
        const ProductionPlanningPoLine =
            productionPlanningPoLine.load(sequelize);
        const ProductionPlanningBundle =
            productionPlanningBundle.load(sequelize);
        const YardCandidate = yardCandidate.load(sequelize);
        const YardConfiguration = yardConfiguration.load(sequelize);
        const YardLaneConfiguration = yardLaneConfiguration.load(sequelize);
        const BcResourceSyncState = bcResourceSyncState.load(sequelize);
        const Role = role.load(sequelize);
        const Account = account.load(sequelize);
        const Customer = customer.load(sequelize);
        const Project = project.load(sequelize);
        const ProjectAccount = projectAccount.load(sequelize);
        const ProductMaster = productMaster.load(sequelize);
        const ProjectAllowedProduct = projectAllowedProduct.load(sequelize);
        const Truck = truck.load(sequelize);
        const Order = order.load(sequelize);
        const OrderItem = orderItem.load(sequelize);
        const OrderStatusLog = orderStatusLog.load(sequelize);
        const Notification = notification.load(sequelize);
        const SystemSetting = systemSetting.load(sequelize);
        const DeliveryBlackout = deliveryBlackout.load(sequelize);
        const Upload = upload.load(sequelize);
        const Item = item.load(sequelize);
        const QrBatch = qrBatch.load(sequelize);
        const QrBundle = qrBundle.load(sequelize);
        const InventoryMovement = inventoryMovement.load(sequelize);
        const InventoryMovementBundle = inventoryMovementBundle.load(sequelize);
        const StockMovement = stockMovement.load(sequelize);
        const StockMovementBundle = stockMovementBundle.load(sequelize);
        const Repacking = repacking.load(sequelize);
        const RepackingGroup = repackingGroup.load(sequelize);
        const RepackingSourceBundle = repackingSourceBundle.load(sequelize);
        const RepackingResultBatch = repackingResultBatch.load(sequelize);
        const Permission = permission.load(sequelize);
        const RolePermission = rolePermission.load(sequelize);
        const OrderReplacementClaim = orderReplacementClaim.load(sequelize);
        const OrderReplacementClaimItem =
            orderReplacementClaimItem.load(sequelize);
        const OrderReplacementClaimItemPhoto =
            orderReplacementClaimItemPhoto.load(sequelize);
        const OrderChangeLog = orderChangeLog.load(sequelize);
        const UserGuide = userGuide.load(sequelize);
        const UserGuideRole = userGuideRole.load(sequelize);
        const BcIntegrationRun = bcIntegrationRun.load(sequelize);
        const BcIntegrationOutbox = bcIntegrationOutbox.load(sequelize);
        const BcCustomer = bcCustomer.load(sequelize);
        const BcItem = bcItem.load(sequelize);
        const BcItemUom = bcItemUom.load(sequelize);
        const BcBlanketSalesOrder = bcBlanketSalesOrder.load(sequelize);
        const BcBlanketSalesOrderLine = bcBlanketSalesOrderLine.load(sequelize);
        const BcReleasedProdOrder = bcReleasedProdOrder.load(sequelize);
        const BcReleasedProdOrderLine = bcReleasedProdOrderLine.load(sequelize);
        const BcResource = bcResource.load(sequelize);
        const ProjectBsoLineProduct = projectBsoLineProduct.load(sequelize);
        const BcSyncLog = bcSyncLog.load(sequelize);
        const BcSoStagingEntryLog = bcSoStagingEntryLog.load(sequelize);

        const models: TModels = {
            ProductionPlanning,
            ProductionPlanningSource,
            ProductionPlanningLane,
            ProductionPlanningPo,
            ProductionPlanningPoLine,
            ProductionPlanningBundle,
            YardCandidate,
            YardConfiguration,
            YardLaneConfiguration,
            BcResourceSyncState,
            Note,
            Role,
            Account,
            Customer,
            Project,
            ProjectAccount,
            ProductMaster,
            ProjectAllowedProduct,
            Truck,
            Order,
            OrderItem,
            OrderStatusLog,
            Notification,
            SystemSetting,
            DeliveryBlackout,
            Upload,
            Item,
            QrBatch,
            QrBundle,
            InventoryMovement,
            InventoryMovementBundle,
            StockMovement,
            StockMovementBundle,
            Repacking,
            RepackingGroup,
            RepackingSourceBundle,
            RepackingResultBatch,
            Permission,
            RolePermission,
            OrderReplacementClaim,
            OrderReplacementClaimItem,
            OrderReplacementClaimItemPhoto,
            OrderChangeLog,
            UserGuide,
            UserGuideRole,
            BcIntegrationRun,
            BcIntegrationOutbox,
            BcCustomer,
            BcItem,
            BcItemUom,
            BcBlanketSalesOrder,
            BcBlanketSalesOrderLine,
            BcReleasedProdOrder,
            BcReleasedProdOrderLine,
            BcResource,
            ProjectBsoLineProduct,
            BcSyncLog,
            BcSoStagingEntryLog,
        };

        role.associates(models);
        productionPlanning.associates(models);
        productionPlanningSource.associates(models);
        productionPlanningLane.associates(models);
        productionPlanningPo.associates(models);
        productionPlanningPoLine.associates(models);
        productionPlanningBundle.associates(models);
        yardCandidate.associates(models);
        yardConfiguration.associates(models);
        yardLaneConfiguration.associates(models);
        bcResourceSyncState.associates(models);
        account.associates(models);
        customer.associates(models);
        project.associates(models);
        projectAccount.associates(models);
        productMaster.associates(models);
        projectAllowedProduct.associates(models);
        truck.associates(models);
        order.associates(models);
        orderItem.associates(models);
        orderStatusLog.associates(models);
        notification.associates(models);
        systemSetting.associates(models);
        deliveryBlackout.associates(models);
        upload.associates(models);
        item.associates(models);
        qrBatch.associates(models);
        qrBundle.associates(models);
        inventoryMovement.associates(models);
        inventoryMovementBundle.associates(models);
        stockMovement.associates(models);
        stockMovementBundle.associates(models);
        repacking.associates(models);
        repackingGroup.associates(models);
        repackingSourceBundle.associates(models);
        repackingResultBatch.associates(models);
        permission.associates(models);
        rolePermission.associates(models);
        orderReplacementClaim.associates(models);
        orderReplacementClaimItem.associates(models);
        orderReplacementClaimItemPhoto.associates(models);
        orderChangeLog.associates(models);
        userGuide.associates(models);
        userGuideRole.associates(models);
        bcIntegrationRun.associates(models);
        bcIntegrationOutbox.associates(models);
        bcCustomer.associates(models);
        bcItem.associates(models);
        bcItemUom.associates(models);
        bcBlanketSalesOrder.associates(models);
        bcBlanketSalesOrderLine.associates(models);
        bcReleasedProdOrder.associates(models);
        bcReleasedProdOrderLine.associates(models);
        bcResource.associates(models);
        projectBsoLineProduct.associates(models);
        bcSyncLog.associates(models);
        bcSoStagingEntryLog.associates(models);

        return models;
    }
}

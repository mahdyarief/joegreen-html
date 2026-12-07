import { useQuery } from "@tanstack/react-query";
import { Permission, usePermission } from "~/lib/permission";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import type {
  PlanningInventoryApiListInventoryMovementsRequest,
  ProductionPlanReportApiGetProductionPlanReportSummaryRequest,
  ProductionPlanReportApiListProductionPlanReportsRequest,
} from "~/sdk";

function useInventoryReadAccess(report: boolean) {
  const { user } = useAuth();
  const { has } = usePermission();
  return {
    accountId: user?.id?.toLowerCase() ?? "",
    canRead: report
      ? user?.permissionType === "INTERNAL" && has(Permission.INVENTORY_PRODUCTION_PLAN_REPORT_READ)
      : has(Permission.INVENTORY_STOCK_MOVEMENT_READ) && has(Permission.INVENTORY_ITEM_READ),
    canValidate: report && user?.permissionType === "INTERNAL" && has(Permission.INVENTORY_PRODUCTION_PLAN_REPORT_VALIDATE),
  };
}

/** Permission gating is independent from the Item-header read used by the History page. */
export function useInventoryMovementHistory(filters: PlanningInventoryApiListInventoryMovementsRequest, enabled = true) {
  const access = useInventoryReadAccess(false);
  return useQuery({
    ...queries.inventoryMovements.history(access, filters),
    enabled: enabled && Boolean(access.accountId) && access.canRead && Boolean(filters.itemId),
  });
}

export function useProductionPlanReportSummary(filters: ProductionPlanReportApiGetProductionPlanReportSummaryRequest, enabled = true) {
  const access = useInventoryReadAccess(true);
  return useQuery({
    ...queries.productionPlanReports.summary(access, filters),
    enabled: enabled && Boolean(access.accountId) && access.canRead && Boolean(filters.dueDateFrom && filters.dueDateTo),
  });
}

export function useProductionPlanReports(filters: ProductionPlanReportApiListProductionPlanReportsRequest, enabled = true) {
  const access = useInventoryReadAccess(true);
  return useQuery({
    ...queries.productionPlanReports.list(access, filters),
    enabled: enabled && Boolean(access.accountId) && access.canRead && Boolean(filters.dueDateFrom && filters.dueDateTo),
  });
}

export function useProductionPlanReport(id: string, enabled = true) {
  const access = useInventoryReadAccess(true);
  return useQuery({
    ...queries.productionPlanReports.detail(access, id),
    enabled: enabled && Boolean(access.accountId) && access.canRead && Boolean(id),
  });
}

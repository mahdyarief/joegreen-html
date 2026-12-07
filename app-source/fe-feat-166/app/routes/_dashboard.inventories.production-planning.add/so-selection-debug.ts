import type { PlanningSalesOrderCandidate, RealPlanningCurrentSalesOrder } from "~/sdk";
import dayjs from "~/lib/dayjs";
import type { PlanningOrder } from "~/lib/production-plan-demo-bundles";
import type { ProductionPlanningDebugFixture } from "../_dashboard.inventories.production-plan-demo/debug/production-planning-debug-fixtures";

export type SelectionDebugFixture = ProductionPlanningDebugFixture & {
  salesOrderCandidates: PlanningSalesOrderCandidate[];
};

/** Decorate only real-form debug data; the retained prototype's factory stays unchanged. */
export function withSoSelectionDebug(fixture: ProductionPlanningDebugFixture, productionDueDate: string, savedHeaders?: readonly RealPlanningCurrentSalesOrder[]): SelectionDebugFixture {
  const base = dayjs(productionDueDate);
  const period = (offset: number) => ({ deliveryStartDate: base.add(offset, "day").format("YYYY-MM-DD"), deliveryEndDate: base.add(offset + 4, "day").format("YYYY-MM-DD") });
  const headers = new Map(savedHeaders?.map(order => [order.id, order]));
  const orders = fixture.orders.map(order => {
    const saved = headers.get(order.id);
    return { ...order, ...(savedHeaders
      ? { deliveryStartDate: saved?.deliveryStartDate ?? null, deliveryEndDate: saved?.deliveryEndDate ?? null }
      : period(0)) };
  });
  const orderLines = new Map(fixture.orderLines);
  const template = orders[0];
  const additional: PlanningOrder[] = template ? Array.from({ length: 24 }, (_, index) => {
    const id = 900101 + index;
    const header = { ...template, id, orderCode: `DEBUG-SO-${id}`, customerPoNumber: `DEBUG-PO-${id}`, ...period(index % 3 === 0 ? 2 : -1) };
    orderLines.set(id, (fixture.orderLines.get(template.id) ?? []).slice(0, 3).map((line, lineIndex) => ({
      ...line, id: `debug-selector-${id}-${lineIndex}`, orderId: id, orderCode: header.orderCode,
    })));
    return header;
  }) : [];
  const salesOrderCandidates = [...orders, ...additional].flatMap((order): PlanningSalesOrderCandidate[] => {
    const lines = (orderLines.get(order.id) ?? []).filter(line => line.category === "PANEL");
    if (!order.deliveryStartDate || !order.deliveryEndDate) return [];
    if (!lines.some(line => (line.quantity ?? 0) > (line.qtyProductionPlanned ?? 0))) return [];
    return [{
      id: order.id, orderCode: order.orderCode, customerPoNumber: order.customerPoNumber ?? null,
      deliveryStartDate: order.deliveryStartDate, deliveryEndDate: order.deliveryEndDate,
      Project: order.Project ? { id: `debug-project-${order.id}`, code: order.Project.code, name: order.Project.name,
        Customer: order.Project.Customer ? { id: `debug-customer-${order.id}`, company: order.Project.Customer.company,
          registrationNumber: order.Project.Customer.registrationNumber } : null } : null,
      panelLineCount: lines.length,
      fullLineCount: lines.filter(line => line.quantity === line.qtyProductionPlanned).length,
      partialLineCount: lines.filter(line => (line.qtyProductionPlanned ?? 0) > 0 && (line.qtyProductionPlanned ?? 0) < (line.quantity ?? 0)).length,
      notPlannedLineCount: lines.filter(line => (line.qtyProductionPlanned ?? 0) === 0).length,
    }];
  });
  return { ...fixture, orders, orderLines, salesOrderCandidates };
}

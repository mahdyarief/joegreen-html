import { ExclamationCircleOutlined } from "@ant-design/icons";
import { useMonitorDetailDebug } from "~/components/planning-monitor-debug";
import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Empty, Table, Typography, type TableProps } from "antd";
import { Link, useLocation, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { HeaderHint } from "~/components/production-planning-preview";
import Card from "~/components/card";
import DisplayItemValue from "~/components/display-item-value";
import DisplayOrderStatus from "~/components/display-order-status";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { AllocationStatusTag, MonitorFilters, monitorHints, monitorTableClassName, useMonitorControls } from "~/components/sales-order-planning-monitor-controls";
import { queries } from "~/queries";
import { planningApiError } from "~/lib/production-planning-api";
import { monitorListBackUrl } from "~/lib/production-planning-navigation";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import { usePermission, withPermission } from "~/lib/permission";
import { RealPlanningErrorResponseCodeEnum } from "~/sdk";
import type { PlanningMonitorAllocation, PlanningMonitorLine } from "~/sdk";

function MonitorDetailPage() {
  const { id = "" } = useParams();
  const numericId = Number(id);
  const validId = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(numericId);
  const location = useLocation(), controls = useMonitorControls(20), { has } = usePermission();
  const debug = useMonitorDetailDebug(controls);
  const backUrl = monitorListBackUrl(location.state);
  const listSearch = backUrl.slice("/inventories/sales-order-planning-monitor".length);
  const remoteOverview = useQuery({ ...queries.salesOrderPlanningMonitors.overview(numericId), enabled: !debug.active && validId, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false });
  const overview = debug.overview ?? remoteOverview;
  const remoteLines = useQuery({
    ...queries.salesOrderPlanningMonitors.lines({ id: numericId, page: controls.page, pageSize: controls.pageSize, itemCode: controls.text.search || undefined, planningStatus: controls.status || undefined }),
    enabled: !debug.active && validId && overview.isSuccess && !controls.validationError,
    refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false,
  });
  const lines = debug.lines ?? remoteLines;
  const [expanded, setExpanded] = useState<readonly string[]>([]);
  useEffect(() => { setExpanded([]); }, [debug.key, numericId, controls.page, controls.pageSize, controls.text.search, controls.status, lines.dataUpdatedAt]);
  const visible = lines.data?.records ?? [];
  const expandableIds = visible.filter(row => row.allocations.length > 0).map(row => row.id);
  const allExpanded = expandableIds.length > 0 && expandableIds.every(key => expanded.includes(key));
  const columns: TableProps<PlanningMonitorLine>["columns"] = useMemo(() => [
    { title: <span>SALES ORDER<br />LINE</span>, width: 130, align: "right", render: (_, row) => formatNumber(row.displayOrder) },
    { title: "PRODUCT / ITEM CODE", width: 300, render: (_, row) => <div><strong>{row.snapProductName}</strong><div className="text-neutral-50">{row.itemCode ?? row.snapProductCode}</div></div> },
    { title: "LENGTH (mm)", width: 125, align: "right", render: (_, row) => row.lengthMm == null ? "-" : formatNumber(row.lengthMm) },
    { title: <HeaderHint label={<span>SALES ORDER<br />QTY (PCS)</span>} hint={monitorHints.ordered} />, width: 140, align: "right", render: (_, row) => formatNumber(row.quantity) },
    { title: <HeaderHint label={<span>PLANNED<br />QTY (PCS)</span>} hint={monitorHints.planned} />, width: 130, align: "right", render: (_, row) => formatNumber(row.qtyProductionPlanned) },
    { title: <HeaderHint label={<span>REMAINING<br />TO PLAN (PCS)</span>} hint={monitorHints.remaining} />, width: 150, align: "right", render: (_, row) => formatNumber(row.qtyRemainingToPlan) },
    { title: <HeaderHint label={<span>PLANNING<br />STATUS</span>} hint={monitorHints.lineStatus} />, width: 155, render: (_, row) => <AllocationStatusTag status={row.planningStatus} /> },
  ], []);
  if (!validId) return <div className="section py-6">{debug.controls}<Alert type="error" showIcon message="Invalid Sales Order monitor link." /><Link className="mt-3 inline-block" to={backUrl}>Back to Sales Order Planning Monitor</Link></div>;
  if (overview.isPending) return <div className="section py-6" role="status">{debug.controls}Loading Sales Order monitor...</div>;
  if (overview.isError || !overview.data) return <div className="section py-6">{debug.controls}<Alert type="error" showIcon message={overview.isError ? planningApiError(overview.error).message : "Sales Order not found."} action={<Button onClick={() => void overview.refetch()}>Retry Overview</Button>} /><Link className="mt-3 inline-block" to={backUrl}>Back to Sales Order Planning Monitor</Link></div>;
  const record = overview.data;
  const lineError = lines.isError ? planningApiError(lines.error) : null;
  const lineFeedback = lineError?.code === RealPlanningErrorResponseCodeEnum.ProductionPlanningMonitorAllocationLimit
    ? "There is too much planning detail to display. Show fewer rows per page or narrow your filters."
    : lineError?.code === RealPlanningErrorResponseCodeEnum.ProductionPlanningDataInconsistent
      ? "Planning quantities do not match this Sales Order. Contact your administrator for help."
      : "Unable to load panel lines. Select Retry to try again.";
  return <>{debug.controls}<Meta title={`${record.orderCode} - Planning Monitor`} /><PageTitle title={record.orderCode} description="Sales Order Planning Monitor" backUrl={backUrl} backLabel="Back to Sales Order Planning Monitor" />
    <div className="section py-6">
      <Card separator icon={<BoxOutlineIcon />} title="Overview">
        <div className="space-y-5">
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3 [&>div]:min-w-0 [&>div]:[overflow-wrap:anywhere]">
            <DisplayItemValue label="ORDER ID" value={record.orderCode} />
            <DisplayItemValue label="CUSTOMER PO" value={record.customerPoNumber?.trim() || "-"} />
            <DisplayItemValue label="PROJECT" value={record.Project ? <div><div className="text-xs font-normal text-neutral-60">{record.Project.code?.trim() || "-"}</div><div>{record.Project.name?.trim() || "-"}</div></div> : "-"} />
            <DisplayItemValue label="COMPANY NAME" value={record.Project?.Customer?.company?.trim() || "-"} />
            <DisplayItemValue label="ORDER STATUS" value={<DisplayOrderStatus status={record.status} />} />
            <DisplayItemValue label={<HeaderHint label="PLANNING STATUS" hint={monitorHints.orderStatus} />} value={<AllocationStatusTag status={record.planningStatus} />} />
          </div>
          <div className="grid grid-cols-2 gap-4 rounded-xl bg-neutral-10 p-4 md:grid-cols-4 [&>div]:min-w-0">
            <DisplayItemValue label={<HeaderHint label="PANEL LINES" hint={monitorHints.panelLines} />} value={formatNumber(record.panelLineCount)} />
            <DisplayItemValue label={<HeaderHint label="FULL" hint={monitorHints.full} />} value={formatNumber(record.fullLineCount)} />
            <DisplayItemValue label={<HeaderHint label="PARTIAL" hint={monitorHints.partial} />} value={formatNumber(record.partialLineCount)} />
            <DisplayItemValue label={<HeaderHint label="NOT PLANNED" hint={monitorHints.notPlanned} />} value={formatNumber(record.notPlannedLineCount)} />
          </div>
        </div>
      </Card>
    </div>
    <div className="section border-b bg-white py-5">
      <h3 className="mb-4 text-subtitle-1 font-bold">Panel Lines</h3>
      <MonitorFilters controls={controls} detail />

    </div>
    <div className="section py-6">
          <div className="mb-3 flex flex-wrap justify-end gap-3">
            <Button size="small" variant="outlined" color="primary" disabled={!!controls.validationError || lines.isFetching || lines.isError || !expandableIds.length} onClick={() => setExpanded(allExpanded ? [] : expandableIds)}>{allExpanded ? "Collapse All" : "Expand All"}</Button>

          </div>
          <Table<PlanningMonitorLine> tableLayout="fixed" className={monitorTableClassName} rowKey="id" loading={!controls.validationError && (lines.isFetching || lines.isPending)} dataSource={controls.validationError || lineError ? [] : visible} columns={columns} scroll={{ x: 1178 }}
            locale={{ emptyText: controls.validationError ? <div className="space-y-2" role="alert"><div><Typography.Text type="warning" strong><ExclamationCircleOutlined className="mr-2" aria-hidden="true" />{controls.validationError}</Typography.Text></div><Button size="small" onClick={controls.reset}>Reset filters</Button></div> : lineError ? <div className="space-y-2" role="alert"><div><Typography.Text type="danger" strong><ExclamationCircleOutlined className="mr-2" aria-hidden="true" />{lineFeedback}</Typography.Text></div><Button size="small" loading={lines.isFetching} onClick={() => void lines.refetch()}>Retry</Button></div> : !lines.isFetching && controls.page > 1 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="This page is empty. Go to the first page to view panel lines."><Button size="small" onClick={() => controls.setPage(1, controls.pageSize)}>Go to first page</Button></Empty> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No panel lines found. Try changing or clearing the filters." /> }}
            expandable={{
              columnWidth: 48, columnTitle: <span className="sr-only">Expand planning allocations</span>,
              expandedRowKeys: expanded,
              rowExpandable: row => row.allocations.length > 0,
              onExpandedRowsChange: keys => setExpanded(keys.map(String)),
              expandedRowRender: row => {
                const totals = row.allocations.reduce((total, allocation) => ({ initial: total.initial + allocation.allocatedQty, returned: total.returned + allocation.returnedPcs, current: total.current + allocation.currentPlannedPcs }), { initial: 0, returned: 0, current: 0 });
                return <div className="min-w-0 p-2"><Table<PlanningMonitorAllocation> tableLayout="fixed" className={monitorTableClassName} rowKey="id" pagination={false} dataSource={row.allocations} scroll={{ x: 1105 }}
                  columns={[
                    {
                      title: "PLANNING CODE", width: 200, render: (_, allocation) => !debug.active && has("inventory.production_planning.read")
                        ? <Link className="text-primary hover:underline" to={`/inventories/production-planning/${allocation.planningId}`} state={{ monitorOrderId: numericId, monitorDetailSearch: location.search, monitorSearch: listSearch }}>{allocation.planningCode}</Link>
                        : allocation.planningCode
                    },
                    { title: "PO NUMBER (BC)", width: 185, render: (_, allocation) => allocation.bcProdOrderNo?.trim() || "-" },
                    { title: "YARD / LANE", width: 180, render: (_, allocation) => `${allocation.yardCode} / ${allocation.laneCode}` },
                    { title: <HeaderHint label={<span>INITIAL PLAN<br />(PCS)</span>} hint={monitorHints.initialPlan} />, width: 180, align: "right", render: (_, allocation) => formatNumber(allocation.allocatedQty) },
                    { title: <HeaderHint label={<span>RETURNED TO SO<br />(PCS)</span>} hint={monitorHints.returned} />, width: 180, align: "right", render: (_, allocation) => formatNumber(allocation.returnedPcs) },
                    { title: <HeaderHint label={<span>CURRENT PLAN<br />(PCS)</span>} hint={monitorHints.currentPlan} />, width: 180, align: "right",
                      onCell: () => ({ style: { paddingRight: 16 } }), onHeaderCell: () => ({ style: { paddingRight: 16 } }),
                      render: (_, allocation) => formatNumber(allocation.currentPlannedPcs) },
                  ]}
                  summary={() => <Table.Summary.Row>
                    <Table.Summary.Cell index={0} colSpan={3}><strong>Allocation Total (PCS)</strong></Table.Summary.Cell>
                    <Table.Summary.Cell index={3} align="right"><strong>{formatNumber(totals.initial)}</strong></Table.Summary.Cell>
                    <Table.Summary.Cell index={4} align="right"><strong>{formatNumber(totals.returned)}</strong></Table.Summary.Cell>
                    <Table.Summary.Cell index={5} align="right" className="pr-4!"><strong>{formatNumber(totals.current)}</strong></Table.Summary.Cell>
                  </Table.Summary.Row>} /></div>;
              },
            }}
            pagination={{ current: controls.page, pageSize: controls.pageSize, disabled: !!controls.validationError, total: controls.validationError || lineError ? 0 : lines.data?.count ?? 0, simple: true, showQuickJumper: true, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`, showSizeChanger: { variant: "borderless", size: "small", options: [{ label: "10", value: 10 }, { label: "20", value: 20 }] }, pageSizeOptions: [10, 20], onChange: controls.setPage }} />
    </div>
  </>;
}
export default withPermission(MonitorDetailPage, "inventory.sales_order_planning_monitor.read");

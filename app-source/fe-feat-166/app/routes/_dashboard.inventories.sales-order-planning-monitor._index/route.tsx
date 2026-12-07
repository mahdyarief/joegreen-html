import { ExclamationCircleOutlined } from "@ant-design/icons";
import { useMonitorListDebug } from "~/components/planning-monitor-debug";
import { useMemo } from "react";
import { Button, Empty, Table, Tooltip, Typography, type TableProps } from "antd";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { HeaderHint } from "~/components/production-planning-preview";
import { MonitorFilters, monitorHints, monitorTableClassName, useMonitorControls } from "~/components/sales-order-planning-monitor-controls";
import { queries } from "~/queries";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import { withPermission } from "~/lib/permission";
import type { PlanningMonitorRecord } from "~/sdk";

function MonitorListPage() {
  const controls = useMonitorControls(); const navigate = useNavigate(); const location = useLocation();
  const debug = useMonitorListDebug(controls);
  const remoteQuery = useQuery({ ...queries.salesOrderPlanningMonitors.list({ page: controls.page, pageSize: controls.pageSize, search: controls.text.search || undefined, companyName: controls.text.company || undefined, projectName: controls.text.project || undefined, planningStatus: controls.status || undefined }), enabled: !debug.active && !controls.validationError, refetchOnWindowFocus: false });
  const query = debug.query ?? remoteQuery;
  const columns: TableProps<PlanningMonitorRecord>["columns"] = useMemo(() => [
    { title: "ORDER ID", width: 210, dataIndex: "orderCode" }, { title: "CUSTOMER PO", width: 190, render: (_: unknown, row: PlanningMonitorRecord) => row.customerPoNumber?.trim() || "-" },
    { title: "PROJECT", width: 220, render: (_: unknown, row: PlanningMonitorRecord) => row.Project ? <div><div className="text-xs text-neutral-60">{row.Project.code?.trim() || "-"}</div><div>{row.Project.name?.trim() || "-"}</div></div> : "-" }, { title: "COMPANY NAME", width: 200, render: (_: unknown, row: PlanningMonitorRecord) => row.Project?.Customer?.company?.trim() || "-" },
    { title: <HeaderHint label="PANEL LINES" hint={monitorHints.panelLines} />, width: 145, align: "right", render: (_: unknown, row: PlanningMonitorRecord) => formatNumber(row.panelLineCount) },
    { title: <HeaderHint label="FULL" hint={monitorHints.full} />, width: 90, align: "right", render: (_: unknown, row: PlanningMonitorRecord) => formatNumber(row.fullLineCount) }, { title: <HeaderHint label="PARTIAL" hint={monitorHints.partial} />, width: 100, align: "right", render: (_: unknown, row: PlanningMonitorRecord) => formatNumber(row.partialLineCount) }, { title: <HeaderHint label="NOT PLANNED" hint={monitorHints.notPlanned} />, width: 150, align: "right", render: (_: unknown, row: PlanningMonitorRecord) => formatNumber(row.notPlannedLineCount) },
    { title: "ACTION", width: 90, fixed: "right", align: "center", render: (_: unknown, row: PlanningMonitorRecord) => <Tooltip title="View detail"><Button size="small" color="primary" variant="outlined" icon={<EyeOutlineIcon className="size-4" />} aria-label={`View ${row.orderCode}`} disabled={debug.active} onClick={() => navigate(`/inventories/sales-order-planning-monitor/${row.id}`, { state: { monitorSearch: location.search } })} /></Tooltip> },
  ], [debug.active, location.search, navigate]);
  return <>
    {debug.controls}
    <Meta title="Sales Order Planning Monitor" />
    <PageTitle title="Sales Order Planning Monitor" description="Track Sales Order panel quantities allocated to processed production planning." />
    <div className="section py-5 border-b bg-white"><MonitorFilters controls={controls} /></div>
    <div className="section py-6">
            <Table className={monitorTableClassName} tableLayout="fixed" rowKey="id" loading={!controls.validationError && query.isFetching}
              dataSource={controls.validationError || query.isError ? [] : query.data?.records ?? []} columns={columns} scroll={{ x: 1395 }}
              locale={{ emptyText: controls.validationError ? <div className="space-y-2" role="alert"><div><Typography.Text type="warning" strong><ExclamationCircleOutlined className="mr-2" aria-hidden="true" />{controls.validationError}</Typography.Text></div><Button size="small" onClick={controls.reset}>Reset filters</Button></div> : query.isError ? <div className="space-y-2" role="alert"><div><Typography.Text type="danger" strong><ExclamationCircleOutlined className="mr-2" aria-hidden="true" />Unable to load Sales Orders. Select Retry to try again.</Typography.Text></div><div className="flex justify-center gap-2"><Button size="small" onClick={controls.reset}>Reset filters</Button><Button size="small" loading={!controls.validationError && query.isFetching} onClick={() => void query.refetch()}>Retry</Button></div></div> : !query.isFetching && controls.page > 1 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="This page is empty. Go to the first page to view Sales Orders."><Button size="small" onClick={() => controls.setPage(1, controls.pageSize)}>Go to first page</Button></Empty> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No Sales Orders found. Try changing or clearing the filters." /> }}
              pagination={{ current: controls.page, pageSize: controls.pageSize, disabled: !!controls.validationError, total: controls.validationError || query.isError ? 0 : query.data?.count ?? 0,
                simple: true, showQuickJumper: true, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
                onChange: controls.setPage }} />
    </div>
  </>;

}

export default withPermission(MonitorListPage, "inventory.sales_order_planning_monitor.read");

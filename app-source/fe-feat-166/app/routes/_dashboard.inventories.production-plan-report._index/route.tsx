import { useQuery } from "@tanstack/react-query";
import { Button, DatePicker, Empty, Form, Spin, Table, Tooltip, type TableProps } from "antd";
import { useMemo } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { apiClient } from "~/api/client";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import ProductionPlanReportSummaryCards from "~/components/production-plan-report-summary-cards";
import Tag from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { reportHints } from "~/lib/production-plan-report-hints";
import { useProductionPlanReportSummary, useProductionPlanReports } from "~/hooks/use-planning-inventory-queries";
import dayjs from "~/lib/dayjs";
import { Permission, withPermission } from "~/lib/permission";
import { planningApiError } from "~/lib/production-planning-api";
import { formatPlanningCount, formatPlanningPercentage } from "~/lib/production-planning-format";
import { getStockReportPaginationError, getStockReportPeriodError, isStockReportTimezone, STOCK_REPORT_MAX_DATE, STOCK_REPORT_MIN_DATE } from "~/lib/stock-report";
import { useAuth } from "~/providers/auth-provider";
import type { ProductionPlanReportListRecord } from "~/sdk";
import { ReportDebugControls, useReportDebug } from "./debug/report-debug";

const reportStatuses = {
  ON_CHECKING: { label: "On Checking", color: "orange" },
  FULL_STOCK_IN: { label: "Full Stock-In", color: "green" },
  PARTIAL_STOCK_IN: { label: "Partial Stock-In", color: "blue" },
} as const;

function ProductionPlanReportPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const previewDate = searchParams.get("dueDateFrom") ?? dayjs().tz("Asia/Singapore").startOf("month").format("YYYY-MM-DD");
  const previewEnd = searchParams.get("dueDateTo") ?? dayjs().tz("Asia/Singapore").endOf("month").format("YYYY-MM-DD");
  const previewPage = Number(searchParams.get("page") ?? 1), previewSize = Number(searchParams.get("pageSize") ?? 10);
  const debug = useReportDebug(undefined, {
    dueDate: previewDate, page: previewPage, pageSize: previewSize,
    ready: !getStockReportPeriodError(previewDate, previewEnd) && !getStockReportPaginationError(previewPage, previewSize),
  });
  const config = useQuery({
    queryKey: debug.active ? ["productionPlanReportPreviewConfig", user?.id, debug.key] : ["productionPlanReportConfig", user?.id, Permission.INVENTORY_PRODUCTION_PLAN_REPORT_READ],
    queryFn: async ({ signal }) => {
      if (debug.active) return { timezone: "Asia/Singapore" };
      const response = await apiClient.order.v1OrdersConfigGet({ signal });
      const timezone = response.data.data?.timezone;
      if (!isStockReportTimezone(timezone)) throw new Error("Application timezone is unavailable. Please retry.");
      return { timezone };
    },
    enabled: Boolean(user?.id),
    gcTime: debug.active ? 0 : 5 * 60 * 1000,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const timezone = config.isSuccess ? config.data.timezone : undefined;
  const defaults = useMemo(() => {
    if (!timezone) return undefined;
    const today = dayjs().tz(timezone);
    return { dueDateFrom: today.startOf("month").format("YYYY-MM-DD"), dueDateTo: today.endOf("month").format("YYYY-MM-DD") };
  }, [timezone]);
  const dueDateFrom = searchParams.get("dueDateFrom") ?? defaults?.dueDateFrom ?? "";
  const dueDateTo = searchParams.get("dueDateTo") ?? defaults?.dueDateTo ?? "";
  const parsePage = (name: string, fallback: number) => {
    const raw = searchParams.get(name);
    return raw === null ? fallback : /^\d+$/.test(raw) ? Number(raw) : NaN;
  };
  const page = parsePage("page", 1);
  const pageSize = parsePage("pageSize", 10);
  const periodError = getStockReportPeriodError(dueDateFrom, dueDateTo);
  const validationError = periodError ?? getStockReportPaginationError(page, pageSize);
  const ready = config.isSuccess && Boolean(timezone) && !validationError;
  const liveSummary = useProductionPlanReportSummary({ dueDateFrom, dueDateTo }, ready && !debug.active);
  const liveReports = useProductionPlanReports({ dueDateFrom, dueDateTo, page, pageSize }, ready && !debug.active);
  const summary = debug.active ? debug.summary : liveSummary;
  const reports = debug.active ? debug.reports : liveReports;

  function updateParams(values: Record<string, string>) {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(values).forEach(([key, value]) => next.set(key, value));
      return next;
    });
  }

  function resetFilters() {
    if (defaults) updateParams({ ...defaults, page: "1", pageSize: "10" });
  }

  const columns: TableProps<ProductionPlanReportListRecord>["columns"] = [
    { title: <span>PLANNING<br />CODE</span>, dataIndex: "code", width: 140 },
    { title: <span>PRODUCTION<br />DUE DATE</span>, dataIndex: "productionDueDate", width: 130, render: (value) => dayjs(value).format("YYYY-MM-DD") },
    { title: "YARD", dataIndex: "yardCode", width: 75 },
    { title: <HeaderHint label={<span>SO<br />COUNT</span>} hint={reportHints.soCount} />, dataIndex: "salesOrderCount", width: 100, align: "right", render: formatPlanningCount },
    { title: <span>CLOSED LANES<br />/ TOTAL</span>, width: 125, align: "right", render: (_, row) => {
      const closed = row.completedLaneCount + row.notCompletedLaneCount;
      const onChecking = row.laneCount - closed;
      return <Tooltip title={`${reportHints.closedLanes} Completed: ${formatPlanningCount(row.completedLaneCount)}. Not Completed: ${formatPlanningCount(row.notCompletedLaneCount)}. On Checking: ${formatPlanningCount(onChecking)}.`}>
        <span tabIndex={0}>{formatPlanningCount(closed)} / {formatPlanningCount(row.laneCount)}</span>
      </Tooltip>;
    } },
    { title: <HeaderHint label={<span>PLANNED<br />BUNDLES</span>} hint={reportHints.planned} />, dataIndex: "plannedBundles", width: 115, align: "right", render: formatPlanningCount },
    { title: <HeaderHint label={<span>STOCK-IN<br />BUNDLES</span>} hint={reportHints.stockIn} />, dataIndex: "stockInBundles", width: 115, align: "right", render: formatPlanningCount },
    { title: <HeaderHint label="GAP" hint={reportHints.gap} />, dataIndex: "gapBundles", width: 75, align: "right", render: formatPlanningCount },
    { title: <HeaderHint label="% STOCK-IN" hint={reportHints.percentage} />, dataIndex: "percentageStockIn", width: 120, align: "right", render: formatPlanningPercentage },
    { title: <HeaderHint label="STATUS" hint={reportHints.status} />, width: 160, render: (_, row) => {
      const status = reportStatuses[row.reportStatus];
      return <Tag color={status.color} className="whitespace-nowrap text-body-1">{status.label}</Tag>;
    } },
    { title: "ACTION", width: 75, fixed: "right", align: "center",
      onCell: (_, index) => ({ style: { backgroundColor: (index ?? 0) % 2 === 0 ? "var(--color-neutral-10, #fafafa)" : "#fff" } }),
      render: (_, row) => <Tooltip title="View detail"><Button size="small" color="primary" variant="outlined"
        icon={<EyeOutlineIcon className="size-4" />} aria-label={`View report ${row.code}`}
        onClick={() => navigate(`/inventories/production-plan-report/${row.id}`, {
          state: { reportListSearch: `?${searchParams.toString()}`, ...(debug.active ? { reportDebugScenario: debug.scenario, reportDebugDate: dueDateFrom } : {}) },
        })} /></Tooltip> },
  ];
  const denied = [config.error, summary.error, reports.error].some((error) => planningApiError(error).status === 403);

  return (
    <>
      <Meta title="Production Plan Report" />
      <PageTitle title="Production Plan Report" />
      <ReportDebugControls debug={debug} />
      {denied ? <Navigate to="/403" replace /> : config.isError ? (
        <div className="section py-6 text-body-1 text-red-600" role="status">{planningApiError(config.error).message}</div>
      ) : !timezone ? (
        <div className="section py-6" role="status" aria-label="Loading application timezone"><Spin /></div>
      ) : <>
        <div className="section border-b bg-white pt-6">
          <Form layout="vertical">
            <Form.Item label="Production Due Date" htmlFor="production-plan-report-period"
              className="max-w-xl" validateStatus={periodError ? "error" : undefined} help={periodError}>
              <DatePicker.RangePicker id="production-plan-report-period" size="large"
                className="w-full [&_.joe-green-picker-input>input]:p-0!"
                style={{ height: 79, padding: "36px 18px 10px" }}
                value={periodError ? null : [dayjs(dueDateFrom), dayjs(dueDateTo)]}
                format="YYYY-MM-DD" allowClear
                minDate={dayjs(STOCK_REPORT_MIN_DATE)} maxDate={dayjs(STOCK_REPORT_MAX_DATE)}
                disabledDate={(current, { from }) => {
                  if (!from) return false;
                  const start = current.isBefore(from, "day") ? current : from;
                  const end = current.isBefore(from, "day") ? from : current;
                  return end.isAfter(start.add(3, "month"), "day");
                }}
                onChange={(values) => {
                  if (values?.[0] && values[1]) updateParams({ dueDateFrom: values[0].format("YYYY-MM-DD"), dueDateTo: values[1].format("YYYY-MM-DD"), page: "1" });
                  else if (!values && defaults) updateParams({ ...defaults, page: "1" });
                }} />
            </Form.Item>
          </Form>
          {validationError && <div className="mb-6 flex flex-wrap items-center gap-2">
            {!periodError && <span role="status" className="text-body-1 text-red-600">{validationError}</span>}
            <Button onClick={resetFilters}>Reset filters</Button>
          </div>}
        </div>
        {ready && <>
          <section className="section py-6" aria-label="Production plan report summary">
            <Spin spinning={summary.isFetching}>
              <ProductionPlanReportSummaryCards data={summary.isError ? undefined : summary.data} />
            </Spin>
            {summary.isError && <div role="status" className="mt-2 text-body-1 text-red-600">Unable to load summary.</div>}
          </section>
          <div className="section py-6">
              <Table<ProductionPlanReportListRecord> rowKey="id" tableLayout="fixed" size="small"
                className="[&_thead_th]:align-middle [&_thead_th]:whitespace-nowrap [&_tbody_.joe-green-table-cell]:[overflow-wrap:anywhere]"
                columns={columns} dataSource={reports.isError ? [] : reports.data?.records ?? []} loading={reports.isFetching}
                scroll={{ x: 1230 }} locale={{ emptyText: reports.isError
                  ? <span role="status" className="break-words text-body-1 text-red-600">{planningApiError(reports.error).message}</span>
                  : page > 1 && reports.data && reports.data.count > 0
                    ? <Empty description="No reports on this page."><Button type="link" onClick={() => updateParams({ page: "1" })}>Go to first page</Button></Empty>
                    : <Empty description="No production plan reports found for the selected period." /> }}
                pagination={{ current: page, pageSize, total: reports.isError ? 0 : reports.data?.count ?? 0,
                  simple: true, showQuickJumper: true,
                  showTotal: (total, range) => `${formatPlanningCount(range[0])}-${formatPlanningCount(range[1])} of ${formatPlanningCount(total)}`,
                  onChange: (nextPage, nextSize) => updateParams({ page: String(nextSize === pageSize ? nextPage : 1), pageSize: String(nextSize) }),
                }} />
          </div>
        </>}
      </>}
    </>
  );
}

const PermissionGuardedProductionPlanReportPage = withPermission(
  ProductionPlanReportPage,
  Permission.INVENTORY_PRODUCTION_PLAN_REPORT_READ,
);

export default function ProductionPlanReportRoute() {
  const { user } = useAuth();

  if (user?.permissionType !== "INTERNAL") {
    return <Navigate to="/403" replace />;
  }

  return <PermissionGuardedProductionPlanReportPage key={user.id} />;
}

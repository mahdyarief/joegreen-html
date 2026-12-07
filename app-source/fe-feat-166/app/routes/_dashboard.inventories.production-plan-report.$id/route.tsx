import { Alert, App, Button, Input, Modal, Spin, Table, Tooltip, type TableProps } from "antd";
import DisplayItemValue from "~/components/display-item-value";
import { CheckCircleOutlined, ExclamationCircleOutlined } from "@ant-design/icons";
import Tag from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { reportHints } from "~/lib/production-plan-report-hints";
import { isAxiosError } from "axios";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useBlocker, useLocation, useParams } from "react-router";
import { useProductionPlanReport } from "~/hooks/use-planning-inventory-queries";
import { InventoryWriteOutcomeUnknownError, useValidateProductionPlanReportLane } from "~/hooks/use-planning-inventory-mutations";
import dayjs from "~/lib/dayjs";
import { usePermission } from "~/lib/permission";
import type { ProductionPlanReportLane, ProductionPlanReportSource } from "~/sdk";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { Permission, withPermission } from "~/lib/permission";
import { useAuth } from "~/providers/auth-provider";
import { formatPlanningCount } from "~/lib/production-planning-format";
import { ReportDebugControls, useReportDebug } from "../_dashboard.inventories.production-plan-report._index/debug/report-debug";
import { isDebugReportId } from "../_dashboard.inventories.production-plan-report._index/debug/report-fixtures";
import ReportOverview from "./report-overview";

const labels: Record<string, string> = { ON_CHECKING: "On Checking", FULL_STOCK_IN: "Full Stock-In", PARTIAL_STOCK_IN: "Partial Stock-In", COMPLETED: "Completed", NOT_COMPLETED: "Not Completed" };
const label = (value: string) => labels[value] ?? value;
const tableClass = "[&_thead_th]:align-middle [&_tbody_.joe-green-table-cell]:[overflow-wrap:anywhere]";
const quantity = (bundles: number, pcs: number) => <div className="flex flex-col gap-0.5"><div className="whitespace-nowrap">{formatPlanningCount(bundles)} bundles</div><div className="whitespace-nowrap text-body-2 text-neutral-50">{formatPlanningCount(pcs)} PCS</div></div>;
const leftEdge = () => ({ style: { paddingLeft: 16 } });
const rightEdge = () => ({ style: { paddingRight: 16 } });
const returned = (value: number | null) => value === null ? "—" : `${formatPlanningCount(value)} PCS`;
function errorText(error: unknown) { return isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? error.message : error instanceof Error ? error.message : "Unable to load report."; }

function ReportDetail() {
  const { id = "" } = useParams();
  const location = useLocation();
  const listSearch = typeof location.state?.reportListSearch === "string" && location.state.reportListSearch.startsWith("?") ? location.state.reportListSearch : "";
  const { has } = usePermission();
  const { notification } = App.useApp();
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const debug = useReportDebug(location.state?.reportDebugScenario, { id,
    dueDate: typeof location.state?.reportDebugDate === "string" ? location.state.reportDebugDate : dayjs().format("YYYY-MM-DD"),
    ready: validId, canValidate: has(Permission.INVENTORY_PRODUCTION_PLAN_REPORT_VALIDATE) });
  const previewExpired = isDebugReportId(id) && !debug.active;
  const liveReport = useProductionPlanReport(id, validId && !debug.active && !previewExpired);
  const liveValidate = useValidateProductionPlanReportLane();
  const report = debug.active ? debug.detail : liveReport;
  const validate = debug.active ? debug.validate : liveValidate;
  const [selected, setSelected] = useState<ProductionPlanReportLane>();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [lockReason, setLockReason] = useState<"conflict" | "uncertain">();
  const locked = lockReason !== undefined;
  const [refreshError, setRefreshError] = useState("");
  const [reportRefreshed, setReportRefreshed] = useState(false);
  const [lanePage, setLanePage] = useState(1);
  const [lanePageSize, setLanePageSize] = useState(10);
  const [expandedLanes, setExpandedLanes] = useState<readonly string[]>([]);
  useEffect(() => { setLanePage(1); setExpandedLanes([]); }, [id, debug.key]);
  const posting = useRef(false);
  useEffect(() => { setSelected(undefined); setNote(""); setError(""); setLockReason(undefined); setRefreshError(""); setReportRefreshed(false); }, [id, debug.key]);
  const blocker = useBlocker(() => posting.current);
  useEffect(() => { if (blocker.state === "blocked") blocker.reset(); }, [blocker]);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => { if (posting.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", guard); return () => window.removeEventListener("beforeunload", guard);
  }, []);
  const canValidate = has(Permission.INVENTORY_PRODUCTION_PLAN_REPORT_VALIDATE);
  const sources: TableProps<ProductionPlanReportSource>["columns"] = [
    { title: "SOURCE", width: 150, onCell: leftEdge, onHeaderCell: leftEdge, render: (_, row) => row.sourceType === "SO"
      ? row.orderCode ?? "—"
      : <Tag color={row.sourceType === "EXTRA" ? "orange" : "purple"} className="max-w-full whitespace-normal text-body-1 [overflow-wrap:anywhere]">{row.sourceType === "EXTRA" ? "Extra" : "Without SO"}</Tag> },
    { title: "PRODUCT / ITEM", width: 260, render: (_, row) => <div className="min-w-0"><strong>{row.productName}</strong><div className="text-body-2 text-neutral-50">{row.itemCode}</div></div> },
    { title: "LENGTH", width: 110, align: "right", render: (_, row) => `${formatPlanningCount(row.lengthMm)} mm` },
    { title: <HeaderHint label="PLANNED" hint={reportHints.planned} />, width: 120, align: "right", render: (_, row) => quantity(row.plannedBundles, row.plannedPcs) },
    { title: <HeaderHint label="STOCK-IN" hint={reportHints.stockIn} />, width: 120, align: "right", render: (_, row) => quantity(row.stockInBundles, row.stockInPcs) },
    { title: <HeaderHint label="GAP" hint={reportHints.gap} />, width: 120, align: "right", render: (_, row) => quantity(row.gapBundles, row.gapPcs) },
    { title: <HeaderHint label={<span className="whitespace-nowrap">RETURNED TO SO<br />(PCS)</span>} hint={reportHints.returned} />, width: 180, align: "right", onCell: rightEdge, onHeaderCell: rightEdge, render: (_, row) => returned(row.returnedPcs) },
  ];
  const columns: TableProps<ProductionPlanReportLane>["columns"] = [
    { title: "LANE", dataIndex: "laneCode", width: 160 },
    { title: <HeaderHint label="PLANNED" hint={reportHints.planned} />, width: 120, align: "right", render: (_, row) => quantity(row.plannedBundles, row.plannedPcs) },
    { title: <HeaderHint label="STOCK-IN" hint={reportHints.stockIn} />, width: 120, align: "right", render: (_, row) => quantity(row.stockInBundles, row.stockInPcs) },
    { title: <HeaderHint label="GAP" hint={reportHints.gap} />, width: 120, align: "right", render: (_, row) => quantity(row.gapBundles, row.gapPcs) },
    { title: <HeaderHint label="STATUS" hint={reportHints.laneStatus} />, width: 176,
      onCell: () => ({ style: { paddingLeft: 24 } }), onHeaderCell: () => ({ style: { paddingLeft: 24 } }),
      render: (_, row) => <Tag color={row.reportStatus === "COMPLETED" ? "green" : row.reportStatus === "NOT_COMPLETED" ? "blue" : "orange"} className="whitespace-nowrap text-body-1">{label(row.reportStatus)}</Tag> },
    ...(canValidate ? [{ title: "ACTION", width: 80, align: "center" as const, render: (_: unknown, row: ProductionPlanReportLane) => row.reportStatus === "ON_CHECKING"
      ? <Tooltip trigger={["hover", "focus"]} title={row.stockInBundles === 0 ? reportHints.noStockIn : `Validate Lane. ${reportHints.validate}`}><span><Button size="small" color="primary" variant="outlined" icon={<CheckCircleOutlined aria-hidden="true" />} aria-label={`Validate Lane ${row.laneCode}`} disabled={!row.canValidate || validate.isPending || report.isFetching} onClick={() => { setSelected(row); setNote(""); setError(""); setLockReason(undefined); setRefreshError(""); setReportRefreshed(false); }} /></span></Tooltip> : null }] : []),
  ];
  const confirm = async () => {
    if (!selected || locked || posting.current || report.isFetching || report.isError || !canValidate || !selected.canValidate || !note.trim() || note.trim().length > 1000) return;
    posting.current = true;
    try {
      const response = await validate.mutateAsync({ id, laneId: selected.id, productionPlanReportValidateBody: { note: note.trim(), expectedStockInBundles: selected.stockInBundles } });
      setSelected(undefined);
      notification.success({ message: "Lane validated", description: response.message });
    } catch (failure) {
      setError(errorText(failure));
      if (failure instanceof InventoryWriteOutcomeUnknownError) setLockReason("uncertain");
      else if (isAxiosError(failure) && failure.response?.status === 409) setLockReason("conflict");
    } finally { posting.current = false; }
  };
  const refreshReport = async () => {
    if (report.isFetching) return;
    setReportRefreshed(false);
    const result = await report.refetch();
    setRefreshError(result.isError ? "Unable to refresh the report. Please try again." : "");
    setReportRefreshed(!result.isError);
  };
  const data = report.data;
  const lanes = [...(data?.lanes ?? [])].sort((a, b) => a.laneCode.localeCompare(b.laneCode));
  const visibleLaneIds = lanes.slice((lanePage - 1) * lanePageSize, lanePage * lanePageSize).map((lane) => lane.id);
  const allExpanded = visibleLaneIds.length > 0 && visibleLaneIds.every((laneId) => expandedLanes.includes(laneId));
  const soGap = selected?.sources.filter((source) => source.sourceType === "SO").reduce((total, source) => total + source.gapPcs, 0) ?? 0;
  const soReturns = selected?.sources.filter((source) => source.sourceType === "SO" && source.gapPcs > 0) ?? [];
  return <>
    <Meta title="Production Plan Report Detail" />
    <PageTitle title={data?.code ?? "Production Plan Report Detail"} backUrl={{ pathname: "/inventories/production-plan-report", search: listSearch }} backLabel="Back to Production Plan Report"
      action={!debug.active && has(Permission.INVENTORY_PRODUCTION_PLANNING_READ) && data ? <Link to={`/inventories/production-planning/${id}`}><Button color="primary" variant="outlined" className="rounded-full! bg-white! font-semibold">Open Production Planning</Button></Link> : undefined} />
    <ReportDebugControls debug={debug} disabled={Boolean(selected) || validate.isPending} />
    <div className="section py-6">
      {!validId && <div role="status" className="text-body-1 text-red-600">Invalid Planning ID.</div>}
      {previewExpired && <div role="status" className="text-body-1">Debug preview is inactive. Enable Debug or return to the Report List.</div>}
      {report.isError && <div className="flex min-w-0 items-start gap-2 text-body-1" role="status">
        <ExclamationCircleOutlined aria-hidden="true" className="mt-0.5 shrink-0 text-red-600" />
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="font-semibold text-red-600">Unable to load Production Plan Report.</p>
          <p className="mt-1 text-neutral-60">{errorText(report.error)}</p>
          <p className="mt-2 text-neutral-60">Refresh this page, or return to the report list and open the report again. If the problem continues, contact an administrator.</p>
        </div>
      </div>}
      {report.isPending && validId && !previewExpired && <Spin />}
      {data && !report.isError && <>
        <div className="mb-5"><ReportOverview record={data} /></div>
        <div className="mb-3 flex justify-end"><Button size="small" variant="outlined" color="primary" disabled={report.isFetching || !visibleLaneIds.length}
          onClick={() => setExpandedLanes(allExpanded ? [] : visibleLaneIds)}>{allExpanded ? "Collapse All" : "Expand All"}</Button></div>
        <Table<ProductionPlanReportLane> size="small" tableLayout="fixed" className={`${tableClass} [&_.joe-green-pagination-options]:inline-flex! [&_.joe-green-pagination-options]:items-center! [&_.joe-green-pagination-options]:gap-2 [&_.joe-green-pagination-options-quick-jumper]:inline-flex [&_.joe-green-pagination-options-quick-jumper]:items-center [&_.joe-green-pagination-options-quick-jumper]:gap-2 [&_.joe-green-pagination-options-size-changer]:align-middle`} rowKey="id" columns={columns} dataSource={lanes} pagination={{ current: lanePage, pageSize: lanePageSize, pageSizeOptions: [10, 20], showSizeChanger: true, simple: true, showQuickJumper: true,
          onChange: (page, size) => { setLanePage(size === lanePageSize ? page : 1); setLanePageSize(size); setExpandedLanes([]); },
          showTotal: (total, range) => `${formatPlanningCount(range[0])}-${formatPlanningCount(range[1])} of ${formatPlanningCount(total)}` }} scroll={{ x: canValidate ? 820 : 740 }}
          expandable={{ columnWidth: 44, expandedRowKeys: expandedLanes, onExpandedRowsChange: (keys) => setExpandedLanes(keys.map(String)), expandedRowRender: (lane) => <div className="min-w-0 py-3">
            {lane.reportStatus === "NOT_COMPLETED" && lane.validation && <section className="mb-4 min-w-0 rounded-xl border border-neutral-30 bg-white p-4" aria-label={`Validation for Lane ${lane.laneCode}`}>
              <h3 className="mb-3 text-subtitle-2 font-bold">Lane Validation</h3>
              <dl className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 text-body-1 sm:grid-cols-[180px_minmax(0,1fr)]">
                <dt className="text-neutral-50">Note</dt><dd className="m-0 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{lane.validation.note}</dd>
                <dt className="text-neutral-50">Validated by</dt><dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{lane.validation.validatedBy?.fullName ?? "—"}</dd>
                <dt className="text-neutral-50">Validated at</dt><dd className="m-0 inline-flex flex-wrap gap-x-1"><span className="whitespace-nowrap">{dayjs(lane.validation.validatedAt).format("DD/MM/YYYY")}</span><span className="whitespace-nowrap">{dayjs(lane.validation.validatedAt).format("hh:mm:ss A")}</span></dd>
                <dt className="text-neutral-50">Gap</dt><dd className="m-0">{quantity(lane.gapBundles, lane.gapPcs)}</dd>
                <dt className="text-neutral-50">Returned to Sales Order</dt><dd className="m-0">{returned(lane.returnedPcs)}</dd>
              </dl>
            </section>}
            <Table<ProductionPlanReportSource> tableLayout="fixed" className={`${tableClass} [&_.joe-green-table]:m-0!`} rowKey="id" size="small" columns={sources} dataSource={lane.sources} pagination={false} scroll={{ x: 1060 }} />
          </div> }} />
      </>}
    </div>
    <Modal open={Boolean(selected)} width={900} title={<span className="block pr-6 [overflow-wrap:anywhere]">Validate Lane {selected?.laneCode ?? ""}</span>} confirmLoading={validate.isPending} closable={!validate.isPending} maskClosable={!validate.isPending} keyboard={!validate.isPending}
      styles={{ content: { display: "flex", flexDirection: "column", maxHeight: "calc(100dvh - 48px)" }, body: { minHeight: 0, maxHeight: "calc(100dvh - 240px)", overflowY: "auto", flex: "1 1 auto" }, header: { flexShrink: 0 }, footer: { flexShrink: 0 } }}
      cancelButtonProps={{ disabled: validate.isPending }}
      footer={(_, { OkBtn, CancelBtn }) => <div className="space-y-3 text-left">
        {error && !locked && <div role="alert" className="flex items-start gap-2 text-body-1 text-red-600">
          <ExclamationCircleOutlined aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="min-w-0"><p className="font-semibold">Validation was not completed.</p><p className="max-h-20 overflow-y-auto [overflow-wrap:anywhere]">{error}</p></div>
        </div>}
        {locked && <Alert style={{ padding: "12px 14px" }} type="warning" showIcon
          icon={<ExclamationCircleOutlined style={{ fontSize: 16, marginTop: 2 }} />}
          message={<div className="min-w-0 space-y-2 text-left text-body-1 leading-5">
            <p className="m-0 font-semibold">{lockReason === "conflict" ? "Lane data has changed" : "Validation result is unconfirmed"}</p>
            <p className="m-0 max-h-16 overflow-y-auto [overflow-wrap:anywhere]">{error}</p>
            <p className="m-0">{lockReason === "conflict" ? "Refresh, then close this dialog to review the latest Lane status." : "The request may have been saved. Refresh and review the report before another action; the latest data alone cannot confirm this request's result."}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button size="small" loading={report.isFetching} onClick={() => void refreshReport()}>Refresh Report</Button>
              {reportRefreshed && <span role="status">Report refreshed. Close this dialog to review the Lane.</span>}
            </div>
            {refreshError && <p role="alert" className="m-0 text-red-600">{refreshError}</p>}
          </div>} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-body-1 text-neutral-60">{locked ? "Preview return quantity:" : "To Return to SO:"} <strong className="text-subtitle-2 text-neutral-90">{returned(soGap)}</strong></div>
          <div className="ml-auto flex flex-wrap justify-end gap-2.5"><CancelBtn />{!locked && <OkBtn />}</div>
        </div>
      </div>}
      onCancel={() => { if (!posting.current) setSelected(undefined); }} onOk={() => void confirm()} cancelText={locked ? "Close" : "Cancel"} okText="Confirm Validate" okButtonProps={{ color: "default", variant: "solid", disabled: locked || report.isFetching || report.isError || !canValidate || !selected?.canValidate || !note.trim() || note.trim().length > 1000 }}>
      <div className="mb-4">
        <Alert style={{ padding: "12px 14px" }} type="warning" showIcon
          icon={<ExclamationCircleOutlined style={{ fontSize: 16, marginTop: 2 }} />}
          message={<span className="text-body-1 font-semibold leading-5">This validation is permanent</span>}
          description={<ul className="m-0 list-disc space-y-1 pl-4 text-body-1 leading-5">
            <li>{soGap > 0 ? "Gap bundles become invalid. SO gap quantities can be planned again." : "Gap bundles become invalid. No quantity will be returned to Sales Orders."}</li>
            <li>Further Stock In and re-IN are blocked. Eligible Stock Out remains allowed.</li>
          </ul>} />
      </div>
      {selected && <div className="mb-4 space-y-3 [&_.text-subtitle-2]:text-body-1 [&_.text-neutral-50]:text-body-2">
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 [&>div]:min-w-0 [&>div]:pb-0 [&>div]:[overflow-wrap:anywhere]">
          <DisplayItemValue label="PLANNING CODE" value={data?.code ?? "—"} />
          <DisplayItemValue label="PRODUCTION DUE DATE" value={data ? dayjs(data.productionDueDate).format("YYYY-MM-DD") : "—"} />
          <DisplayItemValue label="YARD" value={data?.yardCode ?? "—"} />
          <DisplayItemValue label="LANE" value={selected.laneCode} />
        </div>
        <div className="grid gap-x-4 gap-y-3 rounded-xl bg-neutral-10 p-3 sm:grid-cols-2 lg:grid-cols-4 [&>div]:min-w-0 [&>div]:pb-0">
          <DisplayItemValue label="PLANNED" value={quantity(selected.plannedBundles, selected.plannedPcs)} />
          <DisplayItemValue label="STOCK-IN" value={quantity(selected.stockInBundles, selected.stockInPcs)} />
          <DisplayItemValue label="GAP" value={quantity(selected.gapBundles, selected.gapPcs)} />
          <DisplayItemValue label={<HeaderHint label="TO RETURN TO SO" hint="Only the gap assigned to Sales Orders will be released. Gaps from Without SO and Extra are excluded." />} value={returned(soGap)} />
        </div>
      </div>}
      <div className="mb-5">
      <label htmlFor="lane-validation-note" className="mb-2 block text-body-1 font-medium">Reason for validation <span className="text-red-600">*</span></label>
      <Input.TextArea id="lane-validation-note" aria-required="true" aria-describedby="lane-validation-note-help" value={note} maxLength={1000} showCount autoSize={{ minRows: 2, maxRows: 4 }} disabled={validate.isPending || locked} onChange={(event) => setNote(event.target.value)} placeholder="Why will the remaining bundles not be stocked in?" />
      <p id="lane-validation-note-help" className="mt-2 text-body-2 text-neutral-50">Required, up to 1,000 characters. Saved with your name and validation time.</p>
      </div>
      {soReturns.length > 0 && <h3 className="mb-2 text-body-1 font-bold">Sales Order quantities to return</h3>}
      {soReturns.length > 0 ? <Table<ProductionPlanReportSource> tableLayout="fixed" className={`mb-4 ${tableClass}`} rowKey="id" size="small" pagination={false} scroll={{ x: 700 }} dataSource={soReturns} columns={[
        { title: "SO CODE", dataIndex: "orderCode", width: 150, onCell: leftEdge, onHeaderCell: leftEdge },
        { title: "PRODUCT / ITEM", width: 260, render: (_, row) => <div className="min-w-0"><strong>{row.productName}</strong><div className="text-body-2 text-neutral-50">{row.itemCode}</div></div> },
        { title: "LENGTH", width: 110, align: "right", render: (_, row) => `${formatPlanningCount(row.lengthMm)} mm` },
        { title: <span className="whitespace-nowrap">RETURNED TO SO<br />(PCS)</span>, dataIndex: "gapPcs", width: 180, align: "right", onCell: rightEdge, onHeaderCell: rightEdge, render: formatPlanningCount },
      ]} /> : <p className="mb-4 text-body-1 text-neutral-60">No SO quantity to return. This gap belongs to Without SO or Extra.</p>}
    </Modal>
  </>;
}

function ProductionPlanReportDetailPage() {
  return <ReportDetail />;
}

const PermissionGuardedProductionPlanReportDetailPage = withPermission(
  ProductionPlanReportDetailPage,
  Permission.INVENTORY_PRODUCTION_PLAN_REPORT_READ,
);

export default function ProductionPlanReportDetailRoute() {
  const { user } = useAuth();

  if (user?.permissionType !== "INTERNAL") {
    return <Navigate to="/403" replace />;
  }

  return <PermissionGuardedProductionPlanReportDetailPage />;
}

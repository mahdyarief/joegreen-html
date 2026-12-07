import PlanningVolumeValue from "~/components/planning-volume-value";
import PlanningQrStatus from "~/components/planning-qr-status";
import { useMemo } from "react";
import { Alert, Button, Table, Tooltip, type TableProps } from "antd";
import Tag from "~/components/tag";
import BundleMilestone from "~/components/bundle-milestone";
import { planningOperationalProgress } from "~/lib/production-planning-progress";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import DeleteIcon from "~/assets/delete-icon";
import { Can } from "~/components/can";
import ConfirmAction from "~/components/confirm-action";
import { HeaderHint, PlanningStatusTag, SourceCategoryTag } from "~/components/production-planning-preview";
import { queries } from "~/queries";
import { useDeleteProductionPlanning } from "~/hooks/use-production-planning-mutations";
import { planningApiError } from "~/lib/production-planning-api";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import { reportHints } from "~/lib/production-plan-report-hints";
import dayjs from "~/lib/dayjs";
import type usePlanningListSearchParams from "./hooks/usePlanningListSearchParams";
import type { RealPlanningListRecord } from "~/sdk";

function ColumnTitle({ first, second }: { first: string; second?: string }) {
  return <span className="inline-block whitespace-nowrap">{first}{second && <><br />{second}</>}</span>;
}

export default function PlanningList({ params, validationError, updatePaginationParams, resetFilters }: ReturnType<typeof usePlanningListSearchParams>) {
  const navigate = useNavigate(), location = useLocation();
  const filters = { page: params.page, pageSize: params.pageSize, search: params.search || undefined, itemCode: params.itemCode || undefined, yardConfigurationId: params.yard || undefined, sourceCategory: params.sources || undefined, status: params.status || undefined } as const;
  const query = useQuery({ ...queries.productionPlannings.list(filters), enabled: !validationError, refetchOnWindowFocus: false });
  const remove = useDeleteProductionPlanning();
  const records = query.data?.records ?? [];
  const columns: TableProps<RealPlanningListRecord>["columns"] = useMemo(() => [
    { title: <ColumnTitle first="PLANNING" second="CODE" />, width: 155, render: (_: unknown, record: RealPlanningListRecord) => <Tooltip title={record.code}><span tabIndex={0} className="block truncate">{record.code}</span></Tooltip> },
    { title: <HeaderHint label={<ColumnTitle first="PLANNING" second="STATUS" />} hint="Draft can be edited or deleted and does not reserve Sales Order quantities. Processed planning cannot be edited or deleted." />, width: 140, render: (_: unknown, record: RealPlanningListRecord) => <PlanningStatusTag status={record.status} /> },
    { title: <ColumnTitle first="PRODUCTION" second="DUE DATE" />, width: 115, render: (_: unknown, record: RealPlanningListRecord) => dayjs(record.productionDueDate).format("YYYY-MM-DD") },
    { title: <HeaderHint label="SOURCES" hint={<div className="space-y-1"><div><strong>Sales Order Only:</strong> All quantities are linked to Sales Orders.</div><div><strong>Sales Order + Custom:</strong> Combines Sales Order quantities with quantities without a Sales Order, including Extra.</div><div><strong>Without Sales Order:</strong> No quantities are linked to a Sales Order.</div></div>} />, width: 195, render: (_: unknown, record: RealPlanningListRecord) => <div className="[&_span]:max-w-full [&_span]:whitespace-normal [&_span]:[overflow-wrap:anywhere]"><SourceCategoryTag category={record.sourceCategory} /></div> },
    { title: <HeaderHint label={<ColumnTitle first="SALES ORDER" second="COUNT" />} hint="Number of distinct Sales Orders, not the number of Sales Order lines or PCS." />, width: 180, align: "right", render: (_: unknown, record: RealPlanningListRecord) => formatNumber(record.salesOrderCount) },
    { title: "YARD", width: 80, className: "break-all", render: (_: unknown, record: RealPlanningListRecord) => record.yardCode },
    { title: "LANES", width: 70, align: "right", render: (_: unknown, record: RealPlanningListRecord) => formatNumber(record.laneCount) },
    { title: <ColumnTitle first="TOTAL PCS" />, width: 105, align: "right", render: (_: unknown, record: RealPlanningListRecord) => formatNumber(record.totalPcs) },
    { title: <HeaderHint label={<ColumnTitle first="TOTAL" second="BUNDLES" />} hint="Number of planned bundles, including Extra." />, width: 125, align: "right", render: (_: unknown, record: RealPlanningListRecord) => formatNumber(record.totalBundles) },
    { title: <HeaderHint label={<ColumnTitle first="CONCRETE" second="VOLUME" />} hint="Sum of available source volumes in m³. Partial means some volumes are estimated or cannot yet be calculated." />, width: 140, render: (_: unknown, record: RealPlanningListRecord) => <div>{record.concreteVolumeM3 == null ? "Not calculated" : <><PlanningVolumeValue value={record.concreteVolumeM3} /> m³</>}{record.volumeState === "PARTIAL" && <div><Tag color="orange">Partial</Tag></div>}</div> },
    {
      title: <ColumnTitle first="QR STATUS" />, width: 150, render: (_: unknown, record: RealPlanningListRecord) => {
        return <PlanningQrStatus status={record.status === "DRAFT" ? null : record.qrStatus} />;
      }
    },
    {
      title: <HeaderHint label={<ColumnTitle first="STOCK IN" />} hint={reportHints.stockIn} />, width: 160, render: (_: unknown, record: RealPlanningListRecord) => {
        const progress = planningOperationalProgress(record);
        return progress ? <div className="[&>div]:flex-col-reverse [&>div]:items-start [&>div]:gap-1 [&_span]:max-w-full [&_span]:whitespace-normal [&_span]:[overflow-wrap:anywhere]"><BundleMilestone progress={progress.stockIn} validBundles={progress.totalBundles} /></div> : "-";
      }
    },
    { title: <ColumnTitle first="CREATED BY" />, width: 140, render: (_: unknown, record: RealPlanningListRecord) => <Tooltip title={record.CreatedByAccount?.fullName ?? "-"}><span tabIndex={0} className="block truncate">{record.CreatedByAccount?.fullName ?? "-"}</span></Tooltip> },
    {
      title: "ACTION", width: 140, fixed: "right", align: "center", onCell: (_, index) => ({ style: { backgroundColor: (index ?? 0) % 2 === 0 ? "var(--color-neutral-10, #fafafa)" : "#fff" } }), render: (_: unknown, record: RealPlanningListRecord) => <div className="flex justify-center gap-2">
        {record.status === "DRAFT" && record.permissions.canEdit && <Can permission="inventory.production_planning.update"><Tooltip title="Edit draft"><Button size="small" color="primary" variant="outlined" icon={<Edit2Icon className="size-4" />} aria-label={`Edit ${record.code}`} onClick={() => navigate(`/inventories/production-planning/${record.id}/edit`, { state: { planningListSearch: location.search } })} /></Tooltip></Can>}
        {record.status === "DRAFT" && record.permissions.canDelete && <Can permission="inventory.production_planning.delete"><ConfirmAction action="delete" description="Delete this Draft production planning?" disabled={remove.isPending} onConfirm={() => { if (!remove.isPending) remove.mutate({ id: record.id, version: record.version }); }}><Tooltip title="Delete draft"><Button color="danger" variant="outlined" size="small" icon={<DeleteIcon className="size-4" />} aria-label={`Delete ${record.code}`} disabled={remove.isPending} loading={remove.isPending && remove.variables?.id === record.id} /></Tooltip></ConfirmAction></Can>}
        <Tooltip title="View detail"><Button size="small" color="primary" variant="outlined" icon={<EyeOutlineIcon className="size-4" />} aria-label={`View ${record.code}`} onClick={() => navigate(`/inventories/production-planning/${record.id}`, { state: { planningListSearch: location.search } })} /></Tooltip>
      </div>
    },
  ], [location.search, navigate, remove]);
  if (validationError) return <div className="section py-6"><Alert type="error" showIcon message={validationError} action={<Button onClick={resetFilters}>Reset filters</Button>} /></div>;
  if (query.isError) return <div className="section py-6"><Alert type="error" showIcon message={planningApiError(query.error).message} action={<Button onClick={() => void query.refetch()}>Retry</Button>} /></div>;
  return <div className="section py-6">{remove.isError && <Alert className="mb-4" type="error" showIcon message={planningApiError(remove.error).message} description="Deletion could not be confirmed. Refresh the list before trying again." action={<Button onClick={() => { remove.reset(); void query.refetch(); }}>Refresh list</Button>} />}{!query.isFetching && params.page > 1 && records.length === 0 && (query.data?.count ?? 0) > 0 && <Alert className="mb-4" type="info" message="No production plans on this page." action={<Button size="small" onClick={() => updatePaginationParams({ page: 1, pageSize: params.pageSize })}>Go to first page</Button>} />}<Table tableLayout="fixed" className="[&_thead_th]:align-middle [&_thead_th]:whitespace-nowrap [&_tbody_.joe-green-table-cell]:[overflow-wrap:anywhere]" rowKey="id" loading={query.isFetching} dataSource={records} columns={columns} scroll={{ x: 1895 }} locale={{ emptyText: "No production plans found." }} pagination={{ current: params.page, pageSize: params.pageSize, total: query.data?.count ?? 0, simple: true, showQuickJumper: true, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`, onChange: (page, pageSize) => updatePaginationParams({ page, pageSize }) }} /></div>;
}

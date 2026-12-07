import PlanningBundleStatus from "~/components/planning-bundle-status";
import SearchIcon from "~/assets/search-icon";
import { InfoCircleOutlined } from "@ant-design/icons";
import Tag from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { productionPlanningSourceTypeLabels } from "~/lib/production-planning-prototype";
import styles from "./planning-sources.module.css";
import ZoomImage from "~/components/zoom-image";
import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Select, Table, Tooltip } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedCallback } from "use-debounce";
import { queries } from "~/queries";
import { planningApiError } from "~/lib/production-planning-api";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import type { ProductionPlanningApiListProductionPlanningBundlesRequest, RealPlanningBundle, RealPlanningDetail } from "~/sdk";

type SourceType = ProductionPlanningApiListProductionPlanningBundlesRequest["sourceType"];
type BundleStatus = ProductionPlanningApiListProductionPlanningBundlesRequest["status"];
type Props = {
  detail: RealPlanningDetail;
  onReload: () => void;
};

function BundleImage({ url, code }: { url: string; code: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="text-xs text-neutral-50">QR image unavailable</span> : <ZoomImage src={url} alt={`QR for ${code}`} className="size-16 object-contain" onError={() => setFailed(true)} />;
}

export default function PlanningBundles({ detail, onReload }: Props) {
  const [page, setPage] = useState(1), [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState(""), [term, setTerm] = useState("");
  const [status, setStatus] = useState<BundleStatus>();
  const [sourceType, setSourceType] = useState<SourceType>();
  const commitSearch = useDebouncedCallback((value: string) => { setTerm(value); setPage(1); }, 500);
  useEffect(() => () => commitSearch.cancel(), [commitSearch]);
  const query = useQuery({ ...queries.productionPlannings.bundles({ id: detail.id, version: detail.version, page, pageSize, search: term || undefined, sourceType, status }), refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false });
  const maps = useMemo(() => ({
    lines: new Map(detail.poLines.map(line => [line.id, line])),
    sources: new Map(detail.sources.map(source => [source.id, source])),
    lanes: new Map(detail.lanes.map(lane => [lane.id, lane])),
    pos: new Map(detail.pos.map(po => [po.id, po])),
  }), [detail]);
  const error = query.isError ? planningApiError(query.error) : null;
  const qrValue = (bundle: RealPlanningBundle) => {
    if (detail.status !== "PROCESSED") return undefined;
    const value = bundle.File?.url;
    return value?.trim() ? value : undefined;
  };
  const context = (bundle: RealPlanningBundle) => {
    const line = maps.lines.get(bundle.ProductionPlanningPoLineId);
    return { source: line && maps.sources.get(line.ProductionPlanningSourceId), lane: line && maps.lanes.get(line.ProductionPlanningLaneId), po: line && maps.pos.get(line.ProductionPlanningPoId) };
  };
  return <>
    <div className="mb-4 flex flex-wrap gap-4">
      <Input variant="filled" prefix={<SearchIcon className="size-6" />} suffix={<Tooltip title="Search by Bundle Code, Item Code, Order ID or PO Number (BC)." trigger={["hover", "focus"]}><InfoCircleOutlined tabIndex={0} aria-label="Search fields" /></Tooltip>} className="w-full sm:min-w-64 sm:flex-1" aria-label="Search Bundle Code, Item Code, Order ID or PO Number (BC)" placeholder="Search Bundle, Item, Order ID or PO" allowClear value={search} onChange={event => { setSearch(event.target.value); commitSearch(event.target.value); }} />
      <Select<SourceType> variant="filled" className="w-full sm:w-52" aria-label="Filter bundle source type" placeholder="All Types" allowClear value={sourceType} onChange={value => { setSourceType(value); setPage(1); }} options={[{ value: "SO", label: "Sales Order" }, { value: "WITHOUT_SO", label: "Without Sales Order" }, { value: "EXTRA", label: "Extra" }]} />
      <Select<BundleStatus> variant="filled" className="w-full sm:w-52" aria-label="Filter bundle status" placeholder="All Bundle Statuses" allowClear value={status} onChange={value => { setStatus(value); setPage(1); }} options={[{ value: "QR_GENERATED", label: "QR Generated" }, { value: "IN_STOCK", label: "In Stock" }, { value: "STOCK_OUT", label: "Stock Out" }, { value: "INVALID", label: "Invalid" }]} />
    </div>
    {error ? <Alert type="error" showIcon message={error.message} description={error.status === 409 ? "This planning has changed. Reload the detail to view its current bundles." : "Bundles could not be loaded. Your filters are retained."} action={<Button onClick={error.status === 409 ? onReload : () => void query.refetch()}>{error.status === 409 ? "Reload detail" : "Retry Bundles"}</Button>} />
      : <Table<RealPlanningBundle> rowKey="id" tableLayout="fixed" className={styles.sourceTable} loading={query.isFetching} dataSource={query.data?.records ?? []} locale={{ emptyText: term.trim() || sourceType || status ? "No bundles match the selected filters." : "No planning bundles." }} scroll={{ x: 1365 }} columns={[
        { title: "TYPE", width: 195, render: (_, row) => { const type = context(row).source?.sourceType; return type ? <Tag color={type === "SO" ? "blue" : type === "EXTRA" ? "orange" : "purple"}>{productionPlanningSourceTypeLabels[type]}</Tag> : "-"; } },
        { title: "ORDER ID", width: 180, render: (_, row) => context(row).source?.orderCode ?? "-" },
        { title: <HeaderHint label="PO NUMBER (BC)" hint="Production Order number assigned by Business Central, as shown in PO & Lanes." />, width: 165, render: (_, row) => context(row).po?.bcProdOrderNo ?? "-" },
        { title: "BUNDLE CODE", width: 240, render: (_, row) => row.bundleCode ?? <div className="min-w-0 space-y-0.5"><div>-</div><div className="break-all text-xs text-neutral-50">Item Code: {context(row).source?.itemCodeSnapshot ?? "-"}</div></div> },
        { title: "PCS", width: 64, align: "right", render: (_, row) => formatNumber(row.piecesCount) },
        { title: "YARD / LANE", width: 125, render: (_, row) => `${detail.yardCode} / ${context(row).lane?.laneCode ?? "-"}` },
        { title: <HeaderHint label="QR STATUS" hint="Generated means a QR image is available for this bundle. The lane PDF may not be ready yet. Draft planning shows a dash." />, width: 150, render: (_, row) => detail.status === "PROCESSED" ? <Tag color={qrValue(row) ? "green" : "default"} className="whitespace-nowrap text-body-1">{qrValue(row) ? "Generated" : "Not Generated"}</Tag> : "-" },
        { title: "BUNDLE STATUS", width: 150, render: (_, row) => <PlanningBundleStatus status={row.status} /> },
        { title: "QR CODE", width: 96, align: "center", render: (_, row) => {
          const value = qrValue(row);
          return value ? <div className="flex justify-center"><BundleImage key={row.id + value} url={value} code={row.bundleCode ?? row.id} /></div> : "-";
        } },
      ]} pagination={{ current: page, pageSize, total: query.data?.count ?? 0, simple: true, showQuickJumper: true, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`, onChange: (next, size) => { setPage(size === pageSize ? next : 1); setPageSize(size); } }} />}
  </>;
}

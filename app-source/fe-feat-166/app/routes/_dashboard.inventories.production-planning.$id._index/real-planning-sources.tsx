import type { RealPlanningDetail } from "~/sdk";
import PlanningVolumeValue from "~/components/planning-volume-value";
import { useMemo, useState, type Key } from "react";
import { Button, Table, Tooltip, type TableProps } from "antd";
import Tag from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { productionPlanningSourceTypeLabels, type ProductionPlanningSource, type ProductionPlanningBundle } from "~/lib/production-planning-prototype";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import ConcreteVolumeCell from "../_dashboard.inventories.production-plan-demo/concrete-volume-cell";
import styles from "./planning-sources.module.css";

type SourceLine = RealSource & { laneCodes: string[] };
type RealSource = ProductionPlanningSource & { orderId: number | null; estimated: boolean };
type BundleLane = Pick<ProductionPlanningBundle, "sourceId" | "laneCode">;

type SourceGroup = {
  id: string;
  type: ProductionPlanningSource["sourceType"];
  label: string;
  project?: string;
  customer?: string;
  customerPoNumber?: string | null;
  lines: SourceLine[];
  pcs: number;
  bundles: number;
  availableVolumeM3: number | null;
  volumeState: "AVAILABLE" | "INCOMPLETE";
};

function groupSources(sources: RealSource[], bundles: BundleLane[]) {
  const lanesBySource = new Map<string, Set<string>>();
  for (const bundle of bundles) {
    const lanes = lanesBySource.get(bundle.sourceId) ?? new Set<string>();
    lanes.add(bundle.laneCode);
    lanesBySource.set(bundle.sourceId, lanes);
  }
  const groups = new Map<string, SourceGroup>();
  for (const source of sources) {
    // Missing SO identity stays source-scoped rather than merging unrelated lines.
    const id = source.sourceType === "SO" ? `SO:${source.orderId ?? source.id}` : source.sourceType;
    let group = groups.get(id);
    if (!group) {
      group = {
        id, type: source.sourceType,
        label: source.sourceType === "SO" ? source.orderCode ?? "Order ID unavailable"
          : source.sourceType === "WITHOUT_SO" ? "Without Sales Order" : "Extra",
        project: source.sourceType === "SO" ? source.projectName : undefined,
        customer: source.sourceType === "SO" ? source.customerName : undefined,
        customerPoNumber: source.sourceType === "SO" ? source.customerPoNumber : undefined,
        lines: [], pcs: 0, bundles: 0, availableVolumeM3: null, volumeState: "AVAILABLE",
      };
      groups.set(id, group);
    }
    group.lines.push({ ...source, laneCodes: [...(lanesBySource.get(source.id) ?? [])].sort() });
    group.pcs += source.plannedQty;
    group.bundles += source.bundleCount;
    if (source.volumeM3 == null || source.estimated) group.volumeState = "INCOMPLETE";
    if (source.volumeM3 != null) group.availableVolumeM3 = (group.availableVolumeM3 ?? 0) + source.volumeM3;
  }
  const rank = { SO: 0, WITHOUT_SO: 1, EXTRA: 2 };
  return [...groups.values()].sort((a, b) => rank[a.type] - rank[b.type]);
}

function SourceLines({ group }: { group: SourceGroup }) {
  const columns: TableProps<SourceLine>["columns"] = [
    ...(group.type === "SO" ? [{ title: <span>SALES ORDER<br />LINE</span>, width: 130, render: (_: unknown, source: ProductionPlanningSource) => source.displayOrder == null ? "-" : formatNumber(source.displayOrder) }] : []),
    { title: "PRODUCT / ITEM CODE", width: 270, render: (_, source) => <div className="min-w-0 space-y-0.5"><div className="font-medium">{source.productName}</div><div className="text-body-1 text-neutral-50">{source.productCode}</div></div> },
    { title: "LENGTH (mm)", width: 120, align: "right", render: (_, source) => formatNumber(source.lengthMm) },
    { title: <HeaderHint label={<span>PLANNED<br />QTY (PCS)</span>} hint="Quantity included in this planning only. Draft does not reserve remaining Sales Order quantity." />, width: 145, align: "right", render: (_, source) => formatNumber(source.plannedQty) },
    { title: "BUNDLES", width: 95, align: "right", render: (_, source) => formatNumber(source.bundleCount) },
    { title: "LANES", width: 160, render: (_, source) => source.laneCodes.length
      ? <div className="flex flex-wrap gap-1.5">{source.laneCodes.map((code) => <Tag key={code} dot={false} className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{code}</Tag>)}</div>
      : "-" },
    { title: <span>CONCRETE<br />VOLUME (m³)</span>, width: 180, align: "right", render: (_, source) => <ConcreteVolumeCell volumeM3={source.volumeM3} error={source.volumeError ?? null} isDensityEstimated={source.estimated} /> },
  ];
  return <div className="min-w-0 p-2">
    <Table<SourceLine> rowKey="id" tableLayout="fixed" columns={columns} dataSource={group.lines} pagination={false}
      className={styles.lineTable} scroll={{ x: group.type === "SO" ? 1100 : 970 }} />
  </div>;
}

function GroupedSources({ sources, bundles }: { sources: RealSource[]; bundles: BundleLane[] }) {
  const groups = useMemo(() => groupSources(sources, bundles), [sources, bundles]);
  const [expandedKeys, setExpandedKeys] = useState<readonly Key[]>([]);
  const allExpanded = groups.length > 0 && groups.every((group) => expandedKeys.includes(group.id));
  const columns: TableProps<SourceGroup>["columns"] = [
    { title: "TYPE", width: 195, render: (_, group) => <Tag className="whitespace-nowrap text-body-1" color={group.type === "SO" ? "blue" : group.type === "WITHOUT_SO" ? "purple" : "orange"}>{productionPlanningSourceTypeLabels[group.type]}</Tag> },
    { title: "SOURCE", width: 200, render: (_, group) => <div className="min-w-0 space-y-0.5">
      <div className="font-medium">{group.label}</div>
      {group.type === "SO" && <div className="text-body-1 text-neutral-50">Customer PO: {group.customerPoNumber?.trim() || "-"}</div>}
    </div> },
    { title: "PROJECT", width: 190, render: (_, group) => group.project ?? "-" },
    { title: "COMPANY NAME", width: 190, render: (_, group) => group.customer ?? "-" },
    { title: "LINES", width: 65, align: "right", render: (_, group) => formatNumber(group.lines.length) },
    { title: "PCS / BUNDLES", width: 145, align: "right", render: (_, group) => `${formatNumber(group.pcs)} / ${formatNumber(group.bundles)}` },
    { title: <span>CONCRETE<br />VOLUME</span>, width: 140, render: (_, group) => <div>{group.availableVolumeM3 == null ? "Not calculated" : <><PlanningVolumeValue value={group.availableVolumeM3} /> m³</>}{group.volumeState === "INCOMPLETE" && <div><Tooltip title="Some source volumes are estimated or cannot yet be calculated. Expand this source to review the details." trigger={["hover", "focus", "click"]}><span tabIndex={0} className="inline-flex cursor-help"><Tag color="orange">Partial</Tag></span></Tooltip></div>}</div> },
  ];
  return <div className="space-y-3">
    <div className="flex justify-end">
      <Button size="small" variant="outlined" color="primary" disabled={groups.length === 0}
        onClick={() => setExpandedKeys(allExpanded ? [] : groups.map((group) => group.id))}>
        {allExpanded ? "Collapse All" : "Expand All"}
      </Button>
    </div>
    <Table<SourceGroup> rowKey="id" tableLayout="fixed" columns={columns} dataSource={groups} pagination={false}
    locale={{ emptyText: "No planning sources." }} className={styles.sourceTable} scroll={{ x: 1175 }}
    expandable={{
      expandedRowKeys: expandedKeys,
      onExpandedRowsChange: setExpandedKeys,
      columnWidth: 48,
      columnTitle: <span className="sr-only">Expand source lines</span>,
      rowExpandable: (group) => group.lines.length > 0,
      expandedRowRender: (group) => <SourceLines group={group} />,
    }} />
  </div>;
}

export default function RealPlanningSources({ detail }: { detail: RealPlanningDetail }) {
  const projected = useMemo(() => {
    const lanes = new Map(detail.lanes.map(lane => [lane.id, lane.laneCode]));
    const counts = new Map<string, number>(), links: BundleLane[] = [];
    for (const line of detail.poLines) {
      counts.set(line.ProductionPlanningSourceId, (counts.get(line.ProductionPlanningSourceId) ?? 0) + line.bundleCount);
      const lane = lanes.get(line.ProductionPlanningLaneId);
      if (lane) links.push({ sourceId: line.ProductionPlanningSourceId, laneCode: lane });
    }
    const sources: RealSource[] = detail.sources.map(source => ({
      id: source.id, sourceType: source.sourceType, reference: source.orderCode ?? source.sourceType,
      orderId: source.OrderId, orderCode: source.orderCode ?? undefined, orderItemId: source.OrderItemId ?? undefined,
      customerPoNumber: source.customerPoNumber, displayOrder: source.displayOrder ?? undefined,
      projectName: source.Project?.name, customerName: source.Customer?.company,
      productCode: source.itemCodeSnapshot, productName: source.productNameSnapshot,
      lengthMm: source.lengthMm, plannedQty: source.plannedQty, bundleCount: counts.get(source.id) ?? 0,
      yardCode: detail.yardCode, laneCode: "", volumeM3: source.concreteVolumeM3 == null ? null : Number(source.concreteVolumeM3),
      volumeState: source.concreteVolumeM3 == null ? "UNAVAILABLE" : "AVAILABLE", estimated: source.isDensityEstimated,
      volumeError: source.concreteVolumeM3 == null
        ? "Volume cannot be calculated. Check the panel width and dry weight."
        : source.isDensityEstimated
          ? "Volume estimated using a density of 1,000 kg/m³ because the product density is not confirmed. Confirm the product density before processing this plan."
          : undefined,
    }));
    return { sources, bundles: links };
  }, [detail]);
  return <GroupedSources {...projected} />;
}

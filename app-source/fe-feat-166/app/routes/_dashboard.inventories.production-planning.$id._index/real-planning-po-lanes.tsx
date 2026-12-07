import { useMemo, useState, type Key } from "react";
import { Button, Table, type TableProps } from "antd";
import Tag, { type TagColor } from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { formatPlanningCount as count, formatPlanningMeters as meters } from "~/lib/production-planning-format";
import type { RealPlanningDetail } from "~/sdk";
import styles from "./planning-sources.module.css";
type Item = { id: string; code: string; length: number; pcs: number; bundles: number };
const statuses: Record<number, { label: string; color: TagColor }> = {
  1: { label: "Pending", color: "orange" }, 2: { label: "Processing", color: "blue" },
  3: { label: "Success", color: "green" }, 4: { label: "Failed", color: "red" },
};
export default function RealPlanningPoLanes({ detail }: { detail: RealPlanningDetail }) {
  const [expanded, setExpanded] = useState<readonly Key[]>([]);
  const rows = useMemo(() => {
    const sources = new Map(detail.sources.map(s => [s.id, s])), lanes = new Map(detail.lanes.map(l => [l.id, l]));
    const byPo = new Map<string, typeof detail.poLines>();
    for (const line of detail.poLines) { const list = byPo.get(line.ProductionPlanningPoId) ?? []; list.push(line); byPo.set(line.ProductionPlanningPoId, list); }
    return detail.pos.map(po => {
      const items = new Map<string, Item>(), usedLanes = new Set<string>(), groups = new Set<string>(); let usage = 0;
      for (const line of byPo.get(po.id) ?? []) {
        const source = sources.get(line.ProductionPlanningSourceId); if (!source) continue;
        usedLanes.add(line.ProductionPlanningLaneId); groups.add(`${count(source.thicknessMm)} x ${count(source.diameterMm)} mm`);
        usage += source.lengthMm * line.allocatedQty;
        const key = JSON.stringify([source.itemCodeSnapshot, source.lengthMm]);
        const item = items.get(key) ?? { id: key, code: source.itemCodeSnapshot, length: source.lengthMm, pcs: 0, bundles: 0 };
        item.pcs += line.allocatedQty; item.bundles += line.bundleCount; items.set(key, item);
      }
      const refs = [...usedLanes].flatMap(id => { const lane = lanes.get(id); return lane ? [lane] : []; });
      return { ...po, items: [...items.values()], codes: refs.map(l => l.laneCode).sort(), group: [...groups].join(", "), usage, capacity: refs.reduce((sum, l) => sum + l.capacityMm, 0) };
    });
  }, [detail]);
  const keys = rows.filter(r => r.items.length).map(r => r.id), all = keys.length > 0 && keys.every(k => expanded.includes(k));
  const columns: TableProps<typeof rows[number]>["columns"] = [
    { title: <HeaderHint label="PO NUMBER (BC)" hint="Production Order number assigned by Business Central. It is shown when available." />, width: 165, render: (_, row) => row.bcProdOrderNo ?? "-" },
    { title: "LANE", width: 120, render: (_, row) => row.poType === "EXTRA" ? <Tag dot={false}>Extra</Tag> : <div className="flex flex-wrap gap-1.5">{row.codes.map(code => <Tag key={code} dot={false} className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{code}</Tag>)}</div> },
    { title: <HeaderHint label="PO TYPE" hint={<div className="space-y-2"><p><strong>Regular:</strong> One PO per lane for panels from Sales Orders or Without Sales Order.</p><p><strong>Extra:</strong> One PO for all extra panels in the plan, displayed as lane Extra. Panels use remaining capacity in their original lanes.</p></div>} />, width: 130, render: (_, row) => <div className="space-y-0.5"><Tag color={row.poType === "EXTRA" ? "orange" : "blue"}>{row.poType === "EXTRA" ? "Extra" : "Regular"}</Tag><div className="text-xs text-neutral-50">{row.group}</div></div> },
    { title: <HeaderHint label="USED / CAPACITY (m)" hint="Length used by this PO / total capacity of its distinct lanes. Regular and Extra can share the same lane capacity." />, width: 210, align: "right", render: (_, row) => `${meters(row.usage)} / ${meters(row.capacity)}` },
    { title: "PCS / BUNDLES", width: 130, align: "right", render: (_, row) => `${count(row.items.reduce((n, i) => n + i.pcs, 0))} / ${count(row.items.reduce((n, i) => n + i.bundles, 0))}` },
    { title: <HeaderHint label="BC STATUS" hint="Shows the progress of creating this Production Order in Business Central. A dash means no status is available." />, width: 155, render: (_, row) => {
      const status = row.bcProductionOrderCreateStatus == null ? undefined : statuses[row.bcProductionOrderCreateStatus];
      return status ? <Tag color={status.color}>{status.label}</Tag> : "-";
    } },
    { title: "ACTION", width: 140, render: () => "-" },
  ];
  return <div className="space-y-3"><div className="flex justify-end"><Button size="small" variant="outlined" color="primary" disabled={!keys.length} onClick={() => setExpanded(all ? [] : keys)}>{all ? "Collapse All" : "Expand All"}</Button></div>
    <Table rowKey="id" tableLayout="fixed" className={styles.sourceTable} dataSource={rows} columns={columns} pagination={false} scroll={{ x: 1098 }} locale={{ emptyText: "No Production Orders." }}
      expandable={{ columnWidth: 48, columnTitle: <span className="sr-only">Expand PO items</span>, expandedRowKeys: expanded, onExpandedRowsChange: setExpanded, rowExpandable: row => row.items.length > 0,
        expandedRowRender: row => <div className="min-w-0 p-2"><Table<Item> rowKey="id" className={styles.lineTable} dataSource={row.items} pagination={false} scroll={{ x: 650 }} columns={[
          { title: "ITEM CODE", dataIndex: "code" }, { title: "LENGTH (mm)", align: "right", render: (_, item) => count(item.length) },
          { title: "PCS", align: "right", render: (_, item) => count(item.pcs) }, { title: "BUNDLES", align: "right", render: (_, item) => count(item.bundles) },
        ]} /></div> }} />
  </div>;
}

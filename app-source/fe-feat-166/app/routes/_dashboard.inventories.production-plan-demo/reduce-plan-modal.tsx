import { Alert, Modal, Table, Tag, Tooltip } from "antd";
import { formatPlanningCount as count } from "~/lib/production-planning-format";
import type { ReduceChange, ReduceSuccess } from "~/lib/production-planning-reduce";

export default function ReducePlanModal({ result, beforeBundles, beforePcs, stale, onCancel, onApply }: {
  result: ReduceSuccess; beforeBundles: number; beforePcs: number; stale: boolean; onCancel: () => void; onApply: () => void;
}) {
  return <Modal open width="min(850px, calc(100vw - 32px))" className="ppd-modal ppd-reduce-modal" style={{ top: 24 }}
    styles={{ body: { maxHeight: "calc(100dvh - 240px)", overflowY: "auto", scrollbarGutter: "stable" } }}
    title="Reduce Plan Qty to Fit" okText="Apply" onCancel={onCancel} onOk={onApply} okButtonProps={{ disabled: stale }}>
    <div className="ppd-reduce-content">
      <p>Review the proposed quantities before applying the changes. Only sources with quantity changes are shown.</p>
      <Table<ReduceChange> rowKey="id" dataSource={result.changes} pagination={false} size="middle" tableLayout="fixed" scroll={{ x: 700, y: 320 }} columns={[
        { title: "Source / Item", className: "ppd-reduce-source-cell", width: 280, render: (_, row) => <div className="ppd-reduce-source">
          <strong>{row.label}</strong><div className="ppd-secondary">{row.itemCode}</div>
          {row.to === 0 && <div><Tooltip title="The proposed quantity is 0 PCS. Applying the changes removes this source from this plan only. The Sales Order and Product Master records remain unchanged."><Tag color="orange">Excluded on Apply</Tag></Tooltip></div>}
        </div> },
        { title: "Current Qty (PCS)", width: 140, align: "right", render: (_, row) => <span className="tabular-nums">{count(row.from)}</span> },
        { title: "New Qty (PCS)", width: 140, align: "right", render: (_, row) => <strong className="tabular-nums">{count(row.to)}</strong> },
        { title: "Reduction (PCS)", className: "ppd-reduce-reduction-cell", width: 140, align: "right", render: (_, row) => <span className="tabular-nums">{count(row.from - row.to)}</span> },
      ]} />
      <div className="ppd-extra-preview">
        <span>Total PCS: {count(beforePcs)} → {count(result.bundles.totalPcs)} (reduced {count(beforePcs - result.bundles.totalPcs)})</span>
        <span>Bundles: {count(beforeBundles)} → {count(result.bundles.totalBundles)}</span>
      </div>
      <p>All regular bundles fit within the selected lanes in this proposal. Totals exclude Extra items.</p>
      <Alert type="info" showIcon message="Applying these changes clears any existing Extra items. Sales Order quantities excluded from this plan remain available for future planning." />
      {stale && <Alert className="ppd-alert" type="warning" showIcon message="Planning data has changed. Close this preview and generate a new proposal." />}
    </div>
  </Modal>;
}

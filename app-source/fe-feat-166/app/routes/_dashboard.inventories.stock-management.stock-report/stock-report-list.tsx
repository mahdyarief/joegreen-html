import { Alert, Button, Empty, Progress, Spin, Table, Tooltip, type TableProps } from "antd";
import Tag, { type TagColor } from "~/components/tag";
import dayjs from "~/lib/dayjs";
import type { StockReportBatch } from "~/sdk";
import type { StockReportState } from "./hooks/use-stock-report";
import styles from "./stock-report.module.css";

const statusColors: Record<StockReportBatch["stockIn"]["status"], TagColor> = {
  NOT_STARTED: "default", PARTIAL: "orange", FULL: "green", NOT_APPLICABLE: "default",
};

export default function StockReportList({ report }: { report: StockReportState }) {
  const query = report.batchesQuery;
  if (query.isError) return (
    <section className="section py-6" aria-label="Stock report batches">
      <Alert type="error" showIcon message="Unable to load stock report batches."
        action={<Button size="small" loading={query.isFetching}
          onClick={() => void query.refetch()}>Retry</Button>} />
    </section>
  );
  if (query.isPending || !query.data) return (
    <div className="section flex min-h-64 items-center justify-center py-6"
      role="status" aria-label="Loading stock report batches"><Spin /></div>
  );
  const { records, count, pageNum } = query.data;
  const { page, pageSize } = report.filters;
  const outOfRange = page > Math.max(1, pageNum);
  const columns: TableProps<StockReportBatch>["columns"] = [
    { title: "BATCH ID", dataIndex: "batchCode", width: 170,
      render: (value: string) => <span className="break-all font-medium">{value}</span> },
    { title: "ITEM", key: "item", width: 260, render: (_, row) => (
      <div className="min-w-0">
        <div className="break-all font-medium">{row.Item.itemCode}</div>
        <Tooltip title={row.Item.ProductMaster.name}>
          <div className="mt-1 truncate text-body-1 text-neutral-70">{row.Item.ProductMaster.name}</div>
        </Tooltip>
      </div>
    ) },
    { title: "DATE QR CREATED", dataIndex: "createdAt", width: 170,
      render: (value: string) => <span className="whitespace-nowrap">
        {report.timezone ? dayjs.utc(value).tz(report.timezone).format("YYYY-MM-DD") : "-"}
      </span> },
    { title: "PROGRESS", key: "stockIn", width: 240, render: (_, row) => {
      if (row.stockIn.status === "NOT_APPLICABLE") return <span>-</span>;
      const percent = row.validBundles > 0 ? row.stockIn.bundles / row.validBundles * 100 : 0;
      return (
        <div className="min-w-0 space-y-1">
          <Progress percent={percent} showInfo={false} size="small"
            strokeColor={row.stockIn.status === "FULL" ? "#14804A" : "#F29600"}
            aria-label={`Stock In: ${row.stockIn.bundles} of ${row.validBundles} valid bundles`} />
          <div className="break-words text-body-1 font-medium tabular-nums">
            {row.stockIn.bundles.toLocaleString()}/{row.validBundles.toLocaleString()} bundles
          </div>
          <div className="break-words text-body-1 text-neutral-70 tabular-nums">
            {row.stockIn.pieces.toLocaleString()}/{row.validPieces.toLocaleString()} pcs
          </div>
        </div>
      );
    } },
    { title: <Tooltip title="Original total pieces (bundles)">PCS (BUNDLES)</Tooltip>,
      key: "originalTotals", width: 160, align: "right", render: (_, row) => (
        <span className="break-words tabular-nums">
          {row.totalPieces.toLocaleString()} ({row.totalBundles.toLocaleString()})
        </span>
      ) },
    { title: "INVALID", key: "invalid", width: 160, render: (_, row) => (
      <span className="break-words tabular-nums">
        {row.invalidPieces.toLocaleString()} pcs ({row.invalidBundles.toLocaleString()} {row.invalidBundles === 1 ? "bundle" : "bundles"})
      </span>
    ) },
    { title: "LAST SCAN", dataIndex: "lastStockInAt", width: 175,
      render: (value: string | null) => <span className="whitespace-nowrap">{value ? report.formatDate(value) : "-"}</span> },
    { title: "STATUS", key: "status", width: 150, render: (_, row) => (
      <Tag color={statusColors[row.stockIn.status]} className="whitespace-nowrap text-body-1">
        {row.stockIn.statusLabel}
      </Tag>
    ) },
  ];
  return (
    <section className="section min-w-0 space-y-4 pb-6" aria-label="Stock report batches" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-subtitle-1 font-semibold">Batches</h3>
        <span className="text-body-1 text-neutral-60">Total batches: {count.toLocaleString()}</span>
      </div>
      {outOfRange && (
        <Alert type="info" showIcon message="This page is outside the available results."
          action={<Button size="small" disabled={query.isFetching}
            onClick={() => report.setPage(1)}>Go to first page</Button>} />
      )}
      <div className={styles.table}>
        <Table<StockReportBatch>
          rowKey="id" tableLayout="fixed" columns={columns} dataSource={records}
          loading={{ spinning: query.isFetching, delay: 0 }} scroll={{ x: 1485 }}
          locale={{ emptyText: <Empty description="No batches found for the selected period." /> }}
          pagination={outOfRange ? false : {
            current: page, pageSize, total: count, simple: true, showQuickJumper: true,
            showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100], responsive: true,
            disabled: query.isFetching, onChange: report.setPage,
            showTotal: (total, range) => total === 0 ? "0 of 0" : `${range[0]}-${range[1]} of ${total}`,
          }}
        />
      </div>
    </section>
  );
}

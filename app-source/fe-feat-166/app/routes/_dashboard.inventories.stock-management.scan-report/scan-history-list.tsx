import { Alert, Button, Empty, Spin, Table, Tag, Tooltip, type TableProps } from "antd";
import type { V1ScanReportsHistoryGet200ResponseDataRecordsInner } from "~/sdk";
import type { ScanHistoryState } from "./hooks/useScanHistory";
import styles from "./scan-report.module.css";

type Activity = V1ScanReportsHistoryGet200ResponseDataRecordsInner;

export default function ScanHistoryList({ report }: { report: ScanHistoryState }) {
  const { historyQuery, validationError } = report;

  if (validationError) return null;

  if (historyQuery.isError) {
    return (
      <section className="section py-6" aria-label="Scan history" aria-busy={historyQuery.isFetching}>
        <Alert
          type="error"
          showIcon
          message="Unable to load scan history. Please try again."
          action={
            <Button size="small" loading={historyQuery.isFetching}
              onClick={() => void historyQuery.refetch()}>Retry</Button>
          }
        />
      </section>
    );
  }

  if (historyQuery.isPending || !historyQuery.data) {
    return (
      <div className="section flex min-h-[320px] items-center justify-center py-6"
        role="status" aria-label="Loading scan history" aria-busy="true">
        <Spin size="large" />
      </div>
    );
  }

  const { records, count, pageNum } = historyQuery.data;
  const outOfRange = !historyQuery.isPlaceholderData && report.page > Math.max(1, pageNum);
  const columns: TableProps<Activity>["columns"] = [
    {
      title: "TIME", dataIndex: "createdAt", width: 170,
      render: (value: string) => <span className="whitespace-nowrap">{report.formatDate(value)}</span>,
    },
    {
      title: "USER", key: "user", width: 200,
      render: (_, row) => (
        <div className="break-all">
          <div className="font-medium">{row.user?.fullName ?? "Unknown user"}</div>
          <div className="mt-1 text-body-1 text-neutral-70">{row.user?.roleName ?? "-"}</div>
        </div>
      ),
    },
    {
      title: "BUNDLE QR", key: "bundle", width: 240,
      render: (_, row) => (
        <div className="min-w-0">
          <div className="break-all font-medium">{row.bundle.bundleCode}</div>
          <Tooltip title={row.item.name}>
            <div className="mt-1 truncate text-body-1 text-neutral-70">{row.item.name}</div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: "BATCH", key: "batch", width: 180,
      render: (_, row) => <span className="break-all">{row.batch.batchCode}</span>,
    },
    {
      title: "QUANTITY", dataIndex: "piecesCount", width: 110, align: "right",
      render: (value: Activity["piecesCount"] | undefined) =>
        value == null ? "-" : <span className="whitespace-nowrap tabular-nums">{value.toLocaleString()} pcs</span>,
    },
    {
      title: "ACTIVITY", dataIndex: "movementType", width: 120,
      render: (value: Activity["movementType"]) => (
        <Tag color={value === "IN" ? "green" : "red"} style={{ margin: 0, fontSize: 14, lineHeight: "20px" }}>
          {value === "IN" ? "Stock In" : "Stock Out"}
        </Tag>
      ),
    },
  ];

  return (
    <section className="section min-w-0 space-y-4 py-6" aria-label="Scan history"
      aria-busy={historyQuery.isFetching}>
      <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:flex-wrap">
        <div className="min-w-0 flex-1">
          <h3 className="break-all text-subtitle-1 font-semibold text-neutral-90">
            Scan activity &middot; {report.actorName}
          </h3>
          <p className="mt-1 text-body-1 text-neutral-60">Newest first</p>
        </div>
        <p className="text-body-1 text-neutral-70">
          Total scan activities: <span className="font-semibold">{count.toLocaleString()}</span>
        </p>
      </div>
      {outOfRange && (
        <Alert type="info" showIcon message="This page is outside the available results."
          action={<Button size="small" disabled={historyQuery.isFetching}
            onClick={() => report.setPage(1)}>Go to first page</Button>} />
      )}
      <div className={styles.table}>
        <Table<Activity>
          rowKey="activityId"
          tableLayout="fixed"
          columns={columns}
          dataSource={records}
          loading={{ spinning: historyQuery.isFetching, delay: 0 }}
          scroll={{ x: 1020 }}
          locale={{ emptyText: <Empty description="No scan activities found for the selected filters." /> }}
          pagination={outOfRange ? false : {
            current: report.page,
            pageSize: report.pageSize,
            total: count,
            simple: true,
            showQuickJumper: true,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            responsive: true,
            disabled: historyQuery.isFetching,
            onChange: report.setPage,
            showTotal: (total, range) => total === 0 ? "0 of 0" : `${range[0]}-${range[1]} of ${total}`,
          }}
        />
      </div>
    </section>
  );
}

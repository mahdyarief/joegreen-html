import { Alert, Card, Empty, Radio, Segmented, Spin, Table, type TableProps, Tag } from "antd";
import { useEffect, useState } from "react";
import type { ThHTMLAttributes } from "react";
import type { V1ReportsCustomerComplaintDetailsGet200ResponseDataRecordsInner } from "~/sdk";
import type { ComplaintGranularity, CustomerComplaintReportState } from "./hooks/useCustomerComplaintReport";
import TotalCard from "./partials/total-card";
import ProductItem from "./partials/top-product";
import ComplaintTrend from "./partials/complaint-trend";
import ComplaintReasons from "./partials/complaint-reasons";
import ReportQueryState from "./partials/report-query-state";
import AlertIcon from "~/assets/alert-icon";
import CheckIcon from "~/assets/check-icon";
import CloseCircleIcon from "~/assets/close-circle-bold-icon";
import TimePendingIcon from "~/assets/time-pending-icon";

type DetailRow = V1ReportsCustomerComplaintDetailsGet200ResponseDataRecordsInner;

function ReportHeaderCell({ style, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th {...props} style={{ ...style, backgroundColor: "transparent", color: "black" }} />;
}

const STATUS_META = {
  UNDER_REVIEW: { label: "Under Review", color: "#f2a737", tagColor: "orange" },
  APPROVED: { label: "Approved", color: "#2fb567", tagColor: "green" },
  REJECTED: { label: "Rejected", color: "#ef4444", tagColor: "red" },
  CANCELLED: { label: "Cancelled", color: "#9ca3af", tagColor: "default" },
};
const REASON_TAG_COLORS = ["blue", "green", "orange", "purple", "magenta"];

export default function ReportBrokenProductList({ report }: { report: CustomerComplaintReportState }) {
  const { filters, summaryQuery, trendQuery, topProductsQuery, detailsQuery, granularity, reasonCode, reasonOptions } = report;
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const allSettled = [summaryQuery, trendQuery, topProductsQuery, detailsQuery].every((query) => !query.isPending);
  useEffect(() => {
    if (allSettled) setInitialLoadComplete(true);
  }, [allSettled]);
  if (report.validationError) return (
    <div className="section py-6">
      <Alert
        type="warning"
        showIcon
        message="Invalid date range"
        description={report.validationError}
      />
    </div>
  );

  if (!initialLoadComplete && !allSettled) return (
    <div className="section flex min-h-[320px] items-center justify-center py-6"
      role="status" aria-label="Loading customer complaint report" aria-busy="true">
      <Spin size="large" />
    </div>
  );

  const summary = summaryQuery.isError ? undefined : summaryQuery.data;
  const statuses = [
    { ...STATUS_META.UNDER_REVIEW, count: summary?.statusCounts.underReview ?? 0 },
    { ...STATUS_META.APPROVED, count: summary?.statusCounts.approved ?? 0 },
    { ...STATUS_META.REJECTED, count: summary?.statusCounts.rejected ?? 0 },
    { ...STATUS_META.CANCELLED, count: summary?.statusCounts.cancelled ?? 0 },
  ];
  const maxStatusCount = Math.max(0, ...statuses.map((row) => row.count));
  const stats = [
    { label: "Total Complaints", value: summary?.totalComplaints ?? 0, iconBg: "bg-blue-50", icon: <AlertIcon className="size-5 text-blue-500" /> },
    { label: "Approved Claims", value: summary?.statusCounts.approved ?? 0, iconBg: "bg-green-50", icon: <CheckIcon className="size-5 text-green-600" /> },
    { label: "Rejected Claims", value: summary?.statusCounts.rejected ?? 0, iconBg: "bg-red-50", icon: <CloseCircleIcon className="size-5 text-red-500" /> },
    { label: "Under Review", value: summary?.statusCounts.underReview ?? 0, iconBg: "bg-amber-50", icon: <TimePendingIcon className="size-5 text-amber-500" /> },
    { label: "Cancelled Claims", value: summary?.statusCounts.cancelled ?? 0, iconBg: "bg-gray-100", icon: <CloseCircleIcon className="size-5 text-gray-500" /> },
  ];
  const selectedReasonLabel = reasonOptions.find(({ value }) => value === reasonCode)?.label ?? "All complaint types";
  const categoryLabel = filters.category === "PANEL" ? "Panel" : "Accessories";
  const reasonFilter = (
    <Radio.Group
      aria-label="Complaint type"
      size="small"
      value={reasonCode ?? "ALL"}
      onChange={({ target }) => report.setReason(reasonOptions.find(({ value }) => value === target.value)?.value)}
      style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
    >
      {[{ label: "All types", value: "ALL" }, ...reasonOptions].map((option) => (
        <Radio.Button key={option.value} value={option.value}
          className="before:hidden!"
          style={{
            height: "auto", minHeight: 32, maxWidth: "100%", borderRadius: 6,
            borderInlineStartWidth: 1, padding: "4px 12px", fontSize: 14, fontWeight: 700,
            lineHeight: "22px", whiteSpace: "normal",
            backgroundColor: (reasonCode ?? "ALL") === option.value ? "#f0faf2" : "#fff",
          }}>
          {option.label}
        </Radio.Button>
      ))}
    </Radio.Group>
  );
  const summaryCards = (
    <div className="@container min-w-0">
      <div className="grid grid-cols-1 gap-4 @min-[500px]:grid-cols-2 @min-[760px]:grid-cols-3 @min-[1200px]:grid-cols-5">
        {stats.map((stat) => <TotalCard key={stat.label} {...stat} />)}
      </div>
    </div>
  );

  const columns: TableProps<DetailRow>["columns"] = [
    { title: "DATE", dataIndex: "createdAt", width: 115, render: (value: string) => report.formatDate(value) },
    {
      title: "CUSTOMER / PROJECT", dataIndex: "customerCompany", width: 250,
      render: (value: string | null, row) => <div className="break-words">{value ?? "-"}<div className="mt-1 text-xs text-gray-500">{row.projectName ?? "-"}</div></div>,
    },
    { title: "ORDER ID", dataIndex: "orderCode", width: 220, render: (value: string) => <span className="break-all font-medium text-green-700">{value}</span> },
    { title: "REPLACEMENT ID", dataIndex: "replacementCode", width: 270, render: (value: string | null) => <span className="break-all">{value ?? "-"}</span> },
    {
      title: "PRODUCT", dataIndex: "productName", width: 250,
      render: (name: string, row) => <div className="break-words">{name}<div className="mt-1 break-all text-xs text-gray-500">{row.productCode ?? "-"}</div></div>,
    },
    {
      title: filters.category === "PANEL" ? "CAUSE" : "COMPLAINT", dataIndex: "reasonLabel", width: 180,
      render: (label: string, row) => {
        const index = reasonOptions.findIndex(({ value }) => value === row.reasonCode);
        return <Tag color={REASON_TAG_COLORS[Math.max(0, index) % REASON_TAG_COLORS.length]}
          className="max-w-full whitespace-normal" style={{ margin: 0 }}>{label}</Tag>;
      },
    },
    {
      title: filters.category === "PANEL" ? "PCS" : "QTY / UOM", dataIndex: "quantity", width: 110, align: "right",
      render: (quantity: number, row) => filters.category === "PANEL"
        ? quantity.toLocaleString()
        : `${quantity.toLocaleString()} ${row.uom ?? "-"}`,
    },
    {
      title: "STATUS", dataIndex: "status", width: 130,
      render: (status: DetailRow["status"]) => (
        <Tag color={STATUS_META[status].tagColor} className="max-w-full whitespace-normal" style={{ margin: 0 }}>
          {STATUS_META[status].label}
        </Tag>
      ),
    },
  ];

  return (
    <div className="section py-6 space-y-8">
      <ReportQueryState query={summaryQuery} onRetry={() => void summaryQuery.refetch()} height={100}
        errorFallback={summaryCards}
        errorDescription="Summary data is unavailable. The zeros above are placeholders, not calculated totals.">
        {summaryCards}
      </ReportQueryState>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="Complaint Trend" bordered={false}
          className="flex h-full min-w-0 flex-col [&_.joe-green-card-head-title]:whitespace-normal [&_.joe-green-card-head-wrapper]:flex-wrap [&_.joe-green-card-head-wrapper]:gap-2 [&_.joe-green-card-head]:py-3"
          styles={{ body: { display: "flex", flexDirection: "column", flex: 1 } }}
          extra={
            <Segmented<ComplaintGranularity>
              size="small"
              aria-label="Complaint trend grouping"
              value={granularity}
              onChange={report.setGranularity}
              options={[{ label: "Daily", value: "daily" }, { label: "Weekly", value: "weekly" }, { label: "Monthly", value: "monthly" }]}
            />
          }>
          <ReportQueryState query={trendQuery} onRetry={() => void trendQuery.refetch()}>
            {trendQuery.data?.length
              ? <ComplaintTrend periods={trendQuery.data} granularity={granularity} />
              : <Empty description="No complaints recorded for this period." />}
          </ReportQueryState>
        </Card>

        <Card title={filters.category === "PANEL" ? "Causes to Revise" : "Distribution by Complaints"} bordered={false}
          className="flex h-full min-w-0 flex-col [&_.joe-green-card-head-title]:whitespace-normal"
          styles={{ body: { display: "flex", flexDirection: "column", flex: 1 } }}>
          <ReportQueryState query={summaryQuery} onRetry={() => void summaryQuery.refetch()}>
            <ComplaintReasons reasons={summary?.reasonDistribution ?? []} total={summary?.totalComplaints ?? 0} />
          </ReportQueryState>
        </Card>

        <Card title="Distribution by Claim Status" bordered={false}
          className="flex h-full min-w-0 flex-col [&_.joe-green-card-head-title]:whitespace-normal"
          styles={{ body: { display: "flex", flexDirection: "column", flex: 1 } }}>
          <ReportQueryState query={summaryQuery} onRetry={() => void summaryQuery.refetch()}>
            <div className="space-y-4">
              {statuses.map((row) => (
                <div key={row.label} className="grid grid-cols-[105px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="text-gray-600">{row.label}</span>
                  <div className="h-6 overflow-hidden rounded bg-gray-100" role="meter"
                    aria-label={row.label} aria-valuemin={0} aria-valuemax={Math.max(1, maxStatusCount)} aria-valuenow={row.count}>
                    <div className="h-full rounded" style={{ backgroundColor: row.color, width: `${maxStatusCount ? row.count / maxStatusCount * 100 : 0}%` }} />
                  </div>
                  <span className="min-w-5 text-right font-medium">{row.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </ReportQueryState>
        </Card>

        <Card title="Product Listing by Type of Complaint" bordered={false}
          className="flex h-full min-w-0 flex-col [&_.joe-green-card-head-title]:whitespace-normal"
          styles={{ body: { display: "flex", flexDirection: "column", gap: 20, flex: 1 } }}>
          {!topProductsQuery.isError && reasonFilter}
          <ReportQueryState query={topProductsQuery} onRetry={() => void topProductsQuery.refetch()}>
            <div className="mb-2 flex items-start justify-between gap-3 px-1 text-xs font-semibold text-gray-500">
              <span>PRODUCT</span>
              <span className="text-right">{filters.category === "PANEL" ? "AFFECTED PIECES" : "AFFECTED QUANTITY"}</span>
            </div>
            {topProductsQuery.data?.length ? (
              <ul className="max-h-[440px] space-y-2 overflow-y-auto">
                {topProductsQuery.data.map((product) => <ProductItem key={product.productKey} product={product} />)}
              </ul>
            ) : <Empty description="No product recorded for this complaint type." />}
          </ReportQueryState>
          {topProductsQuery.isError && reasonFilter}
        </Card>
      </div>

      <section className="min-w-0">
        <ReportQueryState query={detailsQuery} onRetry={() => void detailsQuery.refetch()}>
          <Table<DetailRow>
            rowKey="id"
            bordered={false}
            tableLayout="fixed"
            columns={columns}
            dataSource={detailsQuery.data?.records ?? []}
            scroll={{ x: 1625 }}
            title={() => (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Detailed Reports</h2>
                <span className="text-sm text-gray-500">{selectedReasonLabel} - {categoryLabel}</span>
              </div>
            )}
            components={{ header: { cell: ReportHeaderCell } }}
            locale={{ emptyText: <Empty description="No complaints recorded for these filters." /> }}
            pagination={{
              current: report.page, pageSize: 10, total: detailsQuery.data?.count ?? 0,
              simple: true, showQuickJumper: true,
              showSizeChanger: false, onChange: report.setPage,
              showTotal: (total, range) => total === 0 ? "0 of 0" : `${range[0]}-${range[1]} of ${total}`,
            }}
          />
        </ReportQueryState>
      </section>
    </div>
  );
}

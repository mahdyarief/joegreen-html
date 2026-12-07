import { useQuery } from "@tanstack/react-query";
import { Card, Col, Row, Segmented, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useSearchParams } from "react-router";
import AvgIcon from "~/assets/avg-icon";
import BoxIcon from "~/assets/box-icon";
import NoteIcon from "~/assets/note-icon";
import PiecesIcon from "~/assets/pieces-icon";
import BarChart from "~/components/bar-chart";
import LineChart from "~/components/line-chart";
import { queries } from "~/queries";
import type { V1ReportsOrderVolumeTrendHistoryGet200ResponseDataRecordsInner } from "~/sdk";
import TotalCard from "./partials/total-card";

type TrendGranularity = "daily" | "weekly" | "monthly";
type VolumeMetric = "m2" | "pieces";

const DEFAULT_DATE_FROM = dayjs().subtract(30, "day").format("YYYY-MM-DD");
const DEFAULT_DATE_TO = dayjs().format("YYYY-MM-DD");

const formatPeriodLabel = (
  period: string | undefined,
  granularity: TrendGranularity,
) => {
  if (!period) {
    return "-";
  }

  if (granularity === "weekly") {
    const start = dayjs(period);
    if (!start.isValid()) {
      return period;
    }
    return `${start.format("DD MMM")} - ${start.add(6, "day").format("DD MMM")}`;
  }

  if (granularity === "monthly") {
    const monthDate = dayjs(`${period}-01`);
    return monthDate.isValid() ? monthDate.format("MMM YY") : period;
  }

  const date = dayjs(period);
  return date.isValid() ? date.format("DD MMM") : period;
};

const formatDateRange = (from?: string | null, to?: string | null) => {
  if (!from && !to) {
    return "-";
  }
  const fromText = from ? dayjs(from).format("DD MMM YYYY") : "-";
  const toText = to ? dayjs(to).format("DD MMM YYYY") : "-";
  return `${fromText} - ${toText}`;
};

const OrderTrendList = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const dateRange = searchParams.get("dateRange")?.split(",") ?? [];
  const dateFrom = dateRange[0] ?? DEFAULT_DATE_FROM;
  const dateTo = dateRange[1] ?? DEFAULT_DATE_TO;
  const customerId = searchParams.get("customer") ?? undefined;
  const productMasterId = searchParams.get("product") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");
  const granularity =
    (searchParams.get("granularity") as TrendGranularity | null) ?? "daily";
  const metric = (searchParams.get("metric") as VolumeMetric | null) ?? "m2";

  const updateSearchParam = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (key !== "page" && key !== "pageSize") {
      params.set("page", "1");
    }
    setSearchParams(params);
  };

  const summaryQuery = useQuery(
    queries.reports.orderVolumeTrendSummary({
      dateFrom,
      dateTo,
      customerId,
      productMasterId,
    }),
  );

  const orderTrendQuery = useQuery(
    queries.reports.orderVolumeTrendOrderTrend({
      dateFrom,
      dateTo,
      granularity,
      customerId,
      productMasterId,
    }),
  );

  const volumeTrendQuery = useQuery(
    queries.reports.orderVolumeTrendVolumeTrend({
      dateFrom,
      dateTo,
      granularity,
      metric,
      customerId,
      productMasterId,
    }),
  );

  const historyQuery = useQuery(
    queries.reports.orderVolumeTrendHistory({
      dateFrom,
      dateTo,
      customerId,
      productMasterId,
      page,
      pageSize,
    }),
  );

  const orderTrendLabels = (orderTrendQuery.data ?? []).map((item) =>
    formatPeriodLabel(item.period, granularity),
  );
  const orderTrendValues = (orderTrendQuery.data ?? []).map((item) =>
    Number(item.value ?? 0),
  );

  const volumeTrendLabels = (volumeTrendQuery.data ?? []).map((item) =>
    formatPeriodLabel(item.period, granularity),
  );
  const volumeTrendValues = (volumeTrendQuery.data ?? []).map((item) =>
    Number(item.value ?? 0),
  );

  const stats = [
    {
      label: "Total Order",
      value: summaryQuery.data?.totalOrders ?? 0,
      icon: <NoteIcon className="text-4xl text-primary" />,
    },
    {
      label: "Total M2",
      value: Number(summaryQuery.data?.totalM2 ?? 0).toFixed(2),
      icon: <BoxIcon className="text-4xl text-primary" />,
    },
    {
      label: "Total Pieces",
      value: summaryQuery.data?.totalPieces ?? 0,
      icon: <PiecesIcon className="text-4xl text-primary" />,
    },
    {
      label: "Avg Order/Day",
      value: Number(summaryQuery.data?.avgOrdersPerDay ?? 0).toFixed(2),
      icon: <AvgIcon className="text-4xl text-primary" />,
    },
  ];

  const columns: TableProps<V1ReportsOrderVolumeTrendHistoryGet200ResponseDataRecordsInner>["columns"] =
    [
      {
        title: "ORDER ID",
        dataIndex: "orderCode",
        width: 150,
        sorter: (a, b) => (a.orderCode ?? "").localeCompare(b.orderCode ?? ""),
        sortDirections: ["ascend", "descend"],
        render: (value?: string) => (
          <span className="font-medium text-primary">{value ?? "-"}</span>
        ),
      },
      {
        title: "ORDER DATE",
        dataIndex: "orderDate",
        width: 160,
        sorter: (a, b) =>
          dayjs(a.orderDate ?? 0).valueOf() - dayjs(b.orderDate ?? 0).valueOf(),
        sortDirections: ["ascend", "descend"],
        render: (value?: string) =>
          value ? dayjs(value).format("DD MMM YYYY") : "-",
      },
      {
        title: "CUSTOMER",
        dataIndex: "customer",
        width: 180,
        sorter: (a, b) =>
          (a.customer?.company ?? a.customer?.name ?? "").localeCompare(
            b.customer?.company ?? b.customer?.name ?? "",
          ),
        sortDirections: ["ascend", "descend"],
        render: (value?: { name?: string; company?: string }) =>
          value?.company ?? value?.name ?? "-",
      },
      {
        title: "PROJECT",
        dataIndex: "project",
        width: 180,
        sorter: (a, b) =>
          (a.project?.code ?? a.project?.name ?? "").localeCompare(
            b.project?.code ?? b.project?.name ?? "",
          ),
        sortDirections: ["ascend", "descend"],
        render: (value?: { code?: string; name?: string }) =>
          value?.code ?? value?.name ?? "-",
      },
      {
        title: "PRODUCT",
        dataIndex: "products",
        width: 220,
        sorter: (a, b) =>
          (a.products ?? []).join(", ").localeCompare((b.products ?? []).join(", ")),
        sortDirections: ["ascend", "descend"],
        render: (value?: string[]) =>
          value?.length ? value.join(", ") : "-",
      },
      {
        title: "TOTAL M2",
        dataIndex: "totalM2",
        width: 140,
        align: "right",
        sorter: (a, b) => Number(a.totalM2 ?? 0) - Number(b.totalM2 ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL PIECES",
        dataIndex: "totalPieces",
        width: 150,
        align: "right",
        sorter: (a, b) => Number(a.totalPieces ?? 0) - Number(b.totalPieces ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "DELIVERY DATE",
        width: 220,
        sorter: (a, b) =>
          dayjs(a.deliveryStartDate ?? 0).valueOf() -
          dayjs(b.deliveryStartDate ?? 0).valueOf(),
        sortDirections: ["ascend", "descend"],
        render: (_, record) =>
          formatDateRange(record.deliveryStartDate, record.deliveryEndDate),
      },
    ];

  return (
    <div className="section py-6 flex flex-col gap-8">
      <div className="flex flex-wrap gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex-1">
            <TotalCard icon={stat.icon} label={stat.label} value={stat.value} />
          </div>
        ))}
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            title="Order Trend"
            bordered={false}
            className="h-full"
            extra={
              <Segmented
                size="small"
                value={granularity}
                onChange={(value) =>
                  updateSearchParam("granularity", value as TrendGranularity)
                }
                options={[
                  { label: "Daily", value: "daily" },
                  { label: "Weekly", value: "weekly" },
                  { label: "Monthly", value: "monthly" },
                ]}
              />
            }
          >
            <LineChart
              labels={orderTrendLabels}
              data={orderTrendValues}
              yMax={Math.max(...orderTrendValues, 1)}
              yStep={1}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="Volume Trend"
            extra={
              <Segmented
                size="small"
                value={metric}
                onChange={(value) =>
                  updateSearchParam("metric", value as VolumeMetric)
                }
                options={[
                  { label: "M2", value: "m2" },
                  { label: "Pieces", value: "pieces" },
                ]}
              />
            }
          >
            <BarChart
              labels={volumeTrendLabels}
              data={volumeTrendValues}
              yMax={Math.max(...volumeTrendValues, 1)}
            />
          </Card>
        </Col>
      </Row>

      <Table<V1ReportsOrderVolumeTrendHistoryGet200ResponseDataRecordsInner>
        rowKey={(record) => record.id ?? record.orderCode ?? "-"}
        loading={historyQuery.isPending}
        columns={columns}
        dataSource={historyQuery.data?.data ?? []}
        pagination={{
          total: historyQuery.data?.total,
          current: page,
          pageSize,
          simple: true,
          showQuickJumper: true,
          showSizeChanger: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (nextPage, nextPageSize) => {
            const params = new URLSearchParams(searchParams);
            params.set("page", String(nextPage));
            if (nextPageSize) {
              params.set("pageSize", String(nextPageSize));
            }
            setSearchParams(params);
          },
        }}
        scroll={{ x: 1300 }}
        bordered={false}
        title={() => (
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-lg font-semibold">Order History</h2>
          </div>
        )}
        components={{
          header: {
            cell: (props: any) => {
              return (
                <th
                  {...props}
                  style={{
                    ...props.style,
                    backgroundColor: "transparent",
                    color: "black",
                  }}
                />
              );
            },
          },
        }}
      />
    </div>
  );
};

export default OrderTrendList;

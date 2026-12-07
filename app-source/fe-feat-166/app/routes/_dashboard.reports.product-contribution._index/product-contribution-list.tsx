import { useQuery } from "@tanstack/react-query";
import { Card, Col, Row, Segmented, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useSearchParams } from "react-router";
import BoxIcon from "~/assets/box-icon";
import MedalIcon from "~/assets/medal-icon";
import PiecesIcon from "~/assets/pieces-icon";
import BarChart from "~/components/bar-chart";
import DoughnutContributionChart from "~/components/doughnut-chart";
import { queries } from "~/queries";
import type { V1ReportsProductContributionListGet200ResponseDataRecordsInner } from "~/sdk";
import TotalCard from "./partials/total-card";

type ContributionMetric = "m2" | "pieces";

const DEFAULT_DATE_FROM = dayjs().subtract(30, "day").format("YYYY-MM-DD");
const DEFAULT_DATE_TO = dayjs().format("YYYY-MM-DD");
const PRODUCT_CONTRIBUTION_CHART_LIMIT = 5;

const ProductContributionList = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const dateRange = searchParams.get("dateRange")?.split(",") ?? [];
  const dateFrom = dateRange[0] ?? DEFAULT_DATE_FROM;
  const dateTo = dateRange[1] ?? DEFAULT_DATE_TO;
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");
  const customerId = searchParams.get("customer") ?? undefined;
  const metric =
    (searchParams.get("metric") as ContributionMetric | null) ?? "m2";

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
    queries.reports.productContributionSummary({
      dateFrom,
      dateTo,
      customerId,
    }),
  );

  const topProductsQuery = useQuery(
    queries.reports.productContributionTopProducts({
      dateFrom,
      dateTo,
      metric,
      limit: 10,
      customerId,
    }),
  );

  const listQuery = useQuery(
    queries.reports.productContributionList({
      dateFrom,
      dateTo,
      metric,
      page,
      pageSize,
      customerId,
    }),
  );

  // Keep first N products visible in chart, the rest will be grouped into "Others".
  const topProductItems = topProductsQuery.data?.items ?? [];
  const visibleChartItems = topProductItems.slice(
    0,
    PRODUCT_CONTRIBUTION_CHART_LIMIT,
  );
  const hiddenChartItems = topProductItems.slice(PRODUCT_CONTRIBUTION_CHART_LIMIT);
  const serverOthers = topProductsQuery.data?.others;
  // Fallback when API does not provide `others`: aggregate remaining hidden items.
  const fallbackOthersValue = hiddenChartItems.reduce(
    (sum, item) => sum + Number(item.value ?? 0),
    0,
  );
  const fallbackOthersPercentage = hiddenChartItems.reduce(
    (sum, item) => sum + Number(item.percentage ?? 0),
    0,
  );
  const othersValue = serverOthers
    ? Number(serverOthers.value ?? 0)
    : fallbackOthersValue;
  const othersPercentage = serverOthers
    ? Number(serverOthers.percentage ?? 0)
    : fallbackOthersPercentage;
  const hasOthersBucket = Boolean(serverOthers) || hiddenChartItems.length > 0;

  // Build final chart data: visible top products + optional "Others" bucket.
  const chartItems = hasOthersBucket
    ? [
        ...visibleChartItems,
        {
          productCode: serverOthers?.productCode ?? "others",
          productName: serverOthers?.productName ?? "Others",
          value: othersValue,
          percentage: othersPercentage,
        },
      ]
    : visibleChartItems;
  const chartLabels = chartItems.map((item) => item.productName ?? "-");
  const chartPercentages = chartItems.map((item) => Number(item.percentage ?? 0));

  const topLabels = (topProductsQuery.data?.items ?? []).map(
    (item) => item.productName ?? "-",
  );
  const topValues = (topProductsQuery.data?.items ?? []).map((item) =>
    Number(item.value ?? 0),
  );

  const stats = [
    {
      label: "Total Products Ordered",
      value: summaryQuery.data?.totalProductsOrdered ?? 0,
      icon: <BoxIcon className="text-4xl text-primary" />,
    },
    {
      label: "Top Product by M2",
      value: summaryQuery.data?.topProductByM2?.productName ?? "-",
      icon: <MedalIcon className="text-4xl text-primary" />,
    },
    {
      label: "Top Product by Pieces",
      value: summaryQuery.data?.topProductByPieces?.productName ?? "-",
      icon: <PiecesIcon className="text-4xl text-primary" />,
    },
  ];

  const columns: TableProps<V1ReportsProductContributionListGet200ResponseDataRecordsInner>["columns"] =
    [
      {
        title: "ITEM CODE",
        dataIndex: "itemCode",
        key: "itemCode",
        width: 150,
        sorter: (a, b) => (a.itemCode ?? "").localeCompare(b.itemCode ?? ""),
        sortDirections: ["ascend", "descend"],
        render: (value?: string) => (
          <span className="font-medium text-primary">{value ?? "-"}</span>
        ),
      },
      {
        title: "PRODUCT NAME",
        dataIndex: "productName",
        key: "productName",
        width: 250,
        sorter: (a, b) =>
          (a.productName ?? "").localeCompare(b.productName ?? ""),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL ORDERS",
        dataIndex: "totalOrders",
        key: "totalOrders",
        width: 130,
        align: "center",
        sorter: (a, b) => Number(a.totalOrders ?? 0) - Number(b.totalOrders ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL M2",
        dataIndex: "totalM2",
        key: "totalM2",
        width: 130,
        align: "center",
        sorter: (a, b) => Number(a.totalM2 ?? 0) - Number(b.totalM2 ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL PIECES",
        dataIndex: "totalPieces",
        key: "totalPieces",
        width: 130,
        align: "center",
        sorter: (a, b) => Number(a.totalPieces ?? 0) - Number(b.totalPieces ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "% CONTRIBUTION",
        dataIndex: "contributionPercentage",
        key: "contributionPercentage",
        width: 160,
        align: "center",
        sorter: (a, b) =>
          Number(a.contributionPercentage ?? 0) -
          Number(b.contributionPercentage ?? 0),
        sortDirections: ["ascend", "descend"],
        render: (value?: number) => `${Number(value ?? 0).toFixed(2)}%`,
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
        <Col xs={24} lg={24}>
          <Segmented
            size="middle"
            value={metric}
            onChange={(value) =>
              updateSearchParam("metric", value as ContributionMetric)
            }
            options={[
              { label: "M2", value: "m2" },
              { label: "Pieces", value: "pieces" },
            ]}
          />
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="Product Contribution"
            bordered={false}
            className="h-full"
            bodyStyle={{ overflow: "visible" }}
          >
            <DoughnutContributionChart
              labels={chartLabels}
              data={chartPercentages}
              centerText="100%"
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Top 10 Products" bordered={false} className="h-full">
            <BarChart
              labels={topLabels}
              data={topValues}
              yMax={Math.max(...topValues, 1)}
              horizontal
              height={220}
              maintainAspectRatio={false}
            />
          </Card>
        </Col>
      </Row>

      <Table<V1ReportsProductContributionListGet200ResponseDataRecordsInner>
        rowKey={(record) => record.itemCode ?? record.productName ?? "-"}
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.data ?? []}
        pagination={{
          total: listQuery.data?.total,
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
        scroll={{ x: 1100 }}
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

export default ProductContributionList;

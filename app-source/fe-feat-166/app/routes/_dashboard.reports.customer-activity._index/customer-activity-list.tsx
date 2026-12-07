import { useQuery } from "@tanstack/react-query";
import {
  Card,
  Col,
  Empty,
  Row,
  Segmented,
  Select,
  Table,
  Tag,
  type TableProps,
} from "antd";
import dayjs from "dayjs";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import AvgIcon from "~/assets/avg-icon";
import MedalIcon from "~/assets/medal-icon";
import PeopleIcon from "~/assets/people-icon";
import BarChart from "~/components/bar-chart";
import LineChart from "~/components/line-chart";
import Loading from "~/components/loading";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1OrdersGet200ResponseDataRecordsInnerStatusEnum,
  V1ReportsCustomerActivityListGet200ResponseDataRecordsInner,
} from "~/sdk";
import TotalCard from "./partials/total-card";

const DEFAULT_DATE_FROM = dayjs().subtract(30, "day").format("YYYY-MM-DD");
const DEFAULT_DATE_TO = dayjs().format("YYYY-MM-DD");

type TopCustomerMetric = "m2" | "pieces";

interface SelectCustomerFieldProps {
  value?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value?: string) => void;
}

function SelectCustomerField({
  value,
  disabled = false,
  className,
  onChange,
}: SelectCustomerFieldProps) {
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.customers.dropdown({ search }),
  );

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  return (
    <Select<string>
      placeholder="Select Customer"
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      className={className}
      allowClear
      loading={isPending || isFetching}
      filterOption={false}
      showSearch
      onSearch={(keyword) => updateSearch(keyword)}
      notFoundContent={isPending ? <Loading /> : <Empty />}
      disabled={disabled}
      options={(data ?? [])
        .filter((customer) => Boolean(customer.id))
        .map((customer) => ({
          label: `${customer.name} - ${customer.company}`,
          value: customer.id as string,
        }))}
    />
  );
}

const CustomerActivityList = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [metric, setMetric] = useState<TopCustomerMetric>("m2");

  const dateRange = searchParams.get("dateRange")?.split(",") ?? [];
  const dateFrom = dateRange[0] ?? DEFAULT_DATE_FROM;
  const dateTo = dateRange[1] ?? DEFAULT_DATE_TO;
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");
  const status =
    (searchParams.get(
      "status",
    ) as V1OrdersGet200ResponseDataRecordsInnerStatusEnum | null) ?? undefined;
  const productMasterId = searchParams.get("product") ?? undefined;
  const customerId = searchParams.get("customer") ?? undefined;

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
    queries.reports.customerActivitySummary({
      dateFrom,
      dateTo,
      status,
      productMasterId,
    }),
  );

  const listQuery = useQuery(
    queries.reports.customerActivityList({
      dateFrom,
      dateTo,
      page,
      pageSize,
      status,
      productMasterId,
    }),
  );

  const topCustomersQuery = useQuery(
    queries.reports.customerActivityTopCustomers({
      dateFrom,
      dateTo,
      metric,
      limit: 10,
      status,
      productMasterId,
    }),
  );

  const trendQuery = useQuery(
    queries.reports.customerActivityTrend({
      dateFrom,
      dateTo,
      customerId,
      status,
      productMasterId,
    }),
  );

  const topCustomerLabels = (topCustomersQuery.data ?? []).map(
    (customer) => customer.company ?? customer.name ?? "-",
  );
  const topCustomerValues = (topCustomersQuery.data ?? []).map((customer) =>
    Number(customer.value ?? 0),
  );

  const monthlyTrendLabels = (trendQuery.data ?? []).map((item) =>
    dayjs(`${item.year}-${String(item.month).padStart(2, "0")}-01`).format(
      "MMM YY",
    ),
  );
  const monthlyTrendData = (trendQuery.data ?? []).map((item) =>
    Number(item.value ?? 0),
  );

  const stats = [
    {
      label: "Total Active Customers",
      value: summaryQuery.data?.totalActiveCustomers ?? 0,
      icon: <PeopleIcon className="text-4xl text-primary" />,
    },
    {
      label: "Top Customer by M2",
      value:
        summaryQuery.data?.topCustomerByM2?.company ??
        summaryQuery.data?.topCustomerByM2?.name ??
        "-",
      icon: <MedalIcon className="text-4xl text-primary" />,
    },
    {
      label: "Avg Orders/Customer",
      value: Number(summaryQuery.data?.avgOrdersPerCustomer ?? 0).toFixed(2),
      icon: <AvgIcon className="text-4xl text-primary" />,
    },
  ];

  const columns: TableProps<V1ReportsCustomerActivityListGet200ResponseDataRecordsInner>["columns"] =
    [
      {
        title: "CUSTOMER NAME",
        dataIndex: "name",
        width: 180,
        sorter: (a, b) => (a.name ?? "").localeCompare(b.name ?? ""),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "COMPANY",
        dataIndex: "company",
        width: 180,
        sorter: (a, b) => (a.company ?? "").localeCompare(b.company ?? ""),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL ORDERS",
        dataIndex: "totalOrders",
        width: 150,
        align: "right",
        sorter: (a, b) => Number(a.totalOrders ?? 0) - Number(b.totalOrders ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL M2",
        dataIndex: "totalM2",
        width: 150,
        align: "right",
        sorter: (a, b) => Number(a.totalM2 ?? 0) - Number(b.totalM2 ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "TOTAL PIECES",
        dataIndex: "totalPieces",
        width: 180,
        align: "right",
        sorter: (a, b) => Number(a.totalPieces ?? 0) - Number(b.totalPieces ?? 0),
        sortDirections: ["ascend", "descend"],
      },
      {
        title: "LAST ORDER DATE",
        dataIndex: "lastOrderDate",
        width: 160,
        sorter: (a, b) =>
          dayjs(a.lastOrderDate ?? 0).valueOf() -
          dayjs(b.lastOrderDate ?? 0).valueOf(),
        sortDirections: ["ascend", "descend"],
        render: (value?: string | null) =>
          value ? dayjs(value).format("DD MMM YYYY") : "-",
      },
      {
        title: "ACTIVITY STATUS",
        dataIndex: "activityStatus",
        width: 180,
        sorter: (a, b) =>
          (a.activityStatus ?? "").localeCompare(b.activityStatus ?? ""),
        sortDirections: ["ascend", "descend"],
        render: (value?: string) => (
          <Tag color={value === "ACTIVE" ? "green" : "orange"}>
            {value ? capitalize(value) : "-"}
          </Tag>
        ),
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
            title="Top 10 Customer"
            extra={
              <Segmented
                size="small"
                value={metric}
                onChange={(value) => setMetric(value as TopCustomerMetric)}
                options={[
                  { label: "M2", value: "m2" },
                  { label: "Pieces", value: "pieces" },
                ]}
              />
            }
            bordered={false}
            className="h-full"
          >
            <BarChart
              labels={topCustomerLabels}
              data={topCustomerValues}
              yMax={Math.max(...topCustomerValues, 1)}
              horizontal
              height={220}
              maintainAspectRatio={false}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="Monthly Order Trend"
            extra={
              <SelectCustomerField
                value={customerId}
                onChange={(value) => updateSearchParam("customer", value)}
                className="w-56"
              />
            }
            bordered={false}
            className="h-full"
          >
            {customerId ? (
              <LineChart
                labels={monthlyTrendLabels}
                data={monthlyTrendData}
                yMax={Math.max(...monthlyTrendData, 1)}
                yStep={1}
                height={150}
              />
            ) : (
              <div className="py-10">
                <Empty description="Select customer to see trend" />
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <Table<V1ReportsCustomerActivityListGet200ResponseDataRecordsInner>
        rowKey={(record) => record.id ?? `${record.company}-${record.name}`}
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
            <h2 className="text-lg font-semibold">Customer Activity</h2>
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

export default CustomerActivityList;

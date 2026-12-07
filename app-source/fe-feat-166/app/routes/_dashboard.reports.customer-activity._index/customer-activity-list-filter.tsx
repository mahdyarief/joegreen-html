import { useQuery } from "@tanstack/react-query";
import { Col, DatePicker, Empty, Form, Row, Select } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import Loading from "~/components/loading";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import { V1OrdersGet200ResponseDataRecordsInnerStatusEnum } from "~/sdk";

const { RangePicker } = DatePicker;

const ORDER_STATUS_OPTIONS = Object.values(
  V1OrdersGet200ResponseDataRecordsInnerStatusEnum,
);
const DEFAULT_DATE_FROM = dayjs().subtract(30, "day").format("YYYY-MM-DD");
const DEFAULT_DATE_TO = dayjs().format("YYYY-MM-DD");

interface SelectCustomerFieldProps {
  value?: string;
  onChange: (value?: string) => void;
}

function SelectCustomerField({ value, onChange }: SelectCustomerFieldProps) {
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.customers.dropdown({ search }),
  );

  const updateSearch = useDebouncedCallback((keyword: string) => {
    setSearch(keyword);
  }, 500);

  return (
    <Select<string>
      placeholder="Select Customer"
      allowClear
      size="large"
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      loading={isPending || isFetching}
      filterOption={false}
      showSearch
      onSearch={(keyword) => updateSearch(keyword)}
      notFoundContent={isPending ? <Loading /> : <Empty />}
      options={(data ?? [])
        .filter((item) => Boolean(item.id))
        .map((item) => ({
          label: `${item.name} - ${item.company}`,
          value: item.id as string,
        }))}
    />
  );
}

interface SelectProductFieldProps {
  value?: string;
  onChange: (value?: string) => void;
}

function SelectProductField({ value, onChange }: SelectProductFieldProps) {
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.products.dropdown({ search, category: "PANEL" }),
  );

  const updateSearch = useDebouncedCallback((keyword: string) => {
    setSearch(keyword);
  }, 500);

  return (
    <Select<string>
      placeholder="Select Product"
      allowClear
      size="large"
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      loading={isPending || isFetching}
      filterOption={false}
      showSearch
      onSearch={(keyword) => updateSearch(keyword)}
      notFoundContent={isPending ? <Loading /> : <Empty />}
      options={(data ?? [])
        .filter((item) => Boolean(item.id))
        .map((item) => ({
          label: `${item.code} - ${item.name}`,
          value: item.id as string,
        }))}
    />
  );
}

const CustomerActivityListFilter = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [form] = Form.useForm();

  const dateRange = searchParams.get("dateRange")?.split(",") ?? [];
  const resolvedDateRange =
    dateRange.length === 2 ? dateRange : [DEFAULT_DATE_FROM, DEFAULT_DATE_TO];
  const customer = searchParams.get("customer") ?? undefined;
  const product = searchParams.get("product") ?? undefined;
  const status = searchParams.get("status") ?? undefined;

  const handleFilterChange = (field: string, value?: string | null) => {
    const params = new URLSearchParams(searchParams);

    if (value) {
      params.set(field, value);
    } else {
      params.delete(field);
    }

    params.set("page", "1");
    setSearchParams(params);
  };

  useEffect(() => {
    form.setFieldsValue({
      dateRange: [dayjs(resolvedDateRange[0]), dayjs(resolvedDateRange[1])],
    });
  }, [form, resolvedDateRange]);

  return (
    <div className="section pt-6 border-b bg-white space-y-5">
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          customer,
          product,
          status,
          dateRange: [dayjs(resolvedDateRange[0]), dayjs(resolvedDateRange[1])],
        }}
      >
        <Row gutter={24}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="customer" label="Customer">
              <SelectCustomerField
                value={customer}
                onChange={(value) => handleFilterChange("customer", value)}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Form.Item name="product" label="Product">
              <SelectProductField
                value={product}
                onChange={(value) => handleFilterChange("product", value)}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Form.Item name="status" label="Order Status">
              <Select
                placeholder="Select Status"
                allowClear
                size="large"
                defaultValue={status}
                onChange={(value) => handleFilterChange("status", value)}
                options={ORDER_STATUS_OPTIONS.map((value) => ({
                  label: capitalize(value),
                  value,
                }))}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Form.Item name="dateRange" label="Date Range">
              <RangePicker
                size="small"
                style={{ width: "100%", marginTop: 2 }}
                allowClear
                onChange={(values) => {
                  const formatted =
                    values && values.length === 2
                      ? `${values[0]?.format("YYYY-MM-DD")},${values[1]?.format("YYYY-MM-DD")}`
                      : undefined;
                  handleFilterChange("dateRange", formatted);
                }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );
};

export default CustomerActivityListFilter;

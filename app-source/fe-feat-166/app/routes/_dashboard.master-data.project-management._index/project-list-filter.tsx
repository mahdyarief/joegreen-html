import { useQuery } from "@tanstack/react-query";
import { Col, Empty, Form, Input, Row, Segmented, Select } from "antd";
import { useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import SearchIcon from "~/assets/search-icon";
import Loading from "~/components/loading";
import { queries } from "~/queries";
import useMasterDataProjectManagementSearchParams from "~/routes/_dashboard.master-data.project-management._index/hooks/useMasterDataProjectManagementSearchParams";
import { projectBsoStatusOptions } from "./project-bso-status";

const statusOptions = ["All", "Active", "Inactive"];

function SelectCustomerField() {
  const { updateParams } = useMasterDataProjectManagementSearchParams();
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.customers.dropdown({ search }),
  );

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  return (
    <Form.Item name="customer" style={{ marginBottom: 0 }}>
      <Select
        placeholder="Search Customer"
        options={data?.map((customer) => ({
          label: customer.company,
          value: `${customer.company}__${customer.id}`,
        }))}
        labelInValue
        suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
        filterOption={false}
        loading={isPending || isFetching}
        onSearch={(value) => updateSearch(value)}
        allowClear
        showSearch
        notFoundContent={isPending ? <Loading /> : <Empty />}
        onChange={(option) => {
          updateParams("customer", option?.value);
          setSearch("");
        }}
      />
    </Form.Item>
  );
}

const ProjectListFilter = () => {
  const { params, updateParams } = useMasterDataProjectManagementSearchParams();
  const { keyword, status, bsoStatus, customer } = params;

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("keyword", value || undefined);
  }, 500);

  return (
    <div className="section py-4 border-b bg-white grid gap-y-5">
      <Segmented
        options={statusOptions.map((option) => ({
          label: option,
          value: option.toUpperCase(),
        }))}
        defaultValue={status}
        onChange={(value) => updateParams("status", value, { replace: true })}
      />
      <Form variant="filled" initialValues={{ keyword, customer, bsoStatus }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={24} md={12} lg={12}>
            <Form.Item name="keyword" style={{ marginBottom: 0 }}>
              <Input
                size="middle"
                placeholder="Search project name or code"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                defaultValue={keyword}
                onChange={(e) => updateKeyword(e.target.value)}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={24} md={6} lg={6}>
            <Form.Item name="bsoStatus" style={{ marginBottom: 0 }}>
              <Select
                placeholder="BSO Status"
                options={[...projectBsoStatusOptions]}
                suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
                onChange={(value) => {
                  updateParams("bsoStatus", value, { replace: true });
                }}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={24} md={6} lg={6}>
            <SelectCustomerField />
          </Col>
        </Row>
      </Form>
    </div>
  );
};

export default ProjectListFilter;

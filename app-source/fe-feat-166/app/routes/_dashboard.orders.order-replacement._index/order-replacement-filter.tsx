import { Form, Input, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownIcon from "~/assets/arrow-down";
import SearchIcon from "~/assets/search-icon";
import { capitalize } from "~/lib/utils";
import useOrderReplacementSearchParams from "~/routes/_dashboard.orders.order-replacement._index/hooks/useOrderReplacementSearchParams";

import {
  V1ReplacementClaimsGet200ResponseDataRecordsInnerStatusEnum,
  V1ReplacementClaimsGet200ResponseDataRecordsInnerTypeEnum,
} from "~/sdk";

const OrderReplacementFilter = () => {
  const { params, updateParams } = useOrderReplacementSearchParams();
  const { search, poNumber, status, type, companyName, projectName } = params;

  const updateSearch = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  const updateCompanyName = useDebouncedCallback((value: string) => {
    updateParams("companyName", value || undefined);
  }, 500);

  const updateProjectName = useDebouncedCallback((value: string) => {
    updateParams("projectName", value || undefined);
  }, 500);

  const updatePoNumber = useDebouncedCallback((value: string) => {
    updateParams("poNumber", value || undefined);
  }, 500);

  return (
    <div className="section py-5 border-b bg-white">
      <Form
        variant="filled"
        className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4"
        initialValues={{
          status,
          search,
          poNumber,
          type,
          companyName,
          projectName,
        }}
      >
        <Form.Item name="search" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Order ID"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateSearch(e.target.value)}
          />
        </Form.Item>
        <Form.Item name="poNumber" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Customer PO"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updatePoNumber(e.target.value)}
          />
        </Form.Item>
        <Form.Item name="companyName" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Company Name"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateCompanyName(e.target.value)}
          />
        </Form.Item>
        <Form.Item name="projectName" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Project Name"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateProjectName(e.target.value)}
          />
        </Form.Item>
        <Form.Item name="type" style={{ marginBottom: 0 }}>
          <Select
            suffixIcon={<ArrowDownIcon className="size-6" />}
            style={{ width: "100%" }}
            placeholder="All Type"
            options={Object.values(
              V1ReplacementClaimsGet200ResponseDataRecordsInnerTypeEnum,
            ).map((type) => ({
              label: capitalize(type),
              value: type,
            }))}
            onChange={(value) => updateParams("type", value)}
            allowClear
          />
        </Form.Item>
        <Form.Item name="status" style={{ marginBottom: 0 }}>
          <Select
            suffixIcon={<ArrowDownIcon className="size-6" />}
            style={{ width: "100%" }}
            placeholder="All Status"
            options={Object.values(
              V1ReplacementClaimsGet200ResponseDataRecordsInnerStatusEnum,
            ).map((status) => ({
              label: capitalize(status),
              value: status,
            }))}
            onChange={(value) => updateParams("status", value)}
            allowClear
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default OrderReplacementFilter;

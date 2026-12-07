import { Form, Input, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownIcon from "~/assets/arrow-down";
import SearchIcon from "~/assets/search-icon";
import { capitalize } from "~/lib/utils";
import useOrderListSearchParams from "~/routes/_dashboard.orders.order-list-and-tracking._index/hooks/useOrderListSearchParams";
import {
  V1OrdersGet200ResponseDataRecordsInnerFulfillmentMethodEnum,
  V1OrdersGet200ResponseDataRecordsInnerStatusEnum,
} from "~/sdk";

const OrderFilter = () => {
  const { params, updateParams } = useOrderListSearchParams();
  const { search, status, orderType, companyName, projectName } = params;

  const updateSearch = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  const updateCompanyName = useDebouncedCallback((value: string) => {
    updateParams("companyName", value || undefined);
  }, 500);

  const updateProjectName = useDebouncedCallback((value: string) => {
    updateParams("projectName", value || undefined);
  }, 500);

  return (
    <div className="section py-3 border-b bg-white">
      <Form
        variant="filled"
        className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-5 gap-4"
        initialValues={{
          status,
          search,
          orderType,
          companyName,
          projectName,
        }}
      >
        <Form.Item name="search" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Order ID or PO Number"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateSearch(e.target.value)}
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
        <Form.Item name="orderType" style={{ marginBottom: 0 }}>
          <Select
            suffixIcon={<ArrowDownIcon className="size-6" />}
            style={{ width: "100%" }}
            placeholder="All Order Type"
            options={[
              ...Object.values(
                V1OrdersGet200ResponseDataRecordsInnerFulfillmentMethodEnum,
              ).map((status) => ({
                label: capitalize(status),
                value: status,
              })),
            ]}
            onChange={(value) => updateParams("orderType", value)}
            allowClear
          />
        </Form.Item>
        <Form.Item name="status" style={{ marginBottom: 0 }}>
          <Select
            suffixIcon={<ArrowDownIcon className="size-6" />}
            placeholder="Order Status"
            style={{ width: "100%" }}
            options={[
              ...Object.values(V1OrdersGet200ResponseDataRecordsInnerStatusEnum)
                .filter((status) => {
                  if (status === "delivered") return false;
                  if (status === "on_delivery") return false;
                  return true;
                })
                .map((status) => ({
                  label:
                    status === "order_sent"
                      ? "Incoming Order"
                      : capitalize(status),
                  value: status,
                })),
            ]}
            onChange={(value) => updateParams("status", value)}
            allowClear
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default OrderFilter;

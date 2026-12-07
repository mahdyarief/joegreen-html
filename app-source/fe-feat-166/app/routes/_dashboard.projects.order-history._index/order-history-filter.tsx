import { Form, Input, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownIcon from "~/assets/arrow-down";
import SearchIcon from "~/assets/search-icon";
import { capitalize } from "~/lib/utils";
import useOrderHistorySearchParams from "~/routes/_dashboard.projects.order-history._index/hooks/useOrderHistorySearchParams";
import {
  V1OrdersGet200ResponseDataRecordsInnerFulfillmentMethodEnum,
  V1OrdersGet200ResponseDataRecordsInnerStatusEnum,
} from "~/sdk";

const OrderHistoryFilter = () => {
  const { params, updateParams } = useOrderHistorySearchParams();
  const { search, status, orderType } = params;

  const updateSearch = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  return (
    <div className="section py-3 border-b bg-white">
      <Form
        variant="filled"
        initialValues={{
          status,
          search,
          orderType,
        }}
        className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4"
      >
        <Form.Item name="search" style={{ marginBottom: 0 }}>
          <Input
            placeholder="Search Order ID or PO Number"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateSearch(e.target.value)}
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
            style={{ width: "100%" }}
            placeholder="All Order Status"
            options={[
              ...Object.values(V1OrdersGet200ResponseDataRecordsInnerStatusEnum)
                .filter((status) => {
                  if (status === "delivered") return false;
                  if (status === "on_delivery") return false;
                  return true;
                })
                .map((status) => ({
                  label: capitalize(status),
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

export default OrderHistoryFilter;

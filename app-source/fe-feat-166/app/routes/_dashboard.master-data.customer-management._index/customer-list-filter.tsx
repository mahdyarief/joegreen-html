import { Form, Input, Segmented } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import useMasterDataCustomerSearchParams from "~/routes/_dashboard.master-data.customer-management._index/hooks/useMasterDataCustomerManagementSearchParams";

const statusOptions = ["All", "Active", "Inactive"];

const CustomerListFilter = () => {
  const { params, updateParams } = useMasterDataCustomerSearchParams();
  const { search, status } = params;

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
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
      <Form
        variant="filled"
        initialValues={{
          search,
        }}
      >
        <Form.Item name="search" style={{ marginBottom: 0 }}>
          <Input
            size="middle"
            placeholder="Search Customer"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateKeyword(e.target.value)}
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default CustomerListFilter;

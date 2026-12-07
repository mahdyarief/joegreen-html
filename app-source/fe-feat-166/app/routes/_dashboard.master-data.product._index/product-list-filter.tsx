import { Form, Input, Segmented, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import useMasterDataProductSearchParams from "~/routes/_dashboard.master-data.product._index/hooks/useMasterDataProductSearchParams";

const statusOptions = ["All", "Published", "Draft", "Inactive"];

const categoryOptions = [
  { label: "All Category", value: "ALL" },
  { label: "Panel", value: "PANEL" },
  { label: "Accessory", value: "ACCESSORY" },
];

const ProductFilter = () => {
  const { params, updateParams } = useMasterDataProductSearchParams();
  const { category, search, status } = params;

  const updateSearch = useDebouncedCallback((value: string) => {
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
        className="flex items-center gap-4"
        initialValues={{
          search,
          category,
        }}
      >
        <Form.Item style={{ marginBottom: 0, flex: 1 }} name="search">
          <Input
            placeholder="Search code, name, dimension"
            prefix={<SearchIcon />}
            allowClear
            onChange={(e) => updateSearch(e.target.value)}
          />
        </Form.Item>
        <Form.Item style={{ marginBottom: 0 }} name="category">
          <Select
            placeholder="Select category"
            options={categoryOptions}
            allowClear
            className="w-[200px]!"
            onChange={(value) => updateParams("category", value)}
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default ProductFilter;

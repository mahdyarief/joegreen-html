import { Form, Input, Segmented, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import SearchIcon from "~/assets/search-icon";
import { capitalize } from "~/lib/utils";
import useMasterDataTruckSearchParams from "~/routes/_dashboard.master-data.truck._index/hooks/useMasterDataTruckSearchParams";
import { V1TrucksPostRequestSizeEnum } from "~/sdk";

const statusOptions = ["All", "Active", "Inactive"];

const TruckListFilter = () => {
  const { params, updateParams } = useMasterDataTruckSearchParams();
  const { status, size } = params;

  return (
    <div className="section py-5 border-b bg-white space-y-5">
      <div>
        <Segmented
          options={statusOptions.map((option) => ({
            label: option,
            value: option.toUpperCase(),
          }))}
          defaultValue={status}
          onChange={(value) => updateParams("status", value, { replace: true })}
        />
      </div>
      <Form
        variant="filled"
        initialValues={{
          size,
        }}
        className="flex items-center gap-4"
      >
        <Form.Item name="size" style={{ marginBottom: 0 }}>
          <Select
            placeholder="Select Size"
            options={[
              { label: "All Size", value: "ALL" },
              ...Object.values(V1TrucksPostRequestSizeEnum).map((size) => ({
                label: capitalize(size),
                value: size,
              })),
            ]}
            className="w-[210px]!"
            onChange={(value) => updateParams("size", value)}
            suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            allowClear
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default TruckListFilter;

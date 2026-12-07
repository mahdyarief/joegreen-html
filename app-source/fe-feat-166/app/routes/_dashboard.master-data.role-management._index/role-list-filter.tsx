import { Form, Input, Segmented } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import useMasterDataRoleManagementSearchParams from "./hooks/useMasterDataRoleManagementSearchParams";

const roleTypeOptions = ["All", "Internal", "External"];

const RoleListFilter = () => {
  const { params, updateParams } = useMasterDataRoleManagementSearchParams();
  const { search, roleType } = params;

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  return (
    <div className="section py-5 border-b bg-white space-y-5">
      <div>
        <Segmented
          options={roleTypeOptions.map((option) => ({
            label: option,
            value: option.toUpperCase(),
          }))}
          defaultValue={roleType}
          onChange={(value) =>
            updateParams("roleType", value === "ALL" ? "" : value, {
              replace: true,
            })
          }
        />
      </div>
      <Form
        variant="filled"
        initialValues={{ search }}
        className="flex items-center gap-4"
      >
        <Form.Item name="search" style={{ marginBottom: 0, flex: 1 }}>
          <Input
            size="middle"
            placeholder="Search Role"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateKeyword(e.target.value)}
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default RoleListFilter;

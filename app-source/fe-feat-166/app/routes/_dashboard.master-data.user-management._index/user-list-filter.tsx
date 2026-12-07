import { useQuery } from "@tanstack/react-query";
import { Form, Input, Segmented, Select } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import { queries } from "~/queries";
import useMasterDataUserManagementSearchParams from "./hooks/useMasterDataUserManagementSearchParams";

const statusOptions = ["All", "Active", "Inactive"];

const UserListFilter = () => {
  const { params, updateParams } = useMasterDataUserManagementSearchParams();
  const { search, status, roleId } = params;

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  const queryRoles = useQuery(
    queries.roles.list({ roleType: "INTERNAL", page: 1, pageSize: 100 }),
  );

  return (
    <div className="section py-4 border-b bg-white grid gap-y-5">
      <Segmented
        options={statusOptions.map((option) => ({
          label: option,
          value: option.toUpperCase(),
        }))}
        defaultValue={status}
        onChange={(value) =>
          updateParams("status", value ?? undefined, { replace: true })
        }
      />
      <Form
        variant="filled"
        initialValues={{ search, roleId }}
        className="flex gap-4"
      >
        <Form.Item name="search" style={{ marginBottom: 0, flex: 1 }}>
          <Input
            size="middle"
            placeholder="Search User"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => updateKeyword(e.target.value)}
          />
        </Form.Item>
        <Form.Item name="roleId" style={{ marginBottom: 0 }}>
          <Select
            variant="filled"
            onChange={(value) => updateParams("roleId", value)}
            style={{ width: "100%", minWidth: 200 }}
            placeholder="All Roles"
            allowClear
            options={queryRoles?.data?.data.map((role) => ({
              label: role.name,
              value: role.id,
            }))}
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default UserListFilter;

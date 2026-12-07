import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import RoleList from "~/routes/_dashboard.master-data.role-management._index/role-list";
import RoleListFilter from "~/routes/_dashboard.master-data.role-management._index/role-list-filter";

const MasterDataRoleManagementPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta
        title="Role Management"
        description="Manage user roles and permissions"
      />
      <PageTitle
        title="Role Management"
        description="Manage user roles and permissions"
        action={
          <Can permission="master_data.role.create">
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              onClick={() => navigate(href("/master-data/role-management/add"))}
              variant="solid"
              color="default"
            >
              Add New Role
            </Button>
          </Can>
        }
      />
      <RoleListFilter />
      <RoleList />
    </>
  );
};

export default withPermission(
  MasterDataRoleManagementPage,
  "master_data.role.read",
);

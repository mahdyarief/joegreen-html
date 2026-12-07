import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import UserList from "~/routes/_dashboard.master-data.user-management._index/user-list";
import UserListFilter from "~/routes/_dashboard.master-data.user-management._index/user-list-filter";

const MasterDataUserManagementPage = () => {
  const navigate = useNavigate();
  return (
    <>
      <Meta
        title="User Management"
        description="Control access, roles, and permissions to keep your system secure."
      />
      <PageTitle
        title="User Management"
        description="Control access, roles, and permissions to keep your system secure."
        action={
          <Can permission="master_data.account.create">
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              onClick={() => navigate(href("/master-data/user-management/add"))}
              variant="solid"
              color="default"
            >
              Add New User
            </Button>
          </Can>
        }
      />
      <UserListFilter />
      <UserList />
    </>
  );
};

export default withPermission(
  MasterDataUserManagementPage,
  "master_data.account.read",
);

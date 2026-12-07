import { Segmented } from "antd";
import { usePermission } from "~/lib/permission";
import useCustomerManagementTabs from "~/routes/_dashboard.master-data.customer-management.$id._index/hooks/useCustomerManagementTabs";

const CustomerManagementDetailFilter = ({
  totalProject,
  totalUser,
}: {
  totalProject: number;
  totalUser: number;
}) => {
  const { has } = usePermission();

  const { currentTab, setTab, customerDetailTabs } =
    useCustomerManagementTabs();

  return (
    <div className="section py-5 border-b bg-white space-y-5">
      <Segmented
        options={[
          {
            label: "Overview",
            value: customerDetailTabs.Overview,
          },
          ...(has("master_data.customer.read_projects")
            ? [
                {
                  label: `Projects (${totalProject.toLocaleString()})`,
                  value: customerDetailTabs.Projects,
                },
              ]
            : []),
          ...(has("master_data.customer.read_users")
            ? [
                {
                  label: `Customer Users (${totalUser.toLocaleString()})`,
                  value: customerDetailTabs.Users,
                },
              ]
            : []),
        ]}
        value={currentTab}
        onChange={setTab}
      />
    </div>
  );
};

export default CustomerManagementDetailFilter;

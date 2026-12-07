import { Segmented } from "antd";
import { useSearchParams } from "react-router";
import { usePermission } from "~/lib/permission";

const ProjectManagementDetailFilter = ({
  totalUsers = 0,
  totalProducts = 0,
}: {
  totalUsers: number;
  totalProducts: number;
}) => {
  const { has } = usePermission();

  const [searchParams, setSearchParams] = useSearchParams();
  const currentStatus = searchParams.get("tab") || "overview";

  const handleStatusChange = (value: string) => {
    const newParams = new URLSearchParams();
    if (value === "Overview") {
      newParams.delete("tab");
    } else {
      newParams.set("tab", value);
    }
    setSearchParams(newParams, { replace: true });
  };

  return (
    <div className="section py-5 border-b bg-white space-y-5">
      <Segmented
        options={[
          { label: "Overview", value: "overview" },
          ...(has("master_data.project.read_customer_users")
            ? [
                {
                  label: `Customer Users (${totalUsers})`,
                  value: "customer-users",
                },
              ]
            : []),
          ...(has("master_data.project.read_allowed_product")
            ? [
                {
                  label: `Allowed Products (${totalProducts})`,
                  value: "allowed-products",
                },
              ]
            : []),
        ]}
        value={currentStatus}
        onChange={handleStatusChange}
      />
    </div>
  );
};

export default ProjectManagementDetailFilter;

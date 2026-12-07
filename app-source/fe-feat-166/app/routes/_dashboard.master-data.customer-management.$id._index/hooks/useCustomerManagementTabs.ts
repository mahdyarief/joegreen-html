import { useSearchParams } from "react-router";

const customerDetailTabs = {
  Overview: "Overview",
  Projects: "Projects",
  Users: "Users",
} as const;

type CustomerDetailTabs =
  (typeof customerDetailTabs)[keyof typeof customerDetailTabs];

const useCustomerManagementTabs = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab =
    (searchParams.get("tab") as unknown as CustomerDetailTabs) || "Overview";

  const setTab = (value: CustomerDetailTabs) => {
    const newParams = new URLSearchParams();
    if (value === "Overview") {
      newParams.delete("tab");
    } else {
      newParams.set("tab", value);
    }
    setSearchParams(newParams, { replace: true });
  };
  return {
    currentTab,
    setTab,
    customerDetailTabs,
  };
};

export default useCustomerManagementTabs;

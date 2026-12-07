import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import CustomerActivityList from "./customer-activity-list";
import CustomerActivityListFilter from "./customer-activity-list-filter";
import { withPermission } from "~/lib/permission";

const CustomerActivityPage = () => {
  return (
    <div>
      <Meta
        title="Customer Activity"
        description="Analyze customer activity and identify active vs at-risk customers."
      />

      <PageTitle
        title="Customer Activity"
        description="Analyze customer activity and identify active vs at-risk customers."
      />

      <CustomerActivityListFilter />

      <CustomerActivityList />
    </div>
  );
};

export default withPermission(
  CustomerActivityPage,
  "reports.customer_activity.read",
);

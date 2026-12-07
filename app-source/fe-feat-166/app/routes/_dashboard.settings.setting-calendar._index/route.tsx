import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import BlackoutSettingsList from "./blackout-list";
import { withPermission } from "~/lib/permission";

const DeliveryCalendarPage = () => {
  return (
    <div>
      <Meta
        title="Delivery Calendar"
        description="Manage lead time and blackout dates for order deliveries."
      />

      <PageTitle
        title="Delivery Calendar"
        description="Manage lead time and blackout dates for order deliveries."
      />

      <BlackoutSettingsList />
    </div>
  );
};

export default withPermission(
  DeliveryCalendarPage,
  "settings.system_setting.read",
);

import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import IntegrationLogList from "./integration-log-list";

const BcIntegrationLogsPage = () => {
  return (
    <div>
      <Meta
        title="BC Integration Logs"
        description="Monitor sync, import, and push activity between E-Ordering and Business Central."
      />

      <PageTitle
        title="BC Integration Logs"
        description="Monitor sync, import, and push activity between E-Ordering and Business Central."
      />

      <IntegrationLogList />
    </div>
  );
};

export default withPermission(
  BcIntegrationLogsPage,
  "settings.system_setting.manage",
);

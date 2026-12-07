import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import QRList from "./qr-list";
import QRListFilter from "./qr-list-filter";
import { withPermission } from "~/lib/permission";
import { Can } from "~/components/can";

const QRGeneratorPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta
        title="Production Planning"
        description="Manage production plans and bundle progress."
      />
      <PageTitle
        title="Production Planning"
        description="Manage production plans and bundle progress."
        action={
          <div className="flex flex-wrap gap-3">
            {/* Legacy BC pull-sync action is hidden; backend/worker sync remains available. */}
            <Can permission="inventory.qr_batch.create">
              <Button
                size="middle"
                icon={<AddIcon className="size-4" />}
                onClick={() => navigate(href("/inventories/qr-generator/add"))}
                variant="solid"
                color="default"
              >
                Create Production Plan
              </Button>
            </Can>
          </div>
        }
      />
      <QRListFilter />
      <QRList />
    </>
  );
};

export default withPermission(QRGeneratorPage, "inventory.qr_batch.read");

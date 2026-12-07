import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { useSelectedProject } from "~/providers/project-provider";
import OrderHistoryFilter from "~/routes/_dashboard.projects.order-history._index/order-history-filter";
import OrderHistoryList from "~/routes/_dashboard.projects.order-history._index/order-history-list";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";

const OrderHistoryPage = () => {
  const navigate = useNavigate();
  const { activeProject } = useSelectedProject();
  const canCreateOrderForActiveProject = isProjectBsoOrderable(
    activeProject?.bsoStatus,
  );

  return (
    <>
      <Meta
        title="Order History"
        description="View past purchases, track delivery progress, and manage your order records easily."
      />
      <div className="flex flex-col h-full">
        <PageTitle
          title="Order History"
          description="View past purchases, track delivery progress, and manage your order records easily."
          action={
            canCreateOrderForActiveProject ? (
              <Can permission="order.order.create">
                <Button
                  size="middle"
                  icon={<AddIcon className="size-4" />}
                  onClick={() => navigate(href("/projects/create-order"))}
                  variant="solid"
                  color="default"
                >
                  Create Order
                </Button>
              </Can>
            ) : null
          }
        />
        <OrderHistoryFilter />
        <OrderHistoryList />
      </div>
    </>
  );
};

export default withPermission(
  OrderHistoryPage,
  "order.order.read_active_project",
);

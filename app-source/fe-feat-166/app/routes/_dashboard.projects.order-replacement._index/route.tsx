import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { useSelectedProject } from "~/providers/project-provider";
import OrderReplacementFilter from "~/routes/_dashboard.projects.order-replacement._index/order-replacement-filter";
import OrderReplacementList from "~/routes/_dashboard.projects.order-replacement._index/order-replacement-list";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";

const OrderReplacementPage = () => {
  const navigate = useNavigate();
  const { activeProject } = useSelectedProject();
  const canCreateReplacementForActiveProject = isProjectBsoOrderable(
    activeProject?.bsoStatus,
  );

  return (
    <>
      <Meta
        title="Order Replacement"
        description="Submit and manage replacement claims for damaged panels associated with confirmed orders."
      />
      <div className="flex flex-col h-full">
        <PageTitle
          title="Order Replacement"
          description="Submit and manage replacement claims for damaged panels associated with confirmed orders."
          action={
            canCreateReplacementForActiveProject ? (
              <Can permission="order.replacement_claim.create">
                <Button
                  size="middle"
                  icon={<AddIcon className="size-4" />}
                  onClick={() =>
                    navigate(href("/projects/order-replacement/create"))
                  }
                  variant="solid"
                  color="default"
                >
                  Create Replacement Claim
                </Button>
              </Can>
            ) : null
          }
        />
        <OrderReplacementFilter />
        <OrderReplacementList />
      </div>
    </>
  );
};

export default withPermission(
  OrderReplacementPage,
  "order.order.read_active_project",
);

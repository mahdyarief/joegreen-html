import { Button } from "antd";
import { useLocation, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import usePlanningListSearchParams from "./hooks/usePlanningListSearchParams";
import PlanningListFilter from "./planning-list-filter";
import PlanningList from "./planning-list";

function ProductionPlanningListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const controls = usePlanningListSearchParams();

  return <>
    <Meta title="Production Planning" description="Manage production plans and track bundle progress." />
    <PageTitle title="Production Planning" description="Manage production plans and track bundle progress." action={
      <Can permission="inventory.production_planning.create">
        <Button size="middle" variant="solid" color="default" icon={<AddIcon className="size-4" />} onClick={() => navigate("/inventories/production-planning/add", { state: { planningListSearch: location.search } })}>
          Create Production Planning
        </Button>
      </Can>
    } />
    <PlanningListFilter params={controls.params} updateFilters={controls.updateFilters} />
    <PlanningList {...controls} />
  </>;
}

export default withPermission(ProductionPlanningListPage, "inventory.production_planning.read");

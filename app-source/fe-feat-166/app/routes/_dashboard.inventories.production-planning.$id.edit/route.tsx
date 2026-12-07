import { Alert } from "antd";
import { useParams } from "react-router";
import { withPermission } from "~/lib/permission";
import { RealProductionPlanningForm } from "../_dashboard.inventories.production-planning.add/route";

function EditProductionPlanningPage() {
  const { id = "" } = useParams();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return <div className="section py-6"><Alert type="error" showIcon message="Invalid Draft link." /></div>;
  return <RealProductionPlanningForm key={id} editId={id} />;
}

export default withPermission(EditProductionPlanningPage, "inventory.production_planning.update");

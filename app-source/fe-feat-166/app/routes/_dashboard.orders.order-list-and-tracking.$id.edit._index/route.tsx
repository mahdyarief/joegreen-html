import { withPermission } from "~/lib/permission";
import EditOrderPage from "~/routes/_dashboard.projects.order-history.$id.edit._index/edit-order-page";

export default withPermission(
  EditOrderPage,
  "order.order.update_any",
  "order.order.update_own",
  "order.order.update_project",
);

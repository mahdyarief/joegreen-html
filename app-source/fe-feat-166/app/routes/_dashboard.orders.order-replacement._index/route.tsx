import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import OrderReplacementFilter from "~/routes/_dashboard.orders.order-replacement._index/order-replacement-filter";
import OrderReplacementList from "~/routes/_dashboard.orders.order-replacement._index/order-replacement-list";

const OrderReplacementPage = () => {
  return (
    <>
      <Meta
        title="Order Replacement"
        description="Manage replacement claims for damaged panels associated with confirmed orders."
      />
      <div className="flex flex-col h-full">
        <PageTitle
          title="Order Replacement"
          description="Manage replacement claims for damaged panels associated with confirmed orders."
        />
        <OrderReplacementFilter />
        <OrderReplacementList />
      </div>
    </>
  );
};

export default withPermission(
  OrderReplacementPage,
  "order.replacement_claim.read_any",
);

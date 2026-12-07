import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import OrderFilter from "~/routes/_dashboard.orders.order-list-and-tracking._index/order-filter";
import OrderList from "~/routes/_dashboard.orders.order-list-and-tracking._index/order-list";

const OrderListAndTrackingPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta
        title="Order List & Tracking"
        description="Track, manage, and process all orders in one place."
      />
      <div className="flex flex-col h-full">
        <PageTitle
          title="Order List & Tracking"
          description="Track, manage, and process all orders in one place."
          action={
            <Can permission="order.order.create_any">
              <Button
                size="middle"
                icon={<AddIcon className="size-4" />}
                onClick={() => navigate(href("/orders/create-order"))}
                variant="solid"
                color="default"
              >
                Create Order
              </Button>
            </Can>
          }
        />
        <OrderFilter />
        <OrderList />
      </div>
    </>
  );
};

export default withPermission(OrderListAndTrackingPage, "order.order.read_any");

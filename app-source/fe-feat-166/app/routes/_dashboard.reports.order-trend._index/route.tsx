import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import OrderTrendList from "./order-trend-list";
import OrderTrendListFilter from "./order-trend-list-filter";
import { withPermission } from "~/lib/permission";

const OrderTrendPage = () => {
  return (
    <div>
      <Meta
        title="Order Volume & Trend"
        description="Analyze order and quantity trends over time."
      />

      <PageTitle
        title="Order Volume & Trend"
        description="Analyze order and quantity trends over time."
      />

      <OrderTrendListFilter />

      <OrderTrendList />
    </div>
  );
};

export default withPermission(
  OrderTrendPage,
  "reports.order_volume_trend.read",
);

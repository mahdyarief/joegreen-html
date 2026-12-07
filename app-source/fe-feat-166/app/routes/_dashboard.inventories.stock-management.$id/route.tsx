import Meta from "~/components/meta";
import QrList from "./stock-management-detail";
import PageTitle from "~/components/page-title";
import { useQuery } from "@tanstack/react-query";
import { queries } from "~/queries";
import StockDetailFilter from "./stock-management-detail-filter";
import CubeStock from "~/assets/cube-stock";
import { withPermission } from "~/lib/permission";

const StockManagementListPage = ({ params }: { params: { id: string } }) => {
  const { id } = params;
  const { data, isPending } = useQuery(queries.stockManagement.detail(id!));

  return (
    <>
      <Meta
        title="Stock Management"
        description="Track, update, and optimize inventory levels in real time."
      />

      <PageTitle
        title={`Stock Management - ${data?.ProductMaster?.name ?? "-"}`}
        description={data?.itemCode}
        backUrl={-1}
        action={
          <div className="inline-flex items-center gap-2">
            <div className="px-4 py-2 bg-white border rounded-lg flex items-center gap-3">
              <CubeStock className="size-5 text-primary" />
              <div className="flex items-baseline gap-1">
                <span className="font-semibold text-sm">Current Stock:</span>
                <span className="font-bold text-lg text-primary">
                  {data?.stockPcs ?? 0}
                </span>
              </div>
            </div>
          </div>
        }
      />

      <StockDetailFilter />
      <QrList />
    </>
  );
};

export default withPermission(
  StockManagementListPage,
  "inventory.stock_movement.read",
);

import type { V1ReportsCustomerComplaintTopProductsGet200ResponseDataInner } from "~/sdk";
import { REASON_COLORS } from "./complaint-reasons";

export default function ProductItem({ product }: { product: V1ReportsCustomerComplaintTopProductsGet200ResponseDataInner }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: REASON_COLORS[(product.rank - 1) % REASON_COLORS.length] }}>
          {product.rank}
        </span>
        <div className="min-w-0">
          <div className="break-words text-sm font-medium">{product.productName}</div>
          <div className="break-all text-xs text-gray-500">{product.productCode ?? "-"}</div>
        </div>
      </div>
      <div className="max-w-[45%] shrink-0 text-right">
        <div className="break-all text-sm font-semibold">{product.totalQuantity.toLocaleString()}</div>
        <div className="break-words text-xs text-gray-500">
          {product.category === "PANEL" ? "pcs" : product.uom ?? "-"}
          {" - "}{product.complaintCount.toLocaleString()} {product.complaintCount === 1 ? "complaint" : "complaints"}
        </div>
      </div>
    </li>
  );
}

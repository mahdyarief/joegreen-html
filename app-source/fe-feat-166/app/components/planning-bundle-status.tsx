import Tag from "~/components/tag";
import type { RealPlanningBundle } from "~/sdk";

/** Match GeneratedBundleCard without changing legacy QR display or artifact readiness. */
export default function PlanningBundleStatus({ status }: { status: RealPlanningBundle["status"] }) {
  if (status == null) return <span>—</span>;
  const labels = { QR_GENERATED: "QR Generated", IN_STOCK: "In Stock", STOCK_OUT: "Stock Out", INVALID: "Invalid" };
  return <Tag color={status === "QR_GENERATED" ? "blue" : status === "IN_STOCK" ? "lime" : "default"} className="whitespace-nowrap text-body-1">{labels[status]}</Tag>;
}

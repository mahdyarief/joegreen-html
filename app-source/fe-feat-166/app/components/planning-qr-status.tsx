import Tag from "~/components/tag";
import type { RealPlanningListRecord } from "~/sdk";

export default function PlanningQrStatus({ status }: { status?: RealPlanningListRecord["qrStatus"] }) {
  if (status !== "GENERATED" && status !== "NOT_GENERATED") return <>-</>;
  return <Tag color={status === "GENERATED" ? "green" : "default"} className="whitespace-nowrap text-body-1">{status === "GENERATED" ? "Generated" : "Not Generated"}</Tag>;
}

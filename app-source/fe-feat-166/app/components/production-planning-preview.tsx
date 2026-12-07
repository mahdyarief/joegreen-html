import { InfoCircleOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { Tooltip } from "antd";
import Tag from "~/components/tag";
import { productionPlanningSourceCategoryLabels, type ProductionPlanningRecord } from "~/lib/production-planning-prototype";

export function HeaderHint({ label, hint }: { label: ReactNode; hint: ReactNode }) {
  return <span className="inline-flex max-w-full items-center gap-1">
    <span className="min-w-0">{label}</span>
    <Tooltip title={hint} trigger={["hover", "focus"]}>
      <InfoCircleOutlined className="shrink-0" tabIndex={0} />
    </Tooltip>
  </span>;
}

export function PlanningStatusTag({ status }: Pick<ProductionPlanningRecord, "status">) {
  return <Tag className="whitespace-nowrap text-body-1" color={status === "DRAFT" ? "orange" : "green"}>{status === "DRAFT" ? "Draft" : "Processed"}</Tag>;
}

export function SourceCategoryTag({ category }: { category: ProductionPlanningRecord["sourceCategory"] }) {
  return <Tag className="whitespace-nowrap text-body-1" color={category === "SALES_ORDER_ONLY" ? "blue" : category === "SALES_ORDER_CUSTOM" ? "purple" : "lime"}>{productionPlanningSourceCategoryLabels[category]}</Tag>;
}

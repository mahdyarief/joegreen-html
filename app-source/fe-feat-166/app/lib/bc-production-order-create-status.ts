import type { TagColor } from "~/components/tag";

export function getBcProductionOrderCreateStatusColor(
  status?: number | null,
): TagColor {
  if (status === 1 || status === 2) return "orange";
  if (status === 3) return "green";
  if (status === 4) return "red";
  return "default";
}

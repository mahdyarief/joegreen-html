import { formatNumber } from "./utils";

/** Presentation only; never use these strings in calculations or requests. */
export const formatPlanningCount = (value: number | string | null | undefined) =>
  formatNumber(value, { maximumFractionDigits: 0 });

export const formatPlanningPercentage = (value: number | null | undefined) =>
  value == null ? "—" : `${formatNumber(value, { maximumFractionDigits: 2 })}%`;

export const formatPlanningMeters = (mm: number | null | undefined) =>
  mm == null ? "-" : formatNumber(mm / 1000, { maximumFractionDigits: 3 });

export function formatPlanningVolume(value: number | string | null | undefined) {
  if (value == null) return "-";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return amount > 0 && amount < 0.01 ? "< 0.01"
    : formatNumber(amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

import { V1QrBatchesGetStockInStatusEnum } from "~/sdk";

export const stockInStatusOptions = [
  { value: V1QrBatchesGetStockInStatusEnum.NotStarted, label: "Not Started" },
  { value: V1QrBatchesGetStockInStatusEnum.Partial, label: "Partial" },
  { value: V1QrBatchesGetStockInStatusEnum.Full, label: "Full" },
  { value: V1QrBatchesGetStockInStatusEnum.NotApplicable, label: "N/A" },
];

export function isStockInStatus(value: string): value is V1QrBatchesGetStockInStatusEnum {
  return stockInStatusOptions.some((option) => option.value === value);
}

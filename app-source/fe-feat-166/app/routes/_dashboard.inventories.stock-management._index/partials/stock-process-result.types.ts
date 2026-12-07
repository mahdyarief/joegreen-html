export type StockProcessStatus = "success" | "partial" | "failed";

export type StockProcessItem = {
  bundleCode: string;
  status: "SUCCESS" | "FAILED";
  reason?: string;
};

export type StockProcessResult = {
  state: StockProcessStatus;
  successItems: StockProcessItem[];
  failedItems: StockProcessItem[];
};

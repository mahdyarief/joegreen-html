# app/routes/_dashboard.inventories.stock-management._index/partials/stock-process-result.types.ts

- StockProcessStatus · type · L1-L1 — type StockProcessStatus = "success" | "partial" | "failed";
- StockProcessItem · type · L3-L7 — type StockProcessItem = { bundleCode: string; status: "SUCCESS" | "FAILED"; reason?: string; };
- StockProcessResult · type · L9-L13 — type StockProcessResult = { state: StockProcessStatus; successItems: StockProcessItem[]; failedItems: StockProcessItem[]; };

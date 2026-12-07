# app/routes/_dashboard.inventories.stock-management.stock-report/debug/stock-report-debug.ts

- Scenario · type · L11-L11 — type Scenario = keyof typeof scenarios;
- DebugAdapter · type · L12-L17 — type DebugAdapter = { key: string; config: () => { timezone: string }; summary: (signal: AbortSignal) => Promise<StockReportSummary>; batches: (filters: StockReportApiV1StockReportsBatchesGetRequest, signal: AbortSignal) => Promise<StockReportBatchList>; };
- delay · function · L19-L26 — async function delay(ms: number, signal: AbortSignal)
- abort · function · L21-L21 — abort = ()
- batch · function · L28-L45 — function batch(index: number, timezone: string, long: boolean): StockReportBatch
- useStockReportDebug · function · L47-L94 — function useStockReportDebug(accountId: string)

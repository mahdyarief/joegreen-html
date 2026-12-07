# app/queries/stock-reports.ts

- StockReportAccess · type · L11-L14 — type StockReportAccess = { accountId: string; canRead: boolean; };
- requireAccess · function · L16-L20 — function requireAccess(access: StockReportAccess)
- requireFilters · function · L22-L25 — function requireFilters(filters: StockReportApiV1StockReportsBatchesGetRequest)

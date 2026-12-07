# app/routes/_dashboard.reports.broken-products._index/hooks/useCustomerComplaintReport.ts

- ComplaintCategory · type · L12-L12 — type ComplaintCategory = V1ReportsCustomerComplaintTopProductsGet200ResponseDataInner["category"];
- ComplaintReason · type · L13-L13 — type ComplaintReason = V1ReportsCustomerComplaintDetailsGet200ResponseDataRecordsInner["reasonCode"];
- ComplaintGranularity · type · L14-L14 — type ComplaintGranularity = "daily" | "weekly" | "monthly";
- isDateOnly · function · L18-L20 — isDateOnly = (value: string)
- useCustomerComplaintReport · function · L22-L118 — function useCustomerComplaintReport()
- updateFilters · function · L63-L79 — updateFilters = (changes: Record<string, string | undefined>, resetPage: boolean)
- CustomerComplaintReportState · type · L120-L120 — type CustomerComplaintReportState = ReturnType<typeof useCustomerComplaintReport>;

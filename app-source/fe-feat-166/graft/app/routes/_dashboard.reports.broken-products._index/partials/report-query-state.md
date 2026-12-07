# app/routes/_dashboard.reports.broken-products._index/partials/report-query-state.tsx

- QueryState · type · L5-L6 — type QueryState = Pick<CustomerComplaintReportState["summaryQuery"], "isPending" | "isFetching" | "isError" | "error">;
- ReportQueryState · function · L8-L47 — function ReportQueryState({ query, onRetry, children, height = 220, errorFallback, errorDescription }: { query: QueryState; onRetry: () => void; children: ReactNode; height?: number; errorFallback?: ReactNode; errorDescription?: string; })

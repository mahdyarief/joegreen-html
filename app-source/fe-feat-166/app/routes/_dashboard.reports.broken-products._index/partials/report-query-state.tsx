import { Alert, Button, Spin } from "antd";
import type { ReactNode } from "react";
import type { CustomerComplaintReportState } from "../hooks/useCustomerComplaintReport";

type QueryState = Pick<CustomerComplaintReportState["summaryQuery"],
  "isPending" | "isFetching" | "isError" | "error">;

export default function ReportQueryState({ query, onRetry, children, height = 220, errorFallback, errorDescription }: {
  query: QueryState;
  onRetry: () => void;
  children: ReactNode;
  height?: number;
  errorFallback?: ReactNode;
  errorDescription?: string;
}) {
  if (query.isPending) {
    return <div className="flex flex-1 items-center justify-center" style={{ minHeight: height }}
      role="status" aria-label="Loading report" aria-busy="true"><Spin /></div>;
  }
  if (query.isError) {
    const status = query.error?.response?.status;
    const message = status === 503
      ? "Customer complaint report is temporarily unavailable."
      : status === 403
        ? "You do not have permission to view this report."
        : status === 422
          ? query.error?.response?.data?.message ?? "The report filters are invalid."
          : "Unable to load this report. Please try again.";
    return (
      <div className="min-w-0 space-y-3" aria-busy={query.isFetching}>
        {errorFallback}
        <Alert type="error" showIcon message={message} description={errorDescription}
          action={<Button size="small" loading={query.isFetching} onClick={onRetry}>Retry</Button>} />
      </div>
    );
  }
  return (
    <div className="relative min-w-0 flex-1" aria-busy={query.isFetching}>
      {children}
      {query.isFetching && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70" role="status" aria-label="Updating report">
          <Spin />
        </div>
      )}
    </div>
  );
}

import { Alert, Button } from "antd";
import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import useScanHistory from "./hooks/useScanHistory";
import ScanHistoryFilter from "./scan-history-filter";
import ScanHistoryList from "./scan-history-list";
import styles from "./scan-report.module.css";
import DebugControls from "./debug/debug-controls";

function ScanHistoryPage() {
  const report = useScanHistory();
  const [deniedAccessKey, setDeniedAccessKey] = useState<string | null>(null);
  const [recoveringAccessKey, setRecoveringAccessKey] = useState<string | null>(null);
  const activeQueries = [
    ...(!report.validationError ? [report.historyQuery] : []),
    ...(report.canReadAll && !report.debug.active ? [report.usersQuery] : []),
    ...(report.selectedUserLookupNeeded ? [report.selectedUserQuery] : []),
  ];
  const queryAccessDenied = activeQueries
    .some((query) => query.isError && query.error?.response?.status === 403);
  const accessDenied = queryAccessDenied || deniedAccessKey === report.accessKey;
  const isRecoveringAccess = recoveringAccessKey === report.accessKey;

  // A retry can clear query.error before it succeeds; keep privileged content hidden until revalidated.
  useEffect(() => {
    if (queryAccessDenied) setDeniedAccessKey(report.accessKey);
  }, [queryAccessDenied, report.accessKey]);

  const retryAccess = async () => {
    const accessKey = report.accessKey;
    setDeniedAccessKey(accessKey);
    setRecoveringAccessKey(accessKey);
    const results = await Promise.allSettled(activeQueries.map((query) => query.refetch({ throwOnError: true })));
    if (results.length > 0 && results.every((result) => result.status === "fulfilled" &&
      result.value.isSuccess && !result.value.isPlaceholderData)) {
      setDeniedAccessKey((current) => current === accessKey ? null : current);
    }
    setRecoveringAccessKey((current) => current === accessKey ? null : current);
  };

  if (!report.hasAccess) return <Navigate to="/403" replace />;

  return (
    <div className={styles.page}>
      <Meta title="Scan History" />
      <PageTitle title="Scan History" backUrl="/inventories/stock-management"
        backLabel="Back to Stock Management" />
      <DebugControls debug={report.debug} />
      {accessDenied ? (
        <div className="section py-6">
          <Alert type="error" showIcon message="You do not have permission to view this report."
            action={
              <Button size="small" loading={isRecoveringAccess || activeQueries.some((query) => query.isFetching)}
                onClick={() => void retryAccess()}>Retry</Button>
            } />
        </div>
      ) : (
        <>
          <ScanHistoryFilter report={report} />
          <ScanHistoryList report={report} />
        </>
      )}
    </div>
  );
}

export default withPermission(
  ScanHistoryPage,
  "inventory.scan_report.read_all",
  "inventory.scan_report.read_own",
);

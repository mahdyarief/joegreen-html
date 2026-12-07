import { Alert, Button, Spin } from "antd";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { Permission, usePermission, withPermission } from "~/lib/permission";
import { useAuth } from "~/providers/auth-provider";
import useStockReport from "./hooks/use-stock-report";
import StockReportFilter from "./stock-report-filter";
import StockReportSummary from "./stock-report-summary";
import StockReportList from "./stock-report-list";
import styles from "./stock-report.module.css";
import DebugControls from "./debug/debug-controls";

function StockReportContent() {
  const report = useStockReport();
  return (
    <div className={styles.page}>
      <Meta title="Stock Report" />
      <PageTitle title="Stock Report" backUrl="/inventories/stock-management"
        backLabel="Back to Stock Management" />
      <DebugControls debug={report.debug} />
      {report.accessDenied ? (
        <div className="section py-6">
          <Alert type="error" showIcon message="You do not have permission to view this report."
            action={<Button size="small" loading={report.recovering}
              onClick={() => void report.retryAccess()}>Retry</Button>} />
        </div>
      ) : report.configQuery.isError ? (
        <div className="section py-6">
          <Alert type="error" showIcon message="Unable to load report configuration."
            action={<Button size="small" loading={report.configQuery.isFetching}
              onClick={() => void report.configQuery.refetch()}>Retry</Button>} />
        </div>
      ) : !report.timezone ? (
        <div className="section flex min-h-64 items-center justify-center py-6"
          role="status" aria-label="Loading report configuration"><Spin size="large" /></div>
      ) : (
        <>
          <StockReportFilter report={report} />
          {report.isReady && (
            <>
              <StockReportSummary report={report} />
              <StockReportList report={report} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function StockReportPage() {
  const { user } = useAuth();
  const { has } = usePermission();
  // Reset local recovery state when the authenticated access context changes.
  return <StockReportContent key={`${user?.id}:${has(Permission.INVENTORY_STOCK_REPORT_READ)}`} />;
}

export default withPermission(StockReportPage, Permission.INVENTORY_STOCK_REPORT_READ);

import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import ReportBrokenProductList from "./report-broken-product-list";
import ReportBrokenProductListFilter from "./report-broken-product-list-filter";
import { Permission, withPermission } from "~/lib/permission";
import useCustomerComplaintReport from "./hooks/useCustomerComplaintReport";

const ReportBrokenProductPage = () => {
  const report = useCustomerComplaintReport();
  return (
    <div>
      <Meta
        title="Customer Complaint / Panel Replacement Report"
        description="Analyze complaint trends and replacement resolution metrics"
      />

      <PageTitle
        title="Customer Complaint / Panel Replacement Report"
        description="Analyze complaint trends and replacement resolution metrics"
      />

      <ReportBrokenProductListFilter report={report} />

      <ReportBrokenProductList report={report} />
    </div>
  );
};

export default withPermission(
  ReportBrokenProductPage,
  Permission.REPORT_CUSTOMER_COMPLAINT_READ,
);

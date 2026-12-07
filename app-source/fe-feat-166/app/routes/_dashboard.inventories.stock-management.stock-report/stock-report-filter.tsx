import { Alert, Button, DatePicker, Form } from "antd";
import dayjs from "~/lib/dayjs";
import {
  getStockReportPeriodError, STOCK_REPORT_MIN_DATE, STOCK_REPORT_MAX_DATE,
} from "~/lib/stock-report";
import type { StockReportState } from "./hooks/use-stock-report";
import styles from "./stock-report.module.css";

export default function StockReportFilter({ report }: { report: StockReportState }) {
  const { dateFrom, dateTo } = report.filters;
  const dateError = getStockReportPeriodError(dateFrom, dateTo);
  return (
    <div className="section border-b bg-white pt-6">
      <Form layout="vertical">
        <Form.Item label={`Date Range (${report.timezone})`} htmlFor="stock-report-date-range"
          validateStatus={dateError ? "error" : undefined} help={dateError}
          className="max-w-xl">
          <DatePicker.RangePicker
            id="stock-report-date-range"
            value={dateError ? null : [dayjs(dateFrom), dayjs(dateTo)]}
            size="large"
            className="[&_.joe-green-picker-input>input]:p-0!"
            classNames={{ popup: { root: styles.datePopup } }}
            style={{ width: "100%", height: 79, padding: "36px 18px 10px" }}
            status={dateError ? "error" : undefined}
            minDate={dayjs(STOCK_REPORT_MIN_DATE)}
            maxDate={dayjs(STOCK_REPORT_MAX_DATE)}
            allowClear
            disabledDate={(current, { from: anchor }) => {
              if (!anchor) return false;
              const start = current.isBefore(anchor, "day") ? current : anchor;
              const end = current.isBefore(anchor, "day") ? anchor : current;
              return end.isAfter(start.add(3, "month"), "day");
            }}
            onChange={(values) => {
              if (values?.[0] && values[1]) {
                report.setDateRange([values[0].format("YYYY-MM-DD"), values[1].format("YYYY-MM-DD")]);
              } else if (!values) report.setDateRange(null);
            }}
          />
        </Form.Item>
      </Form>
      {!dateError && report.validationError && (
        <Alert type="error" showIcon className="mb-6" message={report.validationError}
          action={<Button size="small" onClick={report.resetPagination}>Reset pagination</Button>} />
      )}
    </div>
  );
}

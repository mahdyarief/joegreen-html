import { Col, DatePicker, Form, Row, Select } from "antd";
import dayjs from "~/lib/dayjs";
import type { CustomerComplaintReportState } from "./hooks/useCustomerComplaintReport";
import { COMPLAINT_MIN_DATE, COMPLAINT_MAX_DATE } from "./hooks/useCustomerComplaintReport";

const { RangePicker } = DatePicker;

export default function ReportBrokenProductListFilter({ report }: { report: CustomerComplaintReportState }) {
  const { filters, validationError, setDateRange, setCategory } = report;
  const from = dayjs(filters.dateFrom);
  const to = dayjs(filters.dateTo);
  const validDates = from.isValid() && to.isValid() &&
    from.format("YYYY-MM-DD") === filters.dateFrom &&
    to.format("YYYY-MM-DD") === filters.dateTo;

  return (
    <div className="section pt-6 border-b bg-white">
      <Form layout="vertical">
        <Row gutter={24}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item label="Product" htmlFor="complaint-category">
              <Select
                id="complaint-category"
                value={filters.category}
                size="large"
                onChange={setCategory}
                options={[
                  { label: "Panel", value: "PANEL" },
                  { label: "Accessories", value: "ACCESSORY" },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item
              label="Date Range"
              htmlFor="complaint-date-range"
              validateStatus={validationError ? "error" : undefined}
              help={validationError}
            >
              <RangePicker
                id="complaint-date-range"
                value={validDates ? [from, to] : null}
                size="large"
                className="[&_.joe-green-picker-input>input]:p-0!"
                style={{ width: "100%", height: 79, padding: "36px 18px 10px" }}
                status={validationError ? "error" : undefined}
                allowClear
                minDate={dayjs(COMPLAINT_MIN_DATE)}
                maxDate={dayjs(COMPLAINT_MAX_DATE)}
                disabledDate={(current, { from: anchor }) => {
                  if (!anchor) return false;
                  const start = current.isBefore(anchor, "day") ? current : anchor;
                  const end = current.isBefore(anchor, "day") ? anchor : current;
                  return end.isAfter(start.add(6, "month"), "day");
                }}
                onChange={(values) => {
                  if (values?.[0] && values[1]) {
                    setDateRange([values[0].format("YYYY-MM-DD"), values[1].format("YYYY-MM-DD")]);
                  } else if (!values) {
                    setDateRange(null);
                  }
                }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );
}

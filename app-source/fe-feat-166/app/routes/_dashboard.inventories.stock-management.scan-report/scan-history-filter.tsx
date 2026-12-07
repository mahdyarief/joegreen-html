import { Alert, Button, Col, DatePicker, Form, Row, Select, Spin } from "antd";
import dayjs from "~/lib/dayjs";
import {
  SCAN_HISTORY_MAX_DATE,
  SCAN_HISTORY_MIN_DATE,
  type ScanHistoryState,
} from "./hooks/useScanHistory";
import styles from "./scan-report.module.css";

export default function ScanHistoryFilter({ report }: { report: ScanHistoryState }) {
  const { filters, dateError, userError, canReadAll, usersQuery, selectedUserQuery } = report;
  const from = dayjs(filters.dateFrom);
  const to = dayjs(filters.dateTo);
  const validDates = from.isValid() && to.isValid() &&
    from.format("YYYY-MM-DD") === filters.dateFrom && to.format("YYYY-MM-DD") === filters.dateTo &&
    filters.dateFrom >= SCAN_HISTORY_MIN_DATE && filters.dateTo <= SCAN_HISTORY_MAX_DATE &&
    filters.dateFrom <= filters.dateTo;
  const selectedUserError = report.selectedUserLookupNeeded && selectedUserQuery.isError;
  const userLoadError = usersQuery.isError || selectedUserError;

  return (
    <div className="section pt-6 border-b bg-white">
      <Form layout="vertical">
        <Row gutter={24}>
          {canReadAll && !report.debug.active && (
            <Col xs={24} md={12} lg={8}>
              <Form.Item
                label="User"
                htmlFor="scan-history-user"
                validateStatus={userError || userLoadError ? "error" : undefined}
                help={userError ?? (userLoadError && (
                  <div role="alert">
                    Unable to load users. Please try again.{" "}
                    <Button type="link" size="small" onClick={() => {
                      if (usersQuery.isError) void usersQuery.refetch();
                      if (selectedUserError) void selectedUserQuery.refetch();
                    }}>Retry</Button>
                  </div>
                ))}
              >
                <Select
                  id="scan-history-user"
                  size="large"
                  showSearch
                  filterOption={false}
                  searchValue={report.userSearch}
                  onSearch={(value) => report.setUserSearch(value.slice(0, 150))}
                  value={filters.userId ?? ""}
                  onChange={report.setUser}
                  options={report.userOptions}
                  virtual={false}
                  optionRender={(option) => <span className="whitespace-normal break-all">{option.label}</span>}
                  loading={report.isSearchingUsers || selectedUserQuery.isFetching}
                  notFoundContent={report.isSearchingUsers ? <Spin size="small" /> : "No users found."}
                  popupRender={(menu) => (
                    <>
                      {menu}
                      {report.isSearchingUsers && (
                        <div className="flex justify-center px-3 py-2" role="status" aria-label="Loading users">
                          <Spin size="small" />
                        </div>
                      )}
                      {!usersQuery.isError && !usersQuery.isPending && !report.isSearchingUsers &&
                        usersQuery.data?.length === 0 && (
                          <div className="px-3 py-2 text-body-1 text-neutral-60">No users found.</div>
                        )}
                    </>
                  )}
                />
              </Form.Item>
            </Col>
          )}
          <Col xs={24} md={12} lg={10}>
            <Form.Item label="Date Range" htmlFor="scan-history-date-range"
              validateStatus={dateError ? "error" : undefined} help={dateError}>
              <DatePicker.RangePicker
                id="scan-history-date-range"
                value={validDates ? [from, to] : null}
                size="large"
                className="[&_.joe-green-picker-input>input]:p-0!"
                classNames={{ popup: { root: styles.datePopup } }}
                style={{ width: "100%", height: 79, padding: "36px 18px 10px" }}
                status={dateError ? "error" : undefined}
                allowClear
                minDate={dayjs(SCAN_HISTORY_MIN_DATE)}
                maxDate={dayjs(SCAN_HISTORY_MAX_DATE)}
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
          </Col>
        </Row>
      </Form>
      {report.paginationError && (
        <Alert className="mb-6" type="error" showIcon message={report.paginationError}
          action={<Button size="small" onClick={() => report.setPage(1, 10)}>Reset pagination</Button>} />
      )}
    </div>
  );
}

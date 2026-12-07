import { Col, DatePicker, Form, Input, Row } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import dayjs from "~/lib/dayjs";
import useStockMovementDetailSearchParams from "./hooks/useStockMovementDetailSearchParams";

const StockFilter = () => {
  const { params, updateFilterParam } =
    useStockMovementDetailSearchParams();
  const debouncedChange = useDebouncedCallback((val: string) => {
    updateFilterParam("search", val);
  }, 500);

  return (
    <div className="section py-5 border-b bg-white">
      <Form variant="filled">
        <Row gutter={16}>
          <Col flex="auto">
            <Form.Item style={{ marginBottom: 0 }}>
              <Input
                key={params.search}
                size="middle"
                placeholder="Movement or reference code"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                defaultValue={params.search}
                onChange={(e) => debouncedChange(e.target.value)}
              />
            </Form.Item>
          </Col>

          <Col flex="190px">
            <Form.Item style={{ marginBottom: 0 }}>
              <DatePicker
                size="middle"
                placeholder="Select date"
                style={{ width: "100%" }}
                format="YYYY-MM-DD"
                value={params.createdAt ? dayjs(params.createdAt) : null}
                onChange={(_, dateString) => {
                  updateFilterParam(
                    "createdAt",
                    typeof dateString === "string" ? dateString : undefined,
                  );
                }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );
};

export default StockFilter;

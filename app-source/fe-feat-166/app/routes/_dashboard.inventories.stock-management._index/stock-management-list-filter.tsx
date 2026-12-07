import { Form, Input, Row, Col, Checkbox } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import useInvetoriesStockManagementSearchParams from "./hooks/useInvetoriesStockManagementSearchParams";

const StockFilter = () => {
  const { params, updateParams } = useInvetoriesStockManagementSearchParams();

  const updateSearch = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  return (
    <div className="section py-5 border-b bg-white">
      <Row gutter={16} align="middle">
        <Col flex="auto">
          <Form variant="filled">
            <Form.Item style={{ marginBottom: 0 }}>
              <Input
                key={params.search}
                defaultValue={params.search}
                size="middle"
                placeholder="Search Item Code"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                onChange={(e) => updateSearch(e.target.value)}
              />
            </Form.Item>
          </Form>
        </Col>

        <Col flex="200px">
          <Checkbox
            checked={params.lowStockOnly}
            onChange={(e) => updateParams("lowStockOnly", e.target.checked)}
          >
            Low Stock Only
          </Checkbox>
        </Col>
      </Row>
    </div>
  );
};

export default StockFilter;

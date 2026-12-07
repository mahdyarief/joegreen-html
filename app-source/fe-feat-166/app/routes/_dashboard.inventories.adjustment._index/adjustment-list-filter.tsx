import { Col, Form, Input, Row } from "antd";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import useAdjustmentSearchParams from "./hooks/useAdjustmentSearchParams";

const AdjustmentListFilter = () => {
  const { params, updateParams } = useAdjustmentSearchParams();

  const updateSearchNewItemCode = useDebouncedCallback((value: string) => {
    updateParams("searchNewItemCode", value);
  }, 500);

  const updateSearchSourceItemCode = useDebouncedCallback((value: string) => {
    updateParams("searchSourceItemCode", value);
  }, 500);

  return (
    <div className="section py-5 border-b bg-white">
      <Form variant="filled">
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Form.Item style={{ marginBottom: 0 }}>
              <Input
                key={params.searchNewItemCode}
                defaultValue={params.searchNewItemCode}
                size="middle"
                placeholder="Search New Item Code"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                onChange={(event) =>
                  updateSearchNewItemCode(event.target.value)
                }
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item style={{ marginBottom: 0 }}>
              <Input
                key={params.searchSourceItemCode}
                defaultValue={params.searchSourceItemCode}
                size="middle"
                placeholder="Search Source Item Code"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                onChange={(event) =>
                  updateSearchSourceItemCode(event.target.value)
                }
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );
};

export default AdjustmentListFilter;

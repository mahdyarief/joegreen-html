import { Col, DatePicker, Form, Input, Row, Select } from "antd";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";

const { Option } = Select;
const { RangePicker } = DatePicker;

const statusOptions = [
  "All",
  "Approved",
  "Reported",
  "Replacement Issued",
  "Closed",
];

const BrokenProductFilter = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentStatus = searchParams.get("status") || "All";
  const keywordFromUrl = searchParams.get("keyword") ?? "";

  const [inputValue, setInputValue] = useState(keywordFromUrl);

  const updateKeyword = useDebouncedCallback((value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set("keyword", value);
    } else {
      params.delete("keyword");
    }
    setSearchParams(params);
  }, 500);

  const handleStatusChange = (value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value === "All") {
      newParams.delete("status");
    } else {
      newParams.set("status", value);
    }
    setSearchParams(newParams);
  };

  return (
    <div className="section py-5 border-b bg-white">
      <Row gutter={[16, 16]} align="middle">
        <Col xs={24} sm={24} md={14} lg={14} xl={14}>
          <Form variant="filled">
            <Form.Item style={{ marginBottom: 0 }}>
              <Input
                size="middle"
                placeholder="Search Broken Product"
                prefix={<SearchIcon className="size-6" />}
                allowClear
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  updateKeyword(e.target.value);
                }}
              />
            </Form.Item>
          </Form>
        </Col>

        <Col xs={12} sm={12} md={5} lg={5} xl={5}>
          <Form variant="filled">
            <Form.Item style={{ marginBottom: 0 }}>
              <Select
                value={currentStatus}
                onChange={handleStatusChange}
                style={{ width: "100%" }}
              >
                {statusOptions.map((status) => (
                  <Option key={status} value={status}>
                    {status}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Form>
        </Col>

        <Col xs={12} sm={12} md={5} lg={5} xl={5}>
          <Form variant="filled">
            <Form.Item style={{ marginBottom: 0 }}>
              <RangePicker
                size="middle"
                style={{ width: "100%" }}
                format="YYYY-MM-DD"
                placeholder={["Start date", "End date"]}
              />
            </Form.Item>
          </Form>
        </Col>
      </Row>
    </div>
  );
};

export default BrokenProductFilter;

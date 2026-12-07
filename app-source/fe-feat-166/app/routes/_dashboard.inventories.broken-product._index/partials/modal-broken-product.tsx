import { useState } from "react";
import {
  Modal,
  Button,
  Form,
  Input,
  Table,
  Typography,
  Upload,
  Select,
} from "antd";
import CubeScanIcon from "~/assets/cube-scan-icon";
import AddIcon from "~/assets/add-icon";
import DisplayCategoryStatus from "~/components/display-category-status";
import MinusIcon from "~/assets/minus-icon";
import type { V1ItemsGet200ResponseDataRecordsInnerProductMasterCategoryEnum as CategoryEnum } from "~/sdk";

const { Title, Text } = Typography;
const { TextArea } = Input;

type Props = {
  open: boolean;
  onClose: () => void;
};

const BrokenProductModal = ({ open, onClose }: Props) => {
  const [form] = Form.useForm();
  const [step, setStep] = useState<"scan" | "form">("scan");
  const [qty, setQty] = useState(1);

  const itemListData = [
    {
      key: "1",
      batchId: "Batch-A003-B001",
      productCode: "PX10064076004200W30",
      productName: "JOE Green Wall Panel – Custom Solid (N)",
      category: "Panel",
      bundleCount: 10,
      piecesPerBundle: 5,
    },
  ];

  const itemListColumns = [
    { title: "#", dataIndex: "key", width: 50 },
    { title: "BUNDLE SERIAL", dataIndex: "batchId", width: 126 },
    { title: "PRODUCT CODE", dataIndex: "productCode", width: 194 },
    { title: "PRODUCT NAME", dataIndex: "productName", width: 161 },
    {
      title: "CATEGORY",
      dataIndex: "category",
      width: 80,
      render: (status: CategoryEnum) => <DisplayCategoryStatus status={status} />,
    },
    { title: "PIECES", dataIndex: "piecesPerBundle", width: 160 },
  ];

  const handleConfirmScan = () => setStep("form");

  const handleSubmit = async () => {
    const values = await form.validateFields();
    console.log({ ...values, brokenQuantity: qty });
    handleClose();
  };

  const handleClose = () => {
    setStep("scan");
    setQty(1);
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      width={900}
      title={
        <div className="text-left text-lg font-bold">BROKEN PRODUCT REPORT</div>
      }
      footer={
        step === "form" && (
          <Button
            type="primary"
            block
            icon={<AddIcon className="size-4" />}
            onClick={handleSubmit}
            style={{
              height: 50,
              fontSize: 16,
              borderRadius: 40,
              backgroundColor: "#27273e",
            }}
          >
            CONFIRM
          </Button>
        )
      }
    >
      {step === "scan" ? (
        <>
          <Title level={4} className="mb-4">
            Item List
          </Title>

          <Table
            columns={itemListColumns}
            dataSource={[]}
            pagination={false}
            size="large"
            locale={{
              emptyText: (
                <div className="py-4 flex items-center justify-center gap-3">
                  <CubeScanIcon className="size-6 text-primary" />
                  <span>Please scan the QR code on the bundle</span>
                </div>
              ),
            }}
          />

          <Button
            type="primary"
            onClick={handleConfirmScan}
            style={{
              marginTop: 24,
              width: "100%",
              height: 48,
              borderRadius: 40,
              backgroundColor: "#27273e",
            }}
          >
            CONFIRM
          </Button>
        </>
      ) : (
        <Form form={form} layout="vertical">
          <Title level={4} className="mb-4">
            Scanned Item
          </Title>

          <Table
            columns={itemListColumns}
            dataSource={itemListData}
            pagination={false}
            size="large"
            className="mb-6"
          />
          <span>Pieces in this bundle: 3</span>

          <div className="grid grid-cols-2 gap-6 my-6">
            <div className="p-4">
              <Text strong className="text-lg! block mb-3">
                Broken Quantity
              </Text>

              <div className="flex items-center gap-2">
                <Button
                  icon={<MinusIcon />}
                  onClick={() => setQty((v) => Math.max(0, v - 1))}
                  style={{ height: 32, width: 32 }}
                />
                <Input
                  value={qty}
                  readOnly
                  className="text-center"
                  style={{ width: 91, height: 32 }}
                />
                <Button
                  type="primary"
                  icon={<AddIcon />}
                  onClick={() => setQty((v) => v + 1)}
                  style={{ height: 32, width: 32 }}
                />
              </div>
            </div>

            <div className=" p-4">
              <Form.Item label="Reason" name="reason" className="mb-1">
                <Select size="large" placeholder="Enter reason" />
              </Form.Item>
            </div>
          </div>

          <Form.Item label="Remarks" name="remarks">
            <TextArea
              rows={4}
              placeholder="Additional notes about the damage...."
            />
          </Form.Item>

          <Form.Item
            name="attachment"
            valuePropName="fileList"
            getValueFromEvent={(e) => e?.fileList}
          >
            <Upload beforeUpload={() => false} maxCount={1}>
              <Button>Attach File</Button>
            </Upload>
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
};

export default BrokenProductModal;

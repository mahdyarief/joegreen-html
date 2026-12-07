import { useEffect } from "react";
import { Modal, Form, Select, DatePicker, Input, Switch } from "antd";
import dayjs from "dayjs";
import {
  type V1DeliveryBlackoutsGet200ResponseDataRecordsInner,
  type V1DeliveryBlackoutsPostRequest,
  V1DeliveryBlackoutsPostRequestStatusEnum,
  V1DeliveryBlackoutsPostRequestTypeEnum,
} from "~/sdk";

type FormValues = {
  type: V1DeliveryBlackoutsPostRequest["type"];
  dateRange: [dayjs.Dayjs, dayjs.Dayjs];
  reason?: string;
  active: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: V1DeliveryBlackoutsPostRequest) => void;
  initialData?: V1DeliveryBlackoutsGet200ResponseDataRecordsInner | null;
  loading?: boolean;
};

const ModalFormBlackout = ({
  open,
  onClose,
  onSubmit,
  initialData,
  loading = false,
}: Props) => {
  const [form] = Form.useForm<FormValues>();

  useEffect(() => {
    if (!open) {
      form.resetFields();
      return;
    }

    if (initialData) {
      form.setFieldsValue({
        type: initialData.type,
        dateRange: [dayjs(initialData.startDate), dayjs(initialData.endDate)],
        reason: initialData.reason ?? undefined,
        active: initialData.status === "ACTIVE",
      });
    } else {
      form.setFieldsValue({
        type: undefined,
        dateRange: undefined as any,
        reason: undefined,
        active: true,
      });
    }
  }, [open, initialData, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const [start, end] = values.dateRange;

    const payload: V1DeliveryBlackoutsPostRequest = {
      type: values.type,
      startDate: start.format("YYYY-MM-DD"),
      endDate: end.format("YYYY-MM-DD"),
      reason: values.reason,
      status: values.active
        ? V1DeliveryBlackoutsPostRequestStatusEnum.Active
        : V1DeliveryBlackoutsPostRequestStatusEnum.Inactive,
    };

    onSubmit(payload);
  };

  return (
    <Modal
      open={open}
      title={initialData ? "Edit Blackout Date" : "Add Blackout Date"}
      okText={initialData ? "Update" : "Save"}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={loading}
      destroyOnClose
    >
      <Form form={form} layout="vertical" disabled={loading}>
        <Form.Item name="type" label="Type" rules={[{ required: true }]}>
          <Select
            size="large"
            placeholder="Select type"
            options={[
              {
                label: "Holiday",
                value: V1DeliveryBlackoutsPostRequestTypeEnum.Holiday,
              },
              {
                label: "Operational",
                value: V1DeliveryBlackoutsPostRequestTypeEnum.Operational,
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="dateRange"
          label="Start Date - End Date"
          rules={[{ required: true }]}
        >
          <DatePicker.RangePicker className="w-full" format="YYYY-MM-DD" />
        </Form.Item>

        <Form.Item name="reason" label="Reason">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item name="active" valuePropName="checked">
          <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ModalFormBlackout;

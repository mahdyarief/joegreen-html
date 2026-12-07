import { Button, Form, Input, Select } from "antd";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { capitalize } from "~/lib/utils";
import { V1ProjectsIdPutRequestStatusEnum } from "~/sdk";

const PROJECT_FIELD_MAX_LENGTH = {
  CODE: 20,
  NAME: 150,
  SITE_ADDRESS: 500,
  POSTAL_CODE: 20,
  SHIP_TO_CONTACT: 100,
} as const;

const BC_SYNC_OVERWRITE_HINT =
  "This field may be overwritten by the next Business Central sync.";

interface ProjectFields {
  code: string;
  name: string;
  customer: { label: string; value: string };
  status: V1ProjectsIdPutRequestStatusEnum;
  siteAddress: string;
  notes?: string;
  postalCode?: string;
  shipToContact?: string;
}

interface ProjectProps {
  initialValues?: Partial<ProjectFields>;
  onSubmit: (values: ProjectFields) => void;
  loading?: boolean;
  identityLocked?: boolean;
  showBcSyncOverwriteHint?: boolean;
}

const ProjectManagementForm = ({
  initialValues,
  onSubmit,
  loading = false,
  identityLocked = false,
  showBcSyncOverwriteHint = false,
}: ProjectProps) => {
  const disabledForm = !onSubmit;
  const [form] = Form.useForm<ProjectFields>();
  return (
    <div className="section bg-white py-12">
      <Form<ProjectFields>
        layout="vertical"
        form={form}
        requiredMark={false}
        initialValues={initialValues}
        onFinish={(values) => onSubmit?.(values)}
        size="large"
        disabled={disabledForm}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
          <Form.Item<ProjectFields>
            name="code"
            label="Project Code"
            rules={[{ required: true }]}
          >
            <Input
              placeholder="Enter Project Code"
              maxLength={PROJECT_FIELD_MAX_LENGTH.CODE}
              disabled={identityLocked}
            />
          </Form.Item>
          <div />
          <Form.Item<ProjectFields>
            name="name"
            label="Project Name"
            rules={[{ required: true, message: "Enter Project Name" }]}
          >
            <Input
              placeholder="Enter Project Name"
              maxLength={PROJECT_FIELD_MAX_LENGTH.NAME}
              disabled={identityLocked}
            />
          </Form.Item>
          <Form.Item<ProjectFields>
            name="customer"
            label="Customer"
            rules={[{ required: true, message: "Select Customer" }]}
          >
            <Select
              placeholder="Customer"
              labelInValue
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
              disabled={identityLocked}
            />
          </Form.Item>
          <Form.Item<ProjectFields>
            name="siteAddress"
            label="Site Address"
            rules={[{ required: true, message: "Enter Site Address" }]}
            extra={showBcSyncOverwriteHint ? BC_SYNC_OVERWRITE_HINT : undefined}
          >
            <Input.TextArea
              rows={4}
              placeholder="Enter Site Address"
              maxLength={PROJECT_FIELD_MAX_LENGTH.SITE_ADDRESS}
            />
          </Form.Item>
          <Form.Item<ProjectFields> name="notes" label="Notes">
            <Input.TextArea rows={4} placeholder="Enter Additional Notes" />
          </Form.Item>
          <Form.Item<ProjectFields>
            name="postalCode"
            label="Postal Code"
            extra={showBcSyncOverwriteHint ? BC_SYNC_OVERWRITE_HINT : undefined}
          >
            <Input
              placeholder="Enter Postal Code"
              maxLength={PROJECT_FIELD_MAX_LENGTH.POSTAL_CODE}
            />
          </Form.Item>
          <Form.Item<ProjectFields>
            name="shipToContact"
            label="Ship-to Contact"
            extra={showBcSyncOverwriteHint ? BC_SYNC_OVERWRITE_HINT : undefined}
          >
            <Input
              placeholder="Enter Ship-to Contact"
              maxLength={PROJECT_FIELD_MAX_LENGTH.SHIP_TO_CONTACT}
            />
          </Form.Item>
          <Form.Item<ProjectFields>
            name="status"
            label="Status"
            rules={[{ required: true }]}
          >
            <Select
              placeholder="Select Status"
              options={Object.values(V1ProjectsIdPutRequestStatusEnum).map(
                (status) => ({
                  label: capitalize(status),
                  value: status,
                }),
              )}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
        </div>
        <div className="flex justify-end">
          <Button
            htmlType="submit"
            loading={loading}
            size="large"
            className="w-[138px]!"
            variant="solid"
            color="default"
          >
            Save
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ProjectManagementForm;

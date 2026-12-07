import { Button, Form, Input, Select } from "antd";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { capitalize } from "~/lib/utils";
import { V1CustomerPostRequestStatusEnum } from "~/sdk";

interface CustomerFields {
  registrationNumber: string;
  businessRegistrationNumber?: string | null;
  name: string;
  company: string;
  email?: string;
  phone?: string;
  fullAddress?: string;
  otherDetails?: string;
  postalCode?: string;
  status: V1CustomerPostRequestStatusEnum;
}

interface CustomerFormProps {
  initialValues?: Partial<CustomerFields>;
  onSubmit?: (values: CustomerFields) => void;
  loading?: boolean;
  isBcLinked?: boolean;
  requireEmail?: boolean;
}

const CustomerForm = ({
  initialValues,
  onSubmit,
  loading = false,
  isBcLinked = false,
  requireEmail = true,
}: CustomerFormProps) => {
  const disabledForm = !onSubmit;
  const disabledBcOwnedField = disabledForm || isBcLinked;
  const disabledLocalOwnedField = disabledForm;

  return (
    <div className="section bg-white py-12">
      <Form<CustomerFields>
        layout="vertical"
        requiredMark={false}
        initialValues={initialValues}
        onFinish={(values) => onSubmit?.(values)}
        size="large"
        disabled={disabledForm}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
          <Form.Item<CustomerFields>
            name="registrationNumber"
            label="Customer No."
            rules={[
              {
                required: !isBcLinked,
              },
            ]}
          >
            <Input
              disabled={disabledBcOwnedField}
              placeholder="Enter Customer No."
            />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="businessRegistrationNumber"
            label="Business Registration No."
          >
            <Input disabled placeholder="Business Registration No." />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="name"
            label="PIC Name"
            rules={[{ required: !isBcLinked }]}
          >
            <Input
              disabled={disabledBcOwnedField}
              placeholder="Enter PIC Name"
            />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="company"
            label="Company"
            rules={[{ required: !isBcLinked }]}
          >
            <Input
              disabled={disabledBcOwnedField}
              placeholder="Enter Company Name"
            />
          </Form.Item>
          <Form.Item<CustomerFields> name="phone" label="Phone">
            <Input
              disabled={disabledBcOwnedField}
              placeholder="Enter Phone Number"
            />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="email"
            label="Email"
            rules={[
              { required: requireEmail && !isBcLinked },
              {
                type: "email",
              },
            ]}
          >
            <Input disabled={disabledBcOwnedField} placeholder="Enter Email" />
          </Form.Item>
          <Form.Item<CustomerFields> name="fullAddress" label="Full Address">
            <Input.TextArea
              disabled={disabledBcOwnedField}
              rows={4}
              placeholder="Enter Full Address"
            />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="otherDetails"
            label="Other Details (e.g Block / Unit No., Landmarks)"
          >
            <Input.TextArea rows={4} placeholder="Enter Other Details" />
          </Form.Item>
          <Form.Item<CustomerFields> name="postalCode" label="Postal Code">
            <Input
              disabled={disabledBcOwnedField}
              placeholder="Enter Your Postal Code"
            />
          </Form.Item>
          <Form.Item<CustomerFields>
            name="status"
            label="Status"
            rules={[{ required: true }]}
          >
            <Select
              disabled={disabledLocalOwnedField}
              placeholder="Select Status"
              options={Object.values(V1CustomerPostRequestStatusEnum).map(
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

export default CustomerForm;

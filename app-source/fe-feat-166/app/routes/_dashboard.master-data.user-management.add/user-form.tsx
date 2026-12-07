import { useQuery } from "@tanstack/react-query";
import { Button, Form, Input, Select } from "antd";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { queries } from "~/queries";
import { V1AccountPostRequestStatusEnum } from "~/sdk";

interface UserFields {
  fullName: string;
  email: string;
  RoleId: string;
  password: string;
  confirmPassword: string;
  status: V1AccountPostRequestStatusEnum;
}

const statusOptions = [
  { label: "Active", value: V1AccountPostRequestStatusEnum.Active },
  { label: "Inactive", value: V1AccountPostRequestStatusEnum.Inactive },
];
interface UserFormProps {
  initialValues?: Partial<UserFields>;
  onSubmit?: (values: UserFields) => void;
  loading?: boolean;
}

const UserForm = ({
  initialValues,
  onSubmit,
  loading = false,
}: UserFormProps) => {
  const disabledForm = !onSubmit;
  const isEdit = Boolean(initialValues?.fullName);
  const [form] = Form.useForm<UserFields>();

  const queryRoles = useQuery(
    queries.roles.list({ roleType: "INTERNAL", page: 1, pageSize: 100 }),
  );

  return (
    <div className="section bg-white py-12">
      <Form<UserFields>
        layout="vertical"
        onFinish={(values) => onSubmit?.(values)}
        initialValues={initialValues}
        requiredMark={false}
        size="large"
        disabled={disabledForm}
        form={form}
        autoComplete="off"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
          <Form.Item<UserFields>
            name="fullName"
            label="Name"
            rules={[{ required: true, message: "Please enter user name" }]}
          >
            <Input placeholder="Enter User's Name" />
          </Form.Item>
          <Form.Item<UserFields>
            name="email"
            label="Email"
            rules={[
              { required: true, message: "Please enter user email" },
              { type: "email", message: "Please enter valid email" },
            ]}
          >
            <Input placeholder="Enter User's Email" autoComplete="off" />
          </Form.Item>
          <Form.Item<UserFields>
            name="RoleId"
            label="Role"
            rules={[{ required: true, message: "Please select role" }]}
          >
            <Select
              placeholder="Select User's Role"
              options={queryRoles.data?.data.map((role) => ({
                label: role.name,
                value: role.id,
              }))}
              loading={queryRoles.isPending}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
          <Form.Item<UserFields>
            name="status"
            label="Status"
            rules={[{ required: true, message: "Please select status" }]}
          >
            <Select
              placeholder="Select Status"
              options={statusOptions}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
          <Form.Item<UserFields>
            name="password"
            label={isEdit ? "New Password" : "Password"}
            rules={[
              { required: !isEdit, message: "Please enter password" },
              { min: 8, message: "Password must be at least 8 characters" },
              {
                pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/,
                message:
                  "Password must include uppercase, lowercase, number, and special character",
              },
            ]}
            extra={isEdit ? "Leave blank to keep current" : ""}
          >
            <Input.Password
              placeholder="Enter User's Password"
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item<UserFields>
            name="confirmPassword"
            label="Confirm Password"
            dependencies={["password"]}
            rules={[
              {
                required: !isEdit,
                message: "Please confirm password",
              },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(
                    new Error("The two passwords do not match"),
                  );
                },
              }),
            ]}
          >
            <Input.Password
              placeholder="Enter User's Confirm Password"
              autoComplete="nope"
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

export default UserForm;

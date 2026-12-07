import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Form,
  Input,
  Select,
  Tooltip,
  Tree,
  type TreeProps,
} from "antd";
import AlertIcon from "~/assets/alert-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import InfoIcon from "~/assets/info-icon";
import SecuritySafeIcon from "~/assets/security-safe-icon";
import Card from "~/components/card";
import Loading from "~/components/loading";
import { cn } from "~/lib/utils";
import { queries } from "~/queries";

interface RoleFields {
  roleType: "INTERNAL" | "EXTERNAL";
  name: string;
  permissions: string[];
}

interface RoleFormProps {
  initialValues?: Partial<RoleFields>;
  onSubmit?: (values: RoleFields) => void;
  loading?: boolean;
}

const PermissionsField = () => {
  const form = Form.useFormInstance<RoleFields>();
  const permissions = Form.useWatch(["permissions"], form);
  const roleType = Form.useWatch(["roleType"], form);
  const { data, isPending, isSuccess } = useQuery({
    ...queries.permissions.data({ roleType, view: "tree" }),
    enabled: !!roleType,
  });

  return (
    <Card title="Permissions" separator icon={<SecuritySafeIcon />}>
      <div className="max-h-[600px] overflow-y-auto">
        {!roleType && (
          <div className="bg-red-100 px-6 py-4 flex items-center gap-4 rounded-lg border ">
            <AlertIcon className="text-destructive size-6 shrink-0" />
            <p className="text-subtitle-2 font-medium text-neutral-80 tracking-tight">
              Please select role type to continue.
            </p>
          </div>
        )}
        {roleType && isPending && (
          <div className="grid place-items-center">
            <Loading />
            <p className="text-heading-6 text-[#87868B] font-medium">
              Please wait while we load permissions.
            </p>
          </div>
        )}
        {isSuccess && (
          <Tree
            checkable
            defaultExpandAll
            defaultCheckedKeys={permissions}
            onCheck={(checkedKeys) => {
              form.setFieldsValue({ permissions: checkedKeys as string[] });
            }}
            treeData={data?.permissionsTree?.map((permission) => {
              return {
                key: String(`key__${permission.key}`),
                title: String(permission.label),
                children: permission.children?.map((child) => {
                  return {
                    key: String(`key__${child.key}`),
                    title: String(child.label),
                    children: child.permissions?.map((child) => {
                      return {
                        title: (
                          <span className="inline-flex items-center gap-1.5">
                            {String(child.label)}
                            {Boolean(child.description) ? (
                              <Tooltip title={String(child.description)}>
                                <InfoIcon className="size-5" />
                              </Tooltip>
                            ) : (
                              ""
                            )}
                          </span>
                        ),
                        key: String(child.id),
                      };
                    }),
                  };
                }),
              };
            })}
            selectable={false}
            switcherIcon={(props) => {
              return (
                <div className="size-8 grid! place-items-center">
                  <ArrowDownBoldIcon
                    className={cn(
                      "text-neutral-70 rotate-0",
                      props.expanded && "rotate-0",
                    )}
                  />
                </div>
              );
            }}
            rootClassName="text-lg"
            showLine
          />
        )}
      </div>
    </Card>
  );
};

const RoleForm = ({
  initialValues,
  onSubmit,
  loading = false,
}: RoleFormProps) => {
  const disabledForm = !onSubmit;
  const isEdit = Boolean(initialValues?.name);
  return (
    <div className="section bg-white py-12">
      <Form<RoleFields>
        layout="vertical"
        onFinish={(values) =>
          onSubmit?.({
            ...values,
            permissions: values.permissions.filter(
              (permissionKey) => !permissionKey.startsWith("key__"),
            ),
          })
        }
        initialValues={initialValues}
        requiredMark={false}
        disabled={disabledForm}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
          <Form.Item<RoleFields> name="permissions" hidden noStyle>
            <Input type="hidden" />
          </Form.Item>
          <Form.Item<RoleFields>
            name="name"
            label="Name"
            rules={[
              { required: true },
              { whitespace: true, message: "Role name cannot be empty" },
            ]}
          >
            <Input placeholder="Enter Role Name" size="large" />
          </Form.Item>
          <Form.Item<RoleFields>
            name="roleType"
            label="Role Type"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { label: "Internal", value: "INTERNAL" },
                { label: "External", value: "EXTERNAL" },
              ]}
              placeholder="Select Role Type"
              size="large"
              disabled={isEdit}
            />
          </Form.Item>
        </div>
        <PermissionsField />
        <div className="flex justify-end mt-9">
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

export default RoleForm;

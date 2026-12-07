import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Form, Select } from "antd";
import { useMemo, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import PeopleIcon from "~/assets/people-icon";
import Card from "~/components/card";
import Loading from "~/components/loading";
import { queries } from "~/queries";
import { PROJECT_BSO_STATUS } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";

export type CustomerProjectSelection = {
  customerId?: string;
  customerLabel?: string;
  projectId?: string;
  projectLabel?: string;
  projectCode?: string;
};

type CustomerProjectSectionProps = {
  value: CustomerProjectSelection;
  onChange: (value: CustomerProjectSelection) => void;
  projectDetailError?: string;
  projectDetailRetrying?: boolean;
  onProjectDetailRetry?: () => void;
};

const formatCodeName = ({
  code,
  name,
}: {
  code?: string | null;
  name?: string | null;
}) => {
  if (code && name) {
    return `${code} - ${name}`;
  }

  return code ?? name ?? "";
};

type SelectOption = {
  label: string;
  value: string;
  code?: string;
};

const ensureSelectedOption = (
  options: SelectOption[] | undefined,
  selected?: SelectOption,
) => {
  if (!selected?.value || !selected.label) {
    return options;
  }

  if (options?.some((option) => option.value === selected.value)) {
    return options;
  }

  return [selected, ...(options ?? [])];
};

const CustomerProjectSection = ({
  value,
  onChange,
  projectDetailError,
  projectDetailRetrying = false,
  onProjectDetailRetry,
}: CustomerProjectSectionProps) => {
  const form = Form.useFormInstance();
  const customerId = Form.useWatch("CustomerId", form);
  const [customerSearch, setCustomerSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");

  const customerQuery = useQuery(
    queries.customers.dropdown({ search: customerSearch }),
  );
  const projectQuery = useQuery({
    ...queries.projects.dropdown({
      customerId: customerId ?? "",
      search: projectSearch,
      bsoStatus: PROJECT_BSO_STATUS.IN_PROGRESS,
    }),
    enabled: Boolean(customerId),
  });

  const customerOptions = useMemo<SelectOption[] | undefined>(
    () =>
      customerQuery.data
        ?.filter((customer) => Boolean(customer.id))
        .map((customer) => ({
          label: formatCodeName({
            code: customer.registrationNumber,
            name: customer.company ?? customer.name,
          }),
          value: customer.id ?? "",
        })),
    [customerQuery.data],
  );

  const projectOptions = useMemo<SelectOption[] | undefined>(
    () =>
      projectQuery.data
        ?.filter((project) => Boolean(project.id))
        .map((project) => ({
          label: formatCodeName({
            code: project.code,
            name: project.name,
          }),
          value: project.id ?? "",
          code: project.code ?? "",
        })),
    [projectQuery.data],
  );

  const customerOptionsWithSelected = useMemo(
    () =>
      ensureSelectedOption(customerOptions, {
        label: value.customerLabel ?? "",
        value: value.customerId ?? "",
      }),
    [customerOptions, value.customerId, value.customerLabel],
  );

  const projectOptionsWithSelected = useMemo(
    () =>
      ensureSelectedOption(projectOptions, {
        label: value.projectLabel ?? "",
        value: value.projectId ?? "",
        code: value.projectCode,
      }),
    [projectOptions, value.projectCode, value.projectId, value.projectLabel],
  );

  const updateCustomerSearch = useDebouncedCallback((search: string) => {
    setCustomerSearch(search);
  }, 500);

  const updateProjectSearch = useDebouncedCallback((search: string) => {
    setProjectSearch(search);
  }, 500);

  return (
    <Card title="Customer" icon={<PeopleIcon className="size-5" />} separator>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9 gap-y-6">
        <Form.Item
          name="CustomerId"
          label="Customer"
          rules={[{ required: true, message: "Please select customer" }]}
          style={{ marginBottom: 0 }}
        >
          <Select
            size="large"
            placeholder="Select Customer"
            options={customerOptionsWithSelected}
            suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            filterOption={false}
            loading={customerQuery.isPending || customerQuery.isFetching}
            onSearch={(search) => updateCustomerSearch(search)}
            onChange={(customerId) => {
              const customer = customerOptionsWithSelected?.find(
                (option) => option.value === customerId,
              );
              setProjectSearch("");
              form.setFieldValue("ProjectId", undefined);
              onChange({
                customerId,
                customerLabel: customer?.label,
              });
            }}
            allowClear
            showSearch
            notFoundContent={customerQuery.isPending ? <Loading /> : <Empty />}
          />
        </Form.Item>
        <Form.Item
          name="ProjectId"
          label="Project"
          rules={[
            {
              validator: async (_, projectId) => {
                if (!customerId || projectId) {
                  return;
                }

                throw new Error("Please select project");
              },
            },
          ]}
          style={{ marginBottom: 0 }}
          extra={
            projectDetailError ? (
              <div className="mt-1.5 flex items-center gap-3 text-destructive">
                <span>{projectDetailError}</span>
                {onProjectDetailRetry && (
                  <Button
                    type="link"
                    size="small"
                    className="h-auto p-0"
                    loading={projectDetailRetrying}
                    onClick={onProjectDetailRetry}
                  >
                    Retry
                  </Button>
                )}
              </div>
            ) : undefined
          }
        >
          <Select
            size="large"
            placeholder={customerId ? "Select Project" : "Select Customer First"}
            options={projectOptionsWithSelected}
            suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            filterOption={false}
            loading={projectQuery.isPending || projectQuery.isFetching}
            onSearch={(search) => updateProjectSearch(search)}
            onChange={(projectId) => {
              const project = projectOptionsWithSelected?.find(
                (option) => option.value === projectId,
              );
              onChange({
                customerId,
                customerLabel: value.customerLabel,
                projectId,
                projectLabel: project?.label,
                projectCode: project?.code,
              });
            }}
            allowClear
            showSearch
            disabled={!customerId}
            notFoundContent={projectQuery.isPending ? <Loading /> : <Empty />}
          />
        </Form.Item>
      </div>
    </Card>
  );
};

export default CustomerProjectSection;

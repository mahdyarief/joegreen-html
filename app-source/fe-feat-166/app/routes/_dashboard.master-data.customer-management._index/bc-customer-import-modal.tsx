import { QuestionCircleOutlined, SearchOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Table,
  Tooltip,
  Typography,
  type TableProps,
} from "antd";
import { useEffect, useRef, useState } from "react";
import Tag from "~/components/tag";
import { importBcCustomers, searchBcCustomers } from "~/queries/bc-integration";
import { queries } from "~/queries";
import type {
  V1BcCustomersImportPostRequest,
  V1BcCustomersSearchGet200ResponseDataItemsInner,
} from "~/sdk";
import {
  BC_CUSTOMER_IMPORT_DEBUG_ENABLED,
  BC_CUSTOMER_IMPORT_DEBUG_SCENARIO_LABEL,
  BC_CUSTOMER_IMPORT_DEBUG_SCENARIOS,
  type BcCustomerImportDebugScenario,
  getDebugBcCustomerImportStatus,
  importDebugBcCustomers,
  searchDebugBcCustomers,
} from "./bc-customer-import-debug";

type SearchValues = {
  customerNo?: string;
  customerName?: string;
  businessRegistrationNumber?: string;
};

interface BcCustomerImportModalProps {
  open: boolean;
  onClose: () => void;
}

const IMPORT_POLL_INTERVAL_MS = 5_000;
const IMPORT_POLL_TIMEOUT_MS = 60_000;
const MAX_IMPORT_SELECTION = 5;
const SEARCH_FORM_ITEM_CLASS =
  "mb-0! [&_.ant-form-item-control-input]:min-h-0";
const SEARCH_LABEL_CLASS = "mb-1 text-sm font-medium text-neutral-70";
const SEARCH_INPUT_CLASS = "h-11 rounded-md border-neutral-30 bg-white text-sm leading-5";

const BC_CUSTOMER_STATUS_TOOLTIP = {
  imported:
    "This BC customer already exists in E-Ordering and cannot be selected for import.",
  new: "This BC customer does not exist in E-Ordering yet and can be selected for import.",
} as const;

const statusColumnTitle = (
  <div className="flex items-center gap-1">
    <span>STATUS</span>
    <Tooltip
      title={
        <div className="space-y-1">
          <div>
            <strong>New:</strong> {BC_CUSTOMER_STATUS_TOOLTIP.new}
          </div>
          <div>
            <strong>Imported:</strong> {BC_CUSTOMER_STATUS_TOOLTIP.imported}
          </div>
        </div>
      }
    >
      <QuestionCircleOutlined className="cursor-help text-xs text-white/90" />
    </Tooltip>
  </div>
);

const normalizeSearchValues = (values: SearchValues) => ({
  customerNo: values.customerNo?.trim() || undefined,
  customerName: values.customerName?.trim() || undefined,
  businessRegistrationNumber:
    values.businessRegistrationNumber?.trim() || undefined,
});

type ImportResultSummary = {
  foundCustomerNos?: unknown[];
  missingCustomerNos?: unknown[];
  synced?: number;
  merged?: number;
  conflicted?: number;
  skipped?: number;
  failed?: number;
};

const toNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const getImportResultSummary = (result: unknown) => {
  const summary = (result as { summary?: ImportResultSummary } | null)?.summary;

  if (!summary) {
    return {
      hasWarning: false,
      description: "BC customer import has finished processing.",
    };
  }

  const found = summary.foundCustomerNos?.length ?? 0;
  const missing = summary.missingCustomerNos?.length ?? 0;
  const synced = toNumber(summary.synced);
  const merged = toNumber(summary.merged);
  const conflicted = toNumber(summary.conflicted);
  const skipped = toNumber(summary.skipped);
  const failed = toNumber(summary.failed);
  const hasWarning = missing > 0 || conflicted > 0 || skipped > 0 || failed > 0;

  return {
    hasWarning,
    description: [
      `Found ${found}`,
      `synced ${synced}`,
      `merged ${merged}`,
      `missing ${missing}`,
      `conflict ${conflicted}`,
      `skipped ${skipped}`,
      `failed ${failed}`,
    ].join(", "),
  };
};

const BcCustomerImportModal = ({
  open,
  onClose,
}: BcCustomerImportModalProps) => {
  const [form] = Form.useForm<SearchValues>();
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [items, setItems] = useState<
    V1BcCustomersSearchGet200ResponseDataItemsInner[]
  >([]);
  const [selectedCustomerNos, setSelectedCustomerNos] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [debugScenario, setDebugScenario] =
    useState<BcCustomerImportDebugScenario>("success");

  const isDebugImportEnabled =
    BC_CUSTOMER_IMPORT_DEBUG_ENABLED && isDebugMode;

  const stopPolling = () => {
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    pollTimeoutRef.current = null;
    pollIntervalRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  const refreshCustomerList = () => {
    queryClient.invalidateQueries({ queryKey: queries.customers.list._def });
  };

  const clearImportResults = () => {
    setSelectedCustomerNos([]);
    setItems([]);
  };

  const searchMutation = useMutation({
    mutationFn: async (values: SearchValues) => {
      const filters = normalizeSearchValues(values);
      if (
        !filters.customerNo &&
        !filters.customerName &&
        !filters.businessRegistrationNumber
      ) {
        throw new Error("Fill at least one search field.");
      }

      if (isDebugImportEnabled) {
        return searchDebugBcCustomers(debugScenario, 50);
      }

      return searchBcCustomers({
        ...filters,
        limit: 50,
      });
    },
    meta: {
      invalidates: [],
    },
    onSuccess: (data) => {
      setItems(data?.items ?? []);
      setSelectedCustomerNos([]);
    },
    onError: (error) => {
      notification.error({
        message: "Unable to Search BC Customers",
        description:
          error instanceof Error
            ? error.message
            : "Failed to search BC customers. Please try again.",
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (payload: V1BcCustomersImportPostRequest) =>
      isDebugImportEnabled
        ? importDebugBcCustomers(payload, debugScenario)
        : importBcCustomers(payload),
    meta: {
      invalidates: [],
    },
  });
  const isImportBusy = importMutation.isPending || isImporting;

  const pollImportStatus = (jobId: string, useDebugStatus: boolean) => {
    stopPolling();
    setIsImporting(true);

    const checkStatus = async () => {
      const response = useDebugStatus
        ? await getDebugBcCustomerImportStatus(jobId)
        : await queryClient.fetchQuery(
            queries.bcIntegration.customerImportStatus(jobId),
          );

      if (!response?.isFinished) return;

      stopPolling();
      setIsImporting(false);
      refreshCustomerList();

      if (response.state === "failed" || response.state === "unknown") {
        notification.error({
          message:
            response.state === "unknown"
              ? "Unable to Confirm Import Status"
              : "Import Failed",
          description:
            response.failedReason ||
            (response.state === "unknown"
              ? "The import job status is no longer available. Please refresh or search again to confirm the customer data."
              : "BC customer import failed. Please try again."),
        });
        return;
      }

      clearImportResults();

      const resultSummary = getImportResultSummary(response.result);
      const notificationPayload = {
        message: resultSummary.hasWarning
          ? "Import Completed With Notes"
          : "Import Completed",
        description: resultSummary.description,
      };

      if (resultSummary.hasWarning) {
        notification.warning(notificationPayload);
      } else {
        notification.success(notificationPayload);
      }
    };

    pollIntervalRef.current = setInterval(() => {
      checkStatus().catch((error) => {
        stopPolling();
        setIsImporting(false);
        notification.error({
          message: "Unable to Check Import Status",
          description:
            error.response?.data?.message ??
            error.message ??
            "Failed to check import status.",
        });
      });
    }, IMPORT_POLL_INTERVAL_MS);

    pollTimeoutRef.current = setTimeout(() => {
      stopPolling();
      setIsImporting(false);
      refreshCustomerList();
      notification.warning({
        message: "Import Still Processing",
        description:
          "The import is taking longer than expected. Please refresh the customer list in a moment.",
      });
    }, IMPORT_POLL_TIMEOUT_MS);

    checkStatus().catch(() => undefined);
  };

  const columns: TableProps<V1BcCustomersSearchGet200ResponseDataItemsInner>["columns"] =
    [
      {
        title: "CUSTOMER NO.",
        dataIndex: "no",
        width: 150,
      },
      {
        title: "CUSTOMER NAME",
        dataIndex: "name",
        render: (value) => value || "-",
      },
      {
        title: "BUSINESS REGISTRATION NO.",
        dataIndex: "businessRegistrationNumber",
        width: 220,
        render: (value) => value || "-",
      },
      {
        title: "EMAIL",
        dataIndex: "email",
        width: 220,
        render: (value) => value || "-",
      },
      {
        title: "PHONE",
        dataIndex: "phoneNo",
        width: 160,
        render: (value) => value || "-",
      },
      {
        title: statusColumnTitle,
        key: "localStatus",
        width: 130,
        render: (_, record) => {
          const isImported = Boolean(record.localStatus?.isImported);

          return isImported ? (
            <Tag color="blue">Imported</Tag>
          ) : (
            <Tag color="default">New</Tag>
          );
        },
      },
    ];

  const handleClose = () => {
    if (isImportBusy) return;
    stopPolling();
    setItems([]);
    setSelectedCustomerNos([]);
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Import Customer From BC"
      open={open}
      onCancel={handleClose}
      closable={!isImportBusy}
      maskClosable={!isImportBusy}
      width={1100}
      footer={[
        <Button key="cancel" onClick={handleClose} disabled={isImportBusy}>
          Close
        </Button>,
        <Button
          key="import"
          type="primary"
          loading={isImportBusy}
          disabled={!selectedCustomerNos.length || isImportBusy}
          onClick={() => {
            importMutation.mutate(
              { customerNos: selectedCustomerNos },
              {
                onSuccess: (data) => {
                  const useDebugStatus = isDebugImportEnabled;
                  if (!data?.jobId) {
                    refreshCustomerList();
                    notification.warning({
                      message: "Import Submitted",
                      description:
                        "Import was submitted but no job status was returned.",
                    });
                    return;
                  }

                  notification.info({
                    message: "Importing Customers",
                    description: "Selected BC customers are being imported.",
                  });
                  pollImportStatus(data.jobId, useDebugStatus);
                },
                onError: (error) => {
                  notification.error({
                    message: "Unable to Import Customers",
                    description:
                      error.response?.data?.message ??
                      error.message ??
                      "Failed to import selected customers.",
                  });
                },
              },
            );
          }}
        >
          Import Selected
        </Button>,
      ]}
    >
      <Form
        form={form}
        layout="vertical"
        disabled={searchMutation.isPending || isImportBusy}
        onFinish={(values) => searchMutation.mutate(values)}
      >
        <div className="grid grid-cols-1 gap-y-1.5 md:grid-cols-2 md:gap-x-4">
          <div>
            <div className={SEARCH_LABEL_CLASS}>Customer No.</div>
            <Form.Item name="customerNo" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="C-00001"
                allowClear
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Customer Name</div>
            <Form.Item name="customerName" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Customer name"
                allowClear
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Business Reg. No.</div>
            <Form.Item
              name="businessRegistrationNumber"
              className={SEARCH_FORM_ITEM_CLASS}
            >
              <Input
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Business reg. no."
                allowClear
              />
            </Form.Item>
          </div>
          <Form.Item className="mb-0! md:col-span-2">
            <Button
              className="h-11 min-w-36 rounded-md bg-primary px-6 text-sm font-medium leading-5 text-white hover:opacity-90!"
              size="middle"
              type="primary"
              htmlType="submit"
              icon={<SearchOutlined />}
              loading={searchMutation.isPending}
            >
              Search
            </Button>
          </Form.Item>
        </div>
        <Typography.Text className="mt-2 block text-xs font-medium text-orange-600">
          * Customer No. uses prefix search. Customer Name and Business Reg. No.
          use case-insensitive partial search in Business Central.
        </Typography.Text>
        {BC_CUSTOMER_IMPORT_DEBUG_ENABLED ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-orange-200 bg-orange-50 p-3">
            <Button
              size="small"
              type={isDebugMode ? "primary" : "default"}
              disabled={searchMutation.isPending || isImportBusy}
              onClick={() => {
                setIsDebugMode((value) => !value);
                clearImportResults();
              }}
            >
              Debug
            </Button>
            {isDebugMode ? (
              <Select<BcCustomerImportDebugScenario>
                className="min-w-56"
                size="small"
                value={debugScenario}
                disabled={searchMutation.isPending || isImportBusy}
                options={BC_CUSTOMER_IMPORT_DEBUG_SCENARIOS.map((scenario) => ({
                  label: BC_CUSTOMER_IMPORT_DEBUG_SCENARIO_LABEL[scenario],
                  value: scenario,
                }))}
                onChange={(value) => {
                  setDebugScenario(value);
                  clearImportResults();
                }}
              />
            ) : null}
            {isDebugMode ? (
              <Typography.Text className="text-xs text-orange-700">
                Debug mode uses local dummy data and does not call BC or BE.
              </Typography.Text>
            ) : null}
          </div>
        ) : null}
      </Form>

      <div className="mt-3 flex justify-end">
        <Typography.Text type="secondary">
          {selectedCustomerNos.length}/{MAX_IMPORT_SELECTION} selected
        </Typography.Text>
      </div>

      <Table
        className="mt-3"
        rowKey={(record) => record.no || ""}
        loading={searchMutation.isPending}
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 10, simple: true }}
        rowSelection={{
          selectedRowKeys: selectedCustomerNos,
          getCheckboxProps: (record) => ({
            disabled:
              isImportBusy ||
              !record.no ||
              Boolean(record.localStatus?.isImported) ||
              (!selectedCustomerNos.includes(record.no || "") &&
                selectedCustomerNos.length >= MAX_IMPORT_SELECTION),
          }),
          onChange: (keys) => setSelectedCustomerNos(keys.map(String)),
        }}
        scroll={{ x: 1000 }}
      />
    </Modal>
  );
};

export default BcCustomerImportModal;

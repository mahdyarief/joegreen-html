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
import type { ClipboardEvent, KeyboardEvent } from "react";
import Tag from "~/components/tag";
import {
  importBcItems,
  searchBcItems,
  type BcItemImportPayload,
  type BcItemSearchRow,
} from "~/queries/bc-integration";
import { queries } from "~/queries";
import {
  BC_ITEM_IMPORT_DEBUG_ENABLED,
  BC_ITEM_IMPORT_DEBUG_SCENARIO_LABEL,
  BC_ITEM_IMPORT_DEBUG_SCENARIOS,
  type BcItemImportDebugScenario,
  getDebugBcItemImportStatus,
  importDebugBcItems,
  searchDebugBcItems,
} from "./bc-item-import-debug";

type SearchValues = {
  no?: string;
  description?: string;
  thickness?: string;
  hollow?: string;
  diameter?: string;
  width?: string;
  length?: string;
  wiredNonWired?: string;
};

type BcItemSearchPreviewRow = BcItemSearchRow & {
  normalizedProductCode?: string | null;
  normalizedItemCode?: string | null;
  hasDimensionMismatch?: boolean;
};

interface BcItemImportModalProps {
  open: boolean;
  onClose: () => void;
}

const IMPORT_POLL_INTERVAL_MS = 5_000;
const IMPORT_POLL_TIMEOUT_MS = 60_000;
const MAX_IMPORT_SELECTION = 5;
const SEARCH_FORM_ITEM_CLASS =
  "mb-0! [&_.ant-form-item-control-input]:min-h-0";
const SEARCH_LABEL_CLASS = "mb-1 text-sm font-medium text-neutral-70";
const SEARCH_INPUT_CLASS =
  "h-11 rounded-md border-neutral-30 bg-white text-sm leading-5";

const BC_ITEM_STATUS_TOOLTIP = {
  NEW: "This BC item does not exist in E-Ordering yet and can be selected.",
  IMPORTED:
    "This BC item is already linked in E-Ordering and cannot be selected.",
  CONFLICT:
    "This BC item matches a local code with different source identity and needs review.",
  SKIPPED:
    "This BC item is not selectable. It may be a soft-deleted Product Master, an unsupported non-panel item, or a panel row whose prefix/dimensions/wire tail cannot be mapped yet.",
} as const;

const statusColumnTitle = (
  <div className="flex items-center gap-1">
    <span>STATUS</span>
    <Tooltip
      title={
        <div className="space-y-1">
          {Object.entries(BC_ITEM_STATUS_TOOLTIP).map(([status, message]) => (
            <div key={status}>
              <strong>{status}:</strong> {message}
            </div>
          ))}
        </div>
      }
    >
      <QuestionCircleOutlined className="cursor-help text-xs text-white/90" />
    </Tooltip>
  </div>
);

const normalizeNumber = (value: string | null | undefined) => {
  const sanitized = value?.replace(/\D/g, "") ?? "";
  if (!sanitized) return undefined;

  const parsed = Number(sanitized);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const digitControlKeys = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

const handleNumericKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
  if (
    digitControlKeys.has(event.key) ||
    event.ctrlKey ||
    event.metaKey ||
    /^\d$/.test(event.key)
  ) {
    return;
  }

  event.preventDefault();
};

const handleNumericPaste = (event: ClipboardEvent<HTMLInputElement>) => {
  if (/^\d+$/.test(event.clipboardData.getData("text"))) return;

  event.preventDefault();
};

const normalizeDigits = (value: unknown) =>
  typeof value === "string" ? value.replace(/\D/g, "") : value;

const DIMENSION_SEARCH_LABEL: Record<
  "thickness" | "hollow" | "diameter" | "width" | "length",
  string
> = {
  thickness: "Thickness (mm)",
  hollow: "Hollow",
  diameter: "Diameter (mm)",
  width: "Width (mm)",
  length: "Length (mm)",
};

const normalizeSearchValues = (values: SearchValues) => ({
  no: values.no?.trim() || undefined,
  description: values.description?.trim() || undefined,
  thickness: normalizeNumber(values.thickness),
  hollow: normalizeNumber(values.hollow),
  diameter: normalizeNumber(values.diameter),
  width: normalizeNumber(values.width),
  length: normalizeNumber(values.length),
  wiredNonWired: values.wiredNonWired?.trim() || undefined,
});

type ImportResultSummary = {
  foundItemNos?: unknown[];
  missingItemNos?: unknown[];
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
      description: "BC item import has finished processing.",
    };
  }

  const found = summary.foundItemNos?.length ?? 0;
  const missing = summary.missingItemNos?.length ?? 0;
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

type BcItemLocalStatus = NonNullable<
  BcItemSearchPreviewRow["localStatus"]
>["status"];

const getStatusTag = (status?: BcItemLocalStatus) => {
  switch (status) {
    case "IMPORTED":
      return <Tag color="blue">Imported</Tag>;
    case "CONFLICT":
      return <Tag color="red">Conflict</Tag>;
    case "SKIPPED":
      return (
        <Tooltip title={BC_ITEM_STATUS_TOOLTIP.SKIPPED}>
          <span className="inline-flex">
            <Tag color="default">Skipped</Tag>
          </span>
        </Tooltip>
      );
    default:
      return <Tag color="default">New</Tag>;
  }
};

const BcItemImportModal = ({ open, onClose }: BcItemImportModalProps) => {
  const [form] = Form.useForm<SearchValues>();
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [items, setItems] = useState<BcItemSearchPreviewRow[]>([]);
  const [selectedItemNos, setSelectedItemNos] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [debugScenario, setDebugScenario] =
    useState<BcItemImportDebugScenario>("success");

  const isDebugImportEnabled = BC_ITEM_IMPORT_DEBUG_ENABLED && isDebugMode;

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

  const refreshProductList = () => {
    queryClient.invalidateQueries({ queryKey: queries.products.list._def });
  };

  const clearImportResults = () => {
    setSelectedItemNos([]);
    setItems([]);
  };

  const searchMutation = useMutation({
    mutationFn: async (values: SearchValues) => {
      const filters = normalizeSearchValues(values);
      if (
        !filters.no &&
        !filters.description &&
        filters.thickness === undefined &&
        filters.hollow === undefined &&
        filters.diameter === undefined &&
        filters.width === undefined &&
        filters.length === undefined &&
        !filters.wiredNonWired
      ) {
        throw new Error("Fill at least one search field.");
      }

      if (isDebugImportEnabled) {
        return searchDebugBcItems(debugScenario, 50);
      }

      return searchBcItems({
        ...filters,
        limit: 50,
      });
    },
    meta: {
      invalidates: [],
    },
    onSuccess: (data) => {
      setItems(data?.items ?? []);
      setSelectedItemNos([]);
    },
    onError: (error) => {
      notification.error({
        message: "Unable to Search BC Items",
        description:
          error instanceof Error
            ? error.message
            : "Failed to search BC items. Please try again.",
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (payload: BcItemImportPayload) =>
      isDebugImportEnabled
        ? importDebugBcItems(payload, debugScenario)
        : importBcItems(payload),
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
        ? await getDebugBcItemImportStatus(jobId)
        : await queryClient.fetchQuery(
            queries.bcIntegration.itemImportStatus(jobId),
          );

      if (!response?.isFinished) return;

      stopPolling();
      setIsImporting(false);
      refreshProductList();

      if (response.state === "failed" || response.state === "unknown") {
        notification.error({
          message:
            response.state === "unknown"
              ? "Unable to Confirm Import Status"
              : "Import Failed",
          description:
            response.failedReason ||
            (response.state === "unknown"
              ? "The import job status is no longer available. Please refresh or search again to confirm the product data."
              : "BC item import failed. Please try again."),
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
      refreshProductList();
      notification.warning({
        message: "Import Still Processing",
        description:
          "The import is taking longer than expected. Please refresh the product list in a moment.",
      });
    }, IMPORT_POLL_TIMEOUT_MS);

    checkStatus().catch(() => undefined);
  };

  const columns: TableProps<BcItemSearchPreviewRow>["columns"] = [
    {
      title: "ITEM NO.",
      dataIndex: "no",
      width: 190,
    },
    {
      title: "DESCRIPTION",
      dataIndex: "description",
      render: (value) => value || "-",
    },
    {
      title: "DIMENSION",
      key: "dimension",
      width: 220,
      render: (_, record) => {
        const dimensionText =
          [
            record.thickness,
            record.diameter,
            record.hollow,
            record.width,
            record.length,
          ]
            .filter((value) => value !== null && value !== undefined)
            .join(" x ") || "-";

        return (
          <div className="flex flex-col gap-1">
            <span>{dimensionText}</span>
            {record.hasDimensionMismatch ? (
              <Tooltip
                title={
                  record.normalizedItemCode
                    ? `BC Item No differs from BC dimension fields. Import uses BC dimensions and maps to ${record.normalizedItemCode}.`
                    : "BC Item No differs from BC dimension fields. Import uses BC dimensions."
                }
              >
                <span className="inline-flex">
                  <Tag color="orange" className="w-fit" dot={false}>
                    Uses BC dimensions
                  </Tag>
                </span>
              </Tooltip>
            ) : null}
          </div>
        );
      },
    },
    {
      title: "UOM",
      dataIndex: "baseUOM",
      width: 100,
      render: (value) => value || "-",
    },
    {
      title: "WIRE",
      dataIndex: "wiredNonWired",
      width: 140,
      render: (value) => value || "-",
    },
    {
      title: statusColumnTitle,
      key: "localStatus",
      width: 130,
      render: (_, record) => getStatusTag(record.localStatus?.status),
    },
  ];

  const handleClose = () => {
    if (isImportBusy) return;
    stopPolling();
    setItems([]);
    setSelectedItemNos([]);
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Import Product From BC"
      open={open}
      onCancel={handleClose}
      closable={!isImportBusy}
      maskClosable={!isImportBusy}
      width={1200}
      footer={[
        <Button key="cancel" onClick={handleClose} disabled={isImportBusy}>
          Close
        </Button>,
        <Button
          key="import"
          type="primary"
          loading={isImportBusy}
          disabled={!selectedItemNos.length || isImportBusy}
          onClick={() => {
            importMutation.mutate(
              { itemNos: selectedItemNos },
              {
                onSuccess: (data) => {
                  const useDebugStatus = isDebugImportEnabled;
                  if (!data?.jobId) {
                    refreshProductList();
                    notification.warning({
                      message: "Import Submitted",
                      description:
                        "Import was submitted but no job status was returned.",
                    });
                    return;
                  }

                  notification.info({
                    message: "Importing Products",
                    description: "Selected BC items are being imported.",
                  });
                  pollImportStatus(data.jobId, useDebugStatus);
                },
                onError: (error) => {
                  notification.error({
                    message: "Unable to Import Products",
                    description:
                      error.response?.data?.message ??
                      error.message ??
                      "Failed to import selected BC items.",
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
        <div className="grid grid-cols-1 gap-y-1.5 md:grid-cols-3 md:gap-x-4">
          <div>
            <div className={SEARCH_LABEL_CLASS}>Item No.</div>
            <Form.Item name="no" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="PC070..."
                allowClear
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Description</div>
            <Form.Item name="description" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Description"
                allowClear
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Wire</div>
            <Form.Item name="wiredNonWired" className={SEARCH_FORM_ITEM_CLASS}>
              <Select
                className="h-11"
                size="middle"
                allowClear
                placeholder="Wired / Non-Wired"
                options={[
                  { label: "Wired", value: "Wired" },
                  { label: "Non-Wired", value: "Non-Wired" },
                ]}
              />
            </Form.Item>
          </div>
          {(["thickness", "hollow", "diameter", "width", "length"] as const).map(
            (field) => (
              <div key={field}>
                <div className={SEARCH_LABEL_CLASS}>
                  {DIMENSION_SEARCH_LABEL[field]}
                </div>
                <Form.Item
                  name={field}
                  className={SEARCH_FORM_ITEM_CLASS}
                  normalize={normalizeDigits}
                >
                  <Input
                    className={SEARCH_INPUT_CLASS}
                    size="middle"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    onKeyDown={handleNumericKeyDown}
                    onPaste={handleNumericPaste}
                    placeholder="0"
                    allowClear
                  />
                </Form.Item>
              </div>
            ),
          )}
          <Form.Item className="mb-0! md:col-span-3">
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
          * Item No. uses prefix search. Description uses case-insensitive
          partial search in Business Central.
        </Typography.Text>
        {BC_ITEM_IMPORT_DEBUG_ENABLED ? (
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
              <Select<BcItemImportDebugScenario>
                className="min-w-56"
                size="small"
                value={debugScenario}
                disabled={searchMutation.isPending || isImportBusy}
                options={BC_ITEM_IMPORT_DEBUG_SCENARIOS.map((scenario) => ({
                  label: BC_ITEM_IMPORT_DEBUG_SCENARIO_LABEL[scenario],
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
          {selectedItemNos.length}/{MAX_IMPORT_SELECTION} selected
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
          selectedRowKeys: selectedItemNos,
          getCheckboxProps: (record) => ({
            disabled:
              isImportBusy ||
              !record.no ||
              record.localStatus?.status !== "NEW" ||
              (!selectedItemNos.includes(record.no || "") &&
                selectedItemNos.length >= MAX_IMPORT_SELECTION),
          }),
          onChange: (keys) => setSelectedItemNos(keys.map(String)),
        }}
        scroll={{ x: 1100 }}
      />
    </Modal>
  );
};

export default BcItemImportModal;

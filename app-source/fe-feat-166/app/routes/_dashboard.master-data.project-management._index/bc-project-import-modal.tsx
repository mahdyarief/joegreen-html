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
import {
  importBcProjects,
  searchBcProjects,
  type BcProjectSearchRow,
} from "~/queries/bc-integration";
import { queries } from "~/queries";
import {
  BC_PROJECT_IMPORT_DEBUG_ENABLED,
  BC_PROJECT_IMPORT_DEBUG_SCENARIO_LABEL,
  BC_PROJECT_IMPORT_DEBUG_SCENARIOS,
  type BcProjectImportDebugScenario,
  getDebugBcProjectImportStatus,
  importDebugBcProjects,
  searchDebugBcProjects,
} from "./bc-project-import-debug";
import {
  PROJECT_BSO_STATUS,
  getProjectBsoStatusColor,
  getProjectBsoStatusLabel,
} from "./project-bso-status";

type SearchValues = {
  codePrefix?: string;
  bsoNoPrefix?: string;
  projectName?: string;
  customerNoPrefix?: string;
};

interface BcProjectImportModalProps {
  open: boolean;
  onClose: () => void;
}

const SEARCH_FORM_ITEM_CLASS =
  "mb-0! [&_.ant-form-item-control-input]:min-h-0";
const SEARCH_LABEL_CLASS = "mb-1 text-sm font-medium text-neutral-70";
const SEARCH_INPUT_CLASS =
  "h-11 rounded-md border-neutral-30 bg-white text-sm leading-5";
const IMPORT_POLL_INTERVAL_MS = 5_000;
const IMPORT_POLL_TIMEOUT_MS = 60_000;
const MAX_IMPORT_SELECTION = 5;

const PROJECT_STATUS_TOOLTIP = {
  imported:
    "This BC project already exists in E-Ordering and cannot be selected for import.",
  new: "This BC project does not exist in E-Ordering yet and can be selected for import.",
  completed:
    "This BSO is completed in BC and cannot be selected for new Project import.",
  unsupported:
    "This BSO status is not supported for new Project import. Please sync/check BC status before importing.",
} as const;

const statusColumnTitle = (
  <div className="flex items-center gap-1">
    <span>STATUS</span>
    <Tooltip
      title={
        <div className="space-y-1">
          <div>
            <strong>New:</strong> {PROJECT_STATUS_TOOLTIP.new}
          </div>
          <div>
            <strong>Imported:</strong> {PROJECT_STATUS_TOOLTIP.imported}
          </div>
          <div>
            <strong>Completed:</strong> {PROJECT_STATUS_TOOLTIP.completed}
          </div>
          <div>
            <strong>Unknown:</strong> {PROJECT_STATUS_TOOLTIP.unsupported}
          </div>
        </div>
      }
    >
      <QuestionCircleOutlined className="cursor-help text-xs text-white/90" />
    </Tooltip>
  </div>
);

const normalizeSearchValues = (values: SearchValues) => ({
  codePrefix: values.codePrefix?.trim() || undefined,
  bsoNoPrefix: values.bsoNoPrefix?.trim() || undefined,
  projectName: values.projectName?.trim() || undefined,
  customerNoPrefix: values.customerNoPrefix?.trim() || undefined,
});

type ImportResultSummary = {
  selectedBsoNos?: unknown[];
  foundBsoNos?: unknown[];
  missingBsoNos?: unknown[];
  imported?: number;
  alreadyImported?: number;
  skipped?: number;
  conflicted?: number;
  failed?: number;
  synced?: number;
  merged?: number;
  skippedCompletedBsos?: number;
  skippedUnsupportedStatusBsos?: number;
};

const toNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const isProjectAlreadyImported = (record: BcProjectSearchRow) =>
  Boolean(record.localStatus?.isImported || record.localStatus?.projectId);

/** Manual import only creates new Projects from orderable BSO status. */
const isProjectBsoStatusImportable = (record: BcProjectSearchRow) =>
  record.bsoStatus === PROJECT_BSO_STATUS.IN_PROGRESS;

/** Explains why a BC project candidate cannot be selected in the modal. */
const getProjectImportDisableReason = (record: BcProjectSearchRow) => {
  if (!record.no) return "Missing BSO No.";
  if (isProjectAlreadyImported(record)) return PROJECT_STATUS_TOOLTIP.imported;
  if (record.bsoStatus === PROJECT_BSO_STATUS.COMPLETED) {
    return PROJECT_STATUS_TOOLTIP.completed;
  }
  if (!isProjectBsoStatusImportable(record)) {
    return PROJECT_STATUS_TOOLTIP.unsupported;
  }
  return undefined;
};

/** Keeps status labels consistent between row state and checkbox behavior. */
const getProjectImportStatusTag = (record: BcProjectSearchRow) => {
  if (isProjectAlreadyImported(record)) {
    return <Tag color="blue">Imported</Tag>;
  }
  if (record.bsoStatus === PROJECT_BSO_STATUS.COMPLETED) {
    return <Tag color="orange">Completed</Tag>;
  }
  if (!isProjectBsoStatusImportable(record)) {
    return <Tag color="red">Unknown</Tag>;
  }
  return <Tag color="default">New</Tag>;
};

const getErrorDescription = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } }; message?: string })
    ?.response?.data?.message ??
  (error as { message?: string })?.message ??
  fallback;

const getImportResultSummary = (result: unknown) => {
  const summary = (result as { summary?: ImportResultSummary } | null)?.summary;

  if (!summary) {
    return {
      hasWarning: false,
      description: "BC project import has finished processing.",
    };
  }

  const selected = summary.selectedBsoNos?.length ?? 0;
  const found = summary.foundBsoNos?.length ?? 0;
  const missing = summary.missingBsoNos?.length ?? 0;
  const imported = toNumber(summary.imported ?? summary.synced);
  const alreadyImported = toNumber(summary.alreadyImported ?? summary.merged);
  const skipped = toNumber(summary.skipped);
  const conflicted = toNumber(summary.conflicted);
  const failed = toNumber(summary.failed);
  const skippedCompleted = toNumber(summary.skippedCompletedBsos);
  const skippedUnsupported = toNumber(summary.skippedUnsupportedStatusBsos);
  const hasWarning =
    missing > 0 ||
    skipped > 0 ||
    conflicted > 0 ||
    failed > 0 ||
    skippedCompleted > 0 ||
    skippedUnsupported > 0;

  return {
    hasWarning,
    description: [
      `Selected ${selected}`,
      `found ${found}`,
      `imported ${imported}`,
      `already imported ${alreadyImported}`,
      `missing ${missing}`,
      `conflict ${conflicted}`,
      `skipped ${skipped}`,
      `completed skipped ${skippedCompleted}`,
      `unsupported status skipped ${skippedUnsupported}`,
      `failed ${failed}`,
    ].join(", "),
  };
};

const BcProjectImportModal = ({ open, onClose }: BcProjectImportModalProps) => {
  const [form] = Form.useForm<SearchValues>();
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [items, setItems] = useState<BcProjectSearchRow[]>([]);
  const [selectedBsoNos, setSelectedBsoNos] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [debugScenario, setDebugScenario] =
    useState<BcProjectImportDebugScenario>("success");

  const isDebugImportEnabled =
    BC_PROJECT_IMPORT_DEBUG_ENABLED && isDebugMode;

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

  const refreshProjectList = () => {
    queryClient.invalidateQueries({ queryKey: queries.projects.list._def });
  };

  const clearImportResults = () => {
    setItems([]);
    setSelectedBsoNos([]);
  };

  const searchMutation = useMutation({
    mutationFn: async (values: SearchValues) => {
      const filters = normalizeSearchValues(values);
      if (
        !filters.codePrefix &&
        !filters.bsoNoPrefix &&
        !filters.projectName &&
        !filters.customerNoPrefix
      ) {
        throw new Error("Fill at least one search field.");
      }

      if (isDebugImportEnabled) {
        return searchDebugBcProjects(debugScenario, 50);
      }

      return searchBcProjects({
        ...filters,
        limit: 50,
      });
    },
    meta: {
      invalidates: [],
    },
    onSuccess: (data) => {
      setItems(data?.items?.filter((item) => Boolean(item.no)) ?? []);
      setSelectedBsoNos([]);
    },
    onError: (error) => {
      notification.error({
        message: "Unable to Search BC Projects",
        description: getErrorDescription(
          error,
          "Failed to search BC projects. Please try again.",
        ),
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (payload: Parameters<typeof importBcProjects>[0]) =>
      isDebugImportEnabled
        ? importDebugBcProjects(payload, debugScenario)
        : importBcProjects(payload),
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
        ? await getDebugBcProjectImportStatus(jobId)
        : await queryClient.fetchQuery(
            queries.bcIntegration.projectImportStatus(jobId),
          );

      if (!response?.isFinished) return;

      stopPolling();
      setIsImporting(false);
      refreshProjectList();

      if (response.state === "failed" || response.state === "unknown") {
        notification.error({
          message:
            response.state === "unknown"
              ? "Unable to Confirm Import Status"
              : "Import Failed",
          description:
            response.failedReason ||
            (response.state === "unknown"
              ? "The import job status is no longer available. Please refresh or search again to confirm the project data."
              : "BC project import failed. Please try again."),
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
          description: getErrorDescription(
            error,
            "Failed to check import status.",
          ),
        });
      });
    }, IMPORT_POLL_INTERVAL_MS);

    pollTimeoutRef.current = setTimeout(() => {
      stopPolling();
      setIsImporting(false);
      refreshProjectList();
      notification.warning({
        message: "Import Still Processing",
        description:
          "The import is taking longer than expected. Please refresh the project list in a moment.",
      });
    }, IMPORT_POLL_TIMEOUT_MS);

    checkStatus().catch(() => undefined);
  };

  const columns: TableProps<BcProjectSearchRow>["columns"] = [
    {
      title: "PROJECT CODE",
      dataIndex: "projectCode",
      width: 180,
      render: (value) => value || "-",
    },
    {
      title: "BSO NO",
      dataIndex: "no",
      width: 180,
      render: (value) => value || "-",
    },
    {
      title: "PROJECT NAME",
      dataIndex: "displayName",
      width: 260,
      render: (value, record) =>
        value || record.projectName || record.projectCode || record.no || "-",
    },
    {
      title: "CUSTOMER NO.",
      dataIndex: "sellToCustomerNo",
      width: 145,
      render: (value) => value || "-",
    },
    {
      title: "BSO STATUS",
      dataIndex: "bsoStatus",
      width: 145,
      render: (value) =>
        value ? (
          <Tag color={getProjectBsoStatusColor(value)}>
            {getProjectBsoStatusLabel(value)}
          </Tag>
        ) : (
          <Tag color="red">Unknown</Tag>
        ),
    },
    {
      title: statusColumnTitle,
      key: "localStatus",
      width: 120,
      render: (_, record) => getProjectImportStatusTag(record),
    },
  ];

  const handleClose = () => {
    if (isImportBusy) return;
    stopPolling();
    setItems([]);
    setSelectedBsoNos([]);
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Import Projects From BC"
      width="min(1180px, calc(100vw - 32px))"
      onCancel={handleClose}
      closable={!isImportBusy}
      maskClosable={!isImportBusy}
      footer={[
        <Button key="close" onClick={handleClose} disabled={isImportBusy}>
          Close
        </Button>,
        <Button
          key="import"
          type="primary"
          loading={isImportBusy}
          disabled={!selectedBsoNos.length || isImportBusy}
          onClick={() => {
            importMutation.mutate(
              { bsoNos: selectedBsoNos },
              {
                onSuccess: (data) => {
                  const useDebugStatus = isDebugImportEnabled;
                  if (!data?.jobId) {
                    refreshProjectList();
                    notification.warning({
                      message: "Import Submitted",
                      description:
                        "Import was submitted but no job status was returned.",
                    });
                    return;
                  }

                  notification.info({
                    message: "Importing Projects",
                    description: "Selected BC projects are being imported.",
                  });
                  pollImportStatus(data.jobId, useDebugStatus);
                },
                onError: (error) => {
                  notification.error({
                    message: "Unable to Import Projects",
                    description: getErrorDescription(
                      error,
                      "Failed to import selected projects.",
                    ),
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
            <div className={SEARCH_LABEL_CLASS}>Project Code</div>
            <Form.Item name="codePrefix" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                allowClear
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Project code"
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>BSO No</div>
            <Form.Item name="bsoNoPrefix" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                allowClear
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="BSO no"
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Project Name</div>
            <Form.Item name="projectName" className={SEARCH_FORM_ITEM_CLASS}>
              <Input
                allowClear
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Project name"
              />
            </Form.Item>
          </div>
          <div>
            <div className={SEARCH_LABEL_CLASS}>Customer No.</div>
            <Form.Item
              name="customerNoPrefix"
              className={SEARCH_FORM_ITEM_CLASS}
            >
              <Input
                allowClear
                className={SEARCH_INPUT_CLASS}
                size="middle"
                placeholder="Customer no."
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
              disabled={isImportBusy}
            >
              Search
            </Button>
          </Form.Item>
        </div>
      </Form>

      <Typography.Text className="mt-2 block text-xs font-medium text-orange-600">
        * Project Code, BSO No, and Customer No. use prefix search. Project Name
        uses case-insensitive partial search in Business Central.
      </Typography.Text>
      {BC_PROJECT_IMPORT_DEBUG_ENABLED ? (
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
            <Select<BcProjectImportDebugScenario>
              className="min-w-56"
              size="small"
              value={debugScenario}
              disabled={searchMutation.isPending || isImportBusy}
              options={BC_PROJECT_IMPORT_DEBUG_SCENARIOS.map((scenario) => ({
                label: BC_PROJECT_IMPORT_DEBUG_SCENARIO_LABEL[scenario],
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

      <div className="mt-3 flex justify-end">
        <Typography.Text type="secondary">
          {selectedBsoNos.length}/{MAX_IMPORT_SELECTION} selected
        </Typography.Text>
      </div>

      <Table<BcProjectSearchRow>
        className="mt-3"
        rowKey="no"
        columns={columns}
        dataSource={items}
        loading={searchMutation.isPending || isImportBusy}
        pagination={{ pageSize: 10, simple: true }}
        scroll={{ x: 1030 }}
        rowSelection={{
          selectedRowKeys: selectedBsoNos,
          preserveSelectedRowKeys: true,
          onChange: (selectedKeys) => {
            setSelectedBsoNos(selectedKeys.map(String));
          },
          getCheckboxProps: (record) => {
            const isSelected = Boolean(
              record.no && selectedBsoNos.includes(record.no),
            );
            const reachedLimit =
              selectedBsoNos.length >= MAX_IMPORT_SELECTION && !isSelected;
            const disabledReason = getProjectImportDisableReason(record);

            return {
              disabled:
                isImportBusy || Boolean(disabledReason) || reachedLimit,
              title:
                disabledReason ??
                (reachedLimit
                  ? `Maximum ${MAX_IMPORT_SELECTION} projects can be selected.`
                  : undefined),
            };
          },
        }}
      />
    </Modal>
  );
};

export default BcProjectImportModal;

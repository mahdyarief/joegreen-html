import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  EyeOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
  type TableProps,
} from "antd";
import type { ReactNode } from "react";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownIcon from "~/assets/arrow-down";
import SearchIcon from "~/assets/search-icon";
import Tag from "~/components/tag";
import { queries } from "~/queries";
import {
  retryBcIntegrationLog,
  type BcIntegrationLogDetailData,
  type BcIntegrationLogRow,
} from "~/queries/bc-integration";
import {
  actionOptions,
  columnHelpText,
  directionOptions,
  domainOptions,
  getBcIntegrationLogStatusColor,
  searchFieldOptions,
  searchFieldPlaceholders,
  statusHelpText,
  statusOptions,
  summaryCardThemes,
  type BcIntegrationLogAction,
  type BcIntegrationLogDirection,
  type BcIntegrationLogDomain,
  type BcIntegrationLogStatus,
  type SummaryCardKey,
} from "./integration-log-constants";
import useBcIntegrationLogSearchParams from "./hooks/useBcIntegrationLogSearchParams";

const { RangePicker } = DatePicker;
const { Text, Title } = Typography;

type BcIntegrationLogDetailRow = {
  id: string;
  label: string;
  status: BcIntegrationLogStatus;
  message: string;
  reference?: string;
};

type BcIntegrationLog = {
  id: string;
  createdAt?: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  activityLabel: string;
  direction?: BcIntegrationLogDirection;
  directionLabel: string;
  domain?: BcIntegrationLogDomain;
  action?: BcIntegrationLogAction;
  triggerType?: string;
  status: BcIntegrationLogStatus;
  statusLabel: string;
  summaryText: string;
  triggeredByLabel: string;
  retryable: boolean;
  retryDisabledReason?: string | null;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
  technicalReference?: string;
  detailRows: BcIntegrationLogDetailRow[];
};

type BcIntegrationLogApiLike = Partial<BcIntegrationLogRow> & {
  id?: string | number;
  actions?: {
    canRetry?: boolean;
    retryDisabledReason?: string | null;
  };
};

const statusTooltipTitle = (
  <div className="space-y-1">
    <div className="font-semibold">{columnHelpText.status}</div>
    <div>
      <strong>Pending:</strong> {statusHelpText.PENDING}
    </div>
    <div>
      <strong>Processing:</strong> {statusHelpText.PROCESSING}
    </div>
    <div>
      <strong>Successful:</strong> {statusHelpText.SUCCESS}
    </div>
    <div>
      <strong>Partially successful:</strong>{" "}
      {statusHelpText.PARTIAL_SUCCESS}
    </div>
    <div>
      <strong>Failed:</strong> {statusHelpText.FAILED}
    </div>
    <div>
      <strong>Retry scheduled:</strong> {statusHelpText.RETRY_SCHEDULED}
    </div>
    <div>
      <strong>Cancelled:</strong> {statusHelpText.CANCELLED}
    </div>
    <div>
      <strong>Skipped:</strong> {statusHelpText.SKIPPED}
    </div>
  </div>
);

function formatDateTime(value?: string) {
  return value ? dayjs(value).format("DD MMM YYYY HH:mm") : "-";
}

function optionalFilter(value: string) {
  return value && value !== "ALL" ? value : undefined;
}

function parseDateRange(dateRange: string) {
  const [from, to] = dateRange.split(",");
  return {
    createdFrom: from ? dayjs(from).startOf("day").toISOString() : undefined,
    createdTo: to ? dayjs(to).endOf("day").toISOString() : undefined,
  };
}

function buildSummaryText(record: {
  totalCount?: number;
  successCount?: number;
  failedCount?: number;
  skippedCount?: number;
}) {
  const total = record.totalCount ?? 0;
  const success = record.successCount ?? 0;
  const failed = record.failedCount ?? 0;
  const skipped = record.skippedCount ?? 0;

  if (total <= 0) return "No item-level counts recorded";
  if (failed > 0 || skipped > 0) {
    return `${success} successful, ${failed} failed, ${skipped} skipped`;
  }

  return `${success} successful`;
}

function mapApiLogToUi(record: BcIntegrationLogApiLike): BcIntegrationLog {
  const isResourceSyncSuperseded = record.lastErrorCode === "RESOURCE_SYNC_SUPERSEDED";
  const status = (isResourceSyncSuperseded ? "SKIPPED" : record.displayStatus ?? record.status ?? "PENDING") as BcIntegrationLogStatus;
  const sourceReference =
    record.sourceType && record.sourceId
      ? `${record.sourceType} #${record.sourceId}`
      : undefined;
  const tableReference =
    record.referenceType && record.referenceId
      ? `${record.referenceType} #${record.referenceId}`
      : undefined;

  return {
    id: String(record.id ?? ""),
    createdAt: record.createdAt,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    activityLabel: record.activityLabel ?? "-",
    direction: record.direction as BcIntegrationLogDirection,
    directionLabel: record.directionLabel ?? "-",
    domain: record.domain as BcIntegrationLogDomain,
    action: record.action as BcIntegrationLogAction,
    triggerType: record.triggerType,
    status,
    statusLabel: isResourceSyncSuperseded ? "Skipped" : record.displayStatusLabel ?? record.statusLabel ?? status,
    summaryText: isResourceSyncSuperseded ? "Resource Sync superseded by a newer attempt" : buildSummaryText(record),
    triggeredByLabel: record.triggerTypeLabel ?? "-",
    retryable: isResourceSyncSuperseded ? false : Boolean(record.actions?.canRetry),
    retryDisabledReason: record.actions?.retryDisabledReason,
    totalCount: record.totalCount ?? 0,
    successCount: record.successCount ?? 0,
    failedCount: record.failedCount ?? 0,
    skippedCount: record.skippedCount ?? 0,
    lastErrorCode: record.lastErrorCode,
    lastErrorMessage: record.lastErrorMessage,
    technicalReference: tableReference ?? sourceReference,
    detailRows: [],
  };
}

function mapDetailRows(detail?: BcIntegrationLogDetailData): BcIntegrationLogDetailRow[] {
  const outbox = detail?.details?.outbox;
  const outboxRows = outbox
    ? [
        {
          id: `outbox-${outbox.id ?? "push"}`,
          label:
            outbox.flowType === "PRODUCTION_ENTRY"
              ? "Production Output"
              : outbox.flowType === "SO_STAGING"
                ? "Sales Order Push"
                : "BC Push",
          status: (outbox.status ?? "PENDING") as BcIntegrationLogStatus,
          message:
            outbox.lastErrorMessage ||
            outbox.lastErrorCode ||
            (outbox.bcEntryNo
              ? `BC entry no: ${outbox.bcEntryNo}`
              : outbox.bcDocumentNo
                ? `BC document no: ${outbox.bcDocumentNo}`
                : "Outbox processed."),
          reference:
            outbox.bcEntryNo ||
            outbox.bcDocumentNo ||
            outbox.idempotencyKey ||
            (outbox.id ? `Outbox #${outbox.id}` : undefined),
        },
      ]
    : [];

  const syncRows =
    detail?.details?.syncLogs?.map((row) => ({
      id: `sync-${row.id}`,
      label: row.externalNo || row.externalKey || `${row.entityType ?? "Record"} #${row.id}`,
      status: (row.status === "SYNCED" || row.status === "MERGED"
        ? "SUCCESS"
        : row.status === "CONFLICT"
          ? "PARTIAL_SUCCESS"
          : row.status === "SKIPPED"
            ? "SKIPPED"
            : row.status ?? "FAILED") as BcIntegrationLogStatus,
      message: row.message || row.reasonCode || "-",
      reference: row.localEntityId || row.externalKey,
    })) ?? [];

  const soRows =
    detail?.details?.soStagingEntries?.map((row) => ({
      id: `so-${row.id}`,
      label: `${row.externalDocumentNo ?? "Order"} / line ${row.blanketOrderLineNo ?? "-"}`,
      status: (row.status ?? "PENDING") as BcIntegrationLogStatus,
      message:
        row.lastErrorMessage ||
        row.lastErrorCode ||
        (row.bcStagingId ? "Staging entry was created in BC." : "-"),
      reference: row.bcStagingId
        ? `BC staging id: ${row.bcStagingId}`
        : row.blanketOrderNo,
    })) ?? [];

  return [...outboxRows, ...syncRows, ...soRows];
}

function ColumnTitle({
  label,
  helpText,
}: {
  label: string;
  helpText: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <span>{label}</span>
      <Tooltip title={helpText}>
        <InfoCircleOutlined className="text-xs opacity-80" />
      </Tooltip>
    </span>
  );
}

function getRetryButtonStyle(retryable: boolean) {
  return retryable
    ? {
        backgroundColor: "#fff7f7",
        borderColor: "#fecaca",
        color: "#ef4444",
      }
    : {
        backgroundColor: "#ffffff",
        borderColor: "#e5e7eb",
        color: "#9ca3af",
      };
}

function SummaryCard({
  cardKey,
  value,
}: {
  cardKey: SummaryCardKey;
  value: number;
}) {
  const theme = summaryCardThemes[cardKey];
  const Icon = theme.icon;

  return (
    <Card
      className="h-full overflow-hidden"
      style={{ borderColor: theme.borderColor }}
      styles={{
        body: {
          minHeight: 112,
          padding: 20,
          borderLeft: `4px solid ${theme.accentColor}`,
        },
      }}
    >
      <div className="flex h-full items-center gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md"
          style={{
            backgroundColor: theme.iconBackground,
            color: theme.accentColor,
            fontSize: 20,
          }}
        >
          <Icon />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <Text
            className="font-medium"
            style={{
              color: "#4b5563",
              fontSize: 14,
              fontWeight: 600,
              lineHeight: "20px",
            }}
          >
            {theme.title}
          </Text>
          <div
            className="font-bold"
            style={{
              color: "#111827",
              fontSize: 28,
              lineHeight: "34px",
            }}
          >
            {value}
          </div>
          <Text
            style={{
              color: "#9ca3af",
              fontSize: 13,
              lineHeight: "18px",
            }}
          >
            {theme.helperText}
          </Text>
        </div>
      </div>
    </Card>
  );
}

const IntegrationLogList = () => {
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const { params, updateParams, updatePaginationParams } =
    useBcIntegrationLogSearchParams();
  const [selectedLog, setSelectedLog] = useState<BcIntegrationLog | null>(null);

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined, { replace: true });
  }, 500);

  const dateFilters = useMemo(
    () => parseDateRange(params.dateRange),
    [params.dateRange],
  );

  const logFilters = useMemo(
    () => ({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search || undefined,
      searchField: params.searchField,
      status: optionalFilter(params.status),
      direction: optionalFilter(params.direction),
      domain: optionalFilter(params.domain),
      action: optionalFilter(params.action),
      createdFrom: dateFilters.createdFrom,
      createdTo: dateFilters.createdTo,
    }),
    [
      dateFilters.createdFrom,
      dateFilters.createdTo,
      params.action,
      params.direction,
      params.domain,
      params.page,
      params.pageSize,
      params.search,
      params.searchField,
      params.status,
    ],
  );

  const summaryFilters = useMemo(
    () => ({
      search: logFilters.search,
      searchField: logFilters.searchField,
      status: logFilters.status,
      direction: logFilters.direction,
      domain: logFilters.domain,
      action: logFilters.action,
      createdFrom: logFilters.createdFrom,
      createdTo: logFilters.createdTo,
    }),
    [logFilters],
  );

  const logsQuery = useQuery({
    ...queries.bcIntegration.logs(logFilters),
  });
  const summaryQuery = useQuery({
    ...queries.bcIntegration.logSummary(summaryFilters),
  });
  const detailQuery = useQuery({
    ...queries.bcIntegration.logDetail(selectedLog?.id ?? ""),
    enabled: Boolean(selectedLog?.id),
  });

  const retryMutation = useMutation({
    mutationFn: retryBcIntegrationLog,
    onSuccess: () => {
      notification.success({
        message: "Retry queued",
        description: "The BC integration activity has been queued for retry.",
      });
      queryClient.invalidateQueries({
        queryKey: queries.bcIntegration.logs(logFilters).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: queries.bcIntegration.logSummary(summaryFilters).queryKey,
      });
      if (selectedLog?.id) {
        queryClient.invalidateQueries({
          queryKey: queries.bcIntegration.logDetail(selectedLog.id).queryKey,
        });
      }
    },
    onError: () => {
      notification.error({
        message: "Retry failed",
        description: "The activity could not be queued for retry.",
      });
    },
  });

  const records = useMemo(
    () => logsQuery.data?.records?.map(mapApiLogToUi) ?? [],
    [logsQuery.data?.records],
  );
  const selectedLogDetailRows = useMemo(
    () => mapDetailRows(detailQuery.data),
    [detailQuery.data],
  );
  const detailRun = detailQuery.data?.run
    ? mapApiLogToUi(detailQuery.data.run)
    : selectedLog;
  const activeDetailLog = detailRun
    ? {
        ...detailRun,
        detailRows: selectedLogDetailRows,
      }
    : selectedLog;
  const summary = {
    total: summaryQuery.data?.totalCount ?? logsQuery.data?.count ?? 0,
    processing:
      (summaryQuery.data?.pendingCount ?? 0) +
      (summaryQuery.data?.processingCount ?? 0),
    partial: summaryQuery.data?.partialSuccessCount ?? 0,
    failed:
      (summaryQuery.data?.failedCount ?? 0) +
      (summaryQuery.data?.retryScheduledCount ?? 0),
  };

  const handleRetry = (record: BcIntegrationLog) => {
    if (!record.retryable || retryMutation.isPending) return;
    retryMutation.mutate(record.id);
  };

  const columns: TableProps<BcIntegrationLog>["columns"] = [
    {
      title: "TIME",
      dataIndex: "createdAt",
      width: 160,
      render: (value) => <Text className="font-semibold">{formatDateTime(value)}</Text>,
    },
    {
      title: (
        <ColumnTitle label="ACTIVITY" helpText={columnHelpText.activity} />
      ),
      dataIndex: "activityLabel",
      width: 260,
      render: (value, record) => (
        <div className="flex flex-col gap-1">
          <Text className="font-semibold">{value}</Text>
          <Text type="secondary" className="text-xs">
            {(record.domain ?? "-").replaceAll("_", " ")} / {record.action ?? "-"}
          </Text>
        </div>
      ),
    },
    {
      title: (
        <ColumnTitle label="DIRECTION" helpText={columnHelpText.direction} />
      ),
      dataIndex: "directionLabel",
      width: 170,
    },
    {
      title: <ColumnTitle label="STATUS" helpText={statusTooltipTitle} />,
      dataIndex: "status",
      width: 170,
      render: (_, record) => (
        <Tag color={getBcIntegrationLogStatusColor(record.status)}>{record.statusLabel}</Tag>
      ),
    },
    {
      title: <ColumnTitle label="SUMMARY" helpText={columnHelpText.summary} />,
      dataIndex: "summaryText",
      render: (value, record) => (
        <div className="flex flex-col gap-1">
          <Text>{value}</Text>
          {record.totalCount > 0 && (
            <Text type="secondary" className="text-xs">
              Total {record.totalCount} | Success {record.successCount} |
              Failed {record.failedCount} | Skipped {record.skippedCount}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: (
        <ColumnTitle
          label="TRIGGERED BY"
          helpText={columnHelpText.triggeredBy}
        />
      ),
      dataIndex: "triggeredByLabel",
      width: 150,
    },
    {
      title: <ColumnTitle label="ACTIONS" helpText={columnHelpText.actions} />,
      key: "actions",
      width: 130,
      align: "center",
      render: (_, record) => (
        <Space>
          <Tooltip title="View integration details">
            <Button
              title="Detail"
              size="small"
              color="primary"
              variant="outlined"
              icon={<EyeOutlined />}
              onClick={() => setSelectedLog(record)}
            />
          </Tooltip>
          <Tooltip
            title={
              record.retryable
                ? "Retry this failed activity"
                : record.retryDisabledReason ||
                  "Retry is not available for this activity"
            }
          >
            <span>
              <Button
                title="Retry"
                size="small"
                icon={<ReloadOutlined />}
                loading={retryMutation.isPending}
                style={{
                  ...getRetryButtonStyle(record.retryable),
                  cursor: record.retryable ? "pointer" : "not-allowed",
                }}
                onClick={() => handleRetry(record)}
              />
            </span>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div className="section py-6 flex flex-col gap-6">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <SummaryCard cardKey="total" value={summary.total} />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <SummaryCard cardKey="processing" value={summary.processing} />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <SummaryCard cardKey="partial" value={summary.partial} />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <SummaryCard cardKey="failed" value={summary.failed} />
        </Col>
      </Row>

      <div className="border-b bg-white py-4">
        <Form
          variant="filled"
          initialValues={{
            search: params.search,
            searchField: params.searchField,
            status: params.status,
            direction: params.direction,
            domain: params.domain,
            action: params.action,
          }}
        >
          <div className="flex flex-col gap-4">
            <Row gutter={[16, 16]} align="middle">
              <Col xs={24} lg={14}>
                <Space.Compact block>
                  <Form.Item
                    name="searchField"
                    noStyle
                  >
                    <Select
                      aria-label="Search field"
                      suffixIcon={<ArrowDownIcon className="size-6" />}
                      options={searchFieldOptions}
                      value={params.searchField}
                      style={{ flex: "0 0 168px", width: 168 }}
                      onChange={(value) => updateParams("searchField", value)}
                    />
                  </Form.Item>
                  <Form.Item
                    name="search"
                    noStyle
                  >
                    <Input
                      allowClear
                      prefix={<SearchIcon className="size-6" />}
                      placeholder={searchFieldPlaceholders[params.searchField]}
                      style={{ minWidth: 0 }}
                      onChange={(event) => updateKeyword(event.target.value)}
                    />
                  </Form.Item>
                </Space.Compact>
              </Col>
              <Col xs={24} lg={10}>
                <Form.Item style={{ marginBottom: 0 }}>
                  <RangePicker
                    className="w-full"
                    placeholder={["Start date", "End date"]}
                    onChange={(values) => {
                      const formatted =
                        values && values.length === 2
                          ? `${values[0]?.format("YYYY-MM-DD")},${values[1]?.format("YYYY-MM-DD")}`
                          : undefined;
                      updateParams("dateRange", formatted);
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={[16, 16]} align="middle">
              <Col xs={24} sm={12} xl={6}>
                <Form.Item name="status" style={{ marginBottom: 0 }}>
                  <Select
                    suffixIcon={<ArrowDownIcon className="size-6" />}
                    placeholder="Status"
                    options={statusOptions}
                    value={params.status}
                    onChange={(value) => updateParams("status", value)}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} xl={6}>
                <Form.Item name="direction" style={{ marginBottom: 0 }}>
                  <Select
                    suffixIcon={<ArrowDownIcon className="size-6" />}
                    placeholder="Direction"
                    options={directionOptions}
                    value={params.direction}
                    onChange={(value) => updateParams("direction", value)}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} xl={6}>
                <Form.Item name="domain" style={{ marginBottom: 0 }}>
                  <Select
                    suffixIcon={<ArrowDownIcon className="size-6" />}
                    placeholder="Data"
                    options={domainOptions}
                    value={params.domain}
                    onChange={(value) => updateParams("domain", value)}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} xl={6}>
                <Form.Item name="action" style={{ marginBottom: 0 }}>
                  <Select
                    suffixIcon={<ArrowDownIcon className="size-6" />}
                    placeholder="Action"
                    options={actionOptions}
                    value={params.action}
                    onChange={(value) => updateParams("action", value)}
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      </div>

      <Table<BcIntegrationLog>
        rowKey="id"
        columns={columns}
        dataSource={records}
        loading={logsQuery.isPending || logsQuery.isFetching}
        pagination={{
          total: logsQuery.data?.count ?? 0,
          current: params.page,
          pageSize: params.pageSize,
          simple: true,
          showQuickJumper: true,
          showSizeChanger: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (page, pageSize) =>
            updatePaginationParams({
              page,
              pageSize,
            }),
        }}
        locale={{
          emptyText: <Empty description="No BC integration activity yet" />,
        }}
        scroll={{ x: 1300 }}
      />

      <Modal
        title="BC Activity Detail"
        open={Boolean(selectedLog)}
        onCancel={() => setSelectedLog(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedLog(null)}>
            Close
          </Button>,
          <Button
            key="retry"
            danger
            disabled={!activeDetailLog?.retryable}
            icon={<ReloadOutlined />}
            loading={retryMutation.isPending}
            onClick={() => activeDetailLog && handleRetry(activeDetailLog)}
          >
            Retry
          </Button>,
        ]}
        width={860}
      >
        {activeDetailLog && (
          <div className="flex flex-col gap-5">
            <Descriptions
              bordered
              size="small"
              column={2}
              items={[
                {
                  key: "activity",
                  label: "Activity",
                  children: activeDetailLog.activityLabel,
                },
                {
                  key: "status",
                  label: "Status",
                  children: (
                    <Tag color={getBcIntegrationLogStatusColor(activeDetailLog.status)}>
                      {activeDetailLog.statusLabel}
                    </Tag>
                  ),
                },
                {
                  key: "direction",
                  label: "Direction",
                  children: activeDetailLog.directionLabel,
                },
                {
                  key: "triggeredBy",
                  label: "Triggered by",
                  children: activeDetailLog.triggeredByLabel,
                },
                {
                  key: "createdAt",
                  label: "Created",
                  children: formatDateTime(activeDetailLog.createdAt),
                },
                {
                  key: "finishedAt",
                  label: "Finished",
                  children: formatDateTime(activeDetailLog.finishedAt ?? undefined),
                },
                {
                  key: "summary",
                  label: "Summary",
                  span: 2,
                  children: activeDetailLog.summaryText,
                },
                {
                  key: "error",
                  label: "Last error",
                  span: 2,
                  children: activeDetailLog.lastErrorMessage || "-",
                },
              ]}
            />

            <div>
              <Title level={5}>Details</Title>
              {detailQuery.isFetching ? (
                <div className="py-8 text-center">
                  <Text type="secondary">Loading details...</Text>
                </div>
              ) : activeDetailLog.detailRows.length > 0 ? (
                <Table
                  size="small"
                  rowKey="id"
                  pagination={false}
                  dataSource={activeDetailLog.detailRows}
                  columns={[
                    {
                      title: "Item",
                      dataIndex: "label",
                      width: 220,
                    },
                    {
                      title: "Status",
                      dataIndex: "status",
                      width: 160,
                      render: (value: BcIntegrationLogStatus) => (
                      <Tag color={getBcIntegrationLogStatusColor(value)}>{value === "SKIPPED" ? "Skipped" : value}</Tag>
                      ),
                    },
                    {
                      title: "Message",
                      dataIndex: "message",
                    },
                    {
                      title: "Reference",
                      dataIndex: "reference",
                      width: 180,
                      render: (value?: string) => value || "-",
                    },
                  ]}
                />
              ) : (
                <Empty description="No details available for this activity" />
              )}
            </div>

            {activeDetailLog.technicalReference && (
              <Text type="secondary" className="text-xs">
                Technical reference: {activeDetailLog.technicalReference}
              </Text>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default IntegrationLogList;

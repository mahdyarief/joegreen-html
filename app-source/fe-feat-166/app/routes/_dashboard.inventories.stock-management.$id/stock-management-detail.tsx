import { InfoCircleOutlined, UndoOutlined } from "@ant-design/icons";
import { useState } from "react";
import { href, Link, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Checkbox, Table, Tooltip, type TableProps } from "antd";
import DisplayTypeStatus from "~/components/display-type-status";
import { cn } from "~/lib/utils";
import { queries } from "~/queries";
import { retryBcProductionEntry } from "~/queries/stock-movement";
import type { V1StockMovementsGet200ResponseDataRecordsInner } from "~/sdk";
import {
  BC_PRODUCTION_ENTRY_MESSAGES,
  BC_PRODUCTION_ENTRY_STATUS,
  BC_PRODUCTION_ENTRY_STATUS_CLASS,
  BC_PRODUCTION_ENTRY_STATUS_TOOLTIP,
} from "./bc-production-entry-constants";
import useStockMovementDetailSearchParams from "./hooks/useStockMovementDetailSearchParams";
import { STOCK_MOVEMENT_UNDO_REASON_LABELS } from "./stock-movement-undo-constants";
import StockMovementUndoModal from "./stock-movement-undo-modal";
import { getDebugMovementPage, STOCK_MOVEMENT_DEBUG_ENABLED, useStockMovementDebug } from "./debug/stock-movement-debug";
import StockMovementDebugControls from "./debug/stock-movement-debug-controls";

function getApiErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error && "response" in error) {
    return (
      (error as { response?: { data?: { message?: string } } }).response?.data
        ?.message ??
      (error instanceof Error ? error.message : fallback)
    );
  }

  return error instanceof Error ? error.message : fallback;
}

const getBcOutputStatusColor = (status?: string | null) => {
  return (
    BC_PRODUCTION_ENTRY_STATUS_CLASS[
      status?.toUpperCase() as keyof typeof BC_PRODUCTION_ENTRY_STATUS_CLASS
    ] ?? "border-neutral-30 bg-neutral-10 text-neutral-70"
  );
};

const displayBcStatus = (status?: string | null) =>
  status ? status.replaceAll("_", " ").toLowerCase() : "-";

const BcOutputStatusTag = ({ status }: { status?: string | null }) => {
  const tooltip =
    BC_PRODUCTION_ENTRY_STATUS_TOOLTIP[
      status?.toUpperCase() as keyof typeof BC_PRODUCTION_ENTRY_STATUS_TOOLTIP
    ] ?? "Production output is not applicable for this movement.";

  return (
    <Tooltip title={tooltip}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium capitalize leading-5",
          getBcOutputStatusColor(status),
        )}
      >
        {displayBcStatus(status)}
        <InfoCircleOutlined className="text-[11px] opacity-80" />
      </span>
    </Tooltip>
  );
};

const StockMovementTableDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [undoMovementId, setUndoMovementId] = useState<number | null>(null);
  const debug = useStockMovementDebug(id ?? "");
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const { params, updatePaginationParams } =
    useStockMovementDetailSearchParams();
  const { page, pageSize, search, createdAt } = params;
  // Keep backend date boundaries aligned with browser-local date rendering.
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const { data, isPending } = useQuery(
    { ...queries.stockMovement.list({
      itemId: id,
      page,
      pageSize,
      search: search || undefined,
      createdAt: createdAt || undefined,
      timezone,
    }), enabled: !debug.enabled },
  );

  const debugPage = getDebugMovementPage(debug.rows, { search, createdAt, page, pageSize });
  const movementData = debug.enabled
    ? debugPage.data
    : data?.data ?? [];
  const retryMutation = useMutation({
    mutationFn: retryBcProductionEntry,
    onSuccess: () => {
      notification.success({
        message: BC_PRODUCTION_ENTRY_MESSAGES.retryQueuedTitle,
        description: BC_PRODUCTION_ENTRY_MESSAGES.retryQueuedDescription,
      });
      queryClient.invalidateQueries({
        queryKey: ["stockMovement", "list"],
        exact: false,
      });
    },
    onError: (error) => {
      notification.error({
        message: BC_PRODUCTION_ENTRY_MESSAGES.retryQueueFailedTitle,
        description: getApiErrorMessage(
          error,
          BC_PRODUCTION_ENTRY_MESSAGES.retryQueueFailedDescription,
        ),
      });
    },
  });

  const columns: TableProps<V1StockMovementsGet200ResponseDataRecordsInner>["columns"] =
    [
      {
        title: <Checkbox />,
        width: 50,
        align: "center",
        render: () => <Checkbox />,
      },
      {
        title: "#",
        width: 48,
        render: (_, __, index) => (page - 1) * pageSize + index + 1,
      },
      {
        title: "MOVEMENT ID",
        width: 150,
        render: (_, record) => (
          <span className="block break-all font-semibold">{record.movementCode ?? "-"}</span>
        ),
      },
      {
        title: "MOVEMENT DATE",
        dataIndex: "createdAt",
        width: 120,
        render: (val) => (val ? new Date(val).toLocaleDateString() : "-"),
      },
      {
        title: "MOVEMENT TIME",
        dataIndex: "createdAt",
        width: 130,
        render: (val) => (val ? new Date(val).toLocaleTimeString() : "-"),
      },
      {
        title: "CREATED BY",
        width: 150,
        render: (_, record) => record.CreatedByAccount?.fullName ?? "-",
      },
      {
        title: "TYPE",
        dataIndex: "movementType",
        width: 220,
        render: (status, record) => {
          const relation = record.undoOf ?? record.undoneBy;
          const reason = record.undoReasonCode
            ? STOCK_MOVEMENT_UNDO_REASON_LABELS[record.undoReasonCode]
            : null;
          const reasonNote = [reason ? `Reason: ${reason}` : null, record.undoNote]
            .filter(Boolean).join(" · ");
          return (
            <div className="flex min-w-0 flex-col items-start gap-1">
              <DisplayTypeStatus status={status} />
              {relation ? (
                <span className={cn("break-all text-xs font-medium", record.undoOf ? "text-orange-600" : "text-gray-500")}>
                  {record.undoOf ? "UNDO of" : "Undone by"} {relation.movementCode ?? `#${relation.id}`}
                </span>
              ) : null}
              {reasonNote ? (
                <Tooltip title={<span className="break-words">{reasonNote}</span>}>
                  <span className="block max-w-[196px] truncate text-xs text-gray-500">{reasonNote}</span>
                </Tooltip>
              ) : null}
            </div>
          );
        },
      },
      {
        title: "QTY BEFORE",
        dataIndex: "qtyBefore",
        width: 90,
        align: "right",
      },
      {
        title: "QTY IN",
        dataIndex: "qty",
        width: 80,
        align: "right",
        render: (val, record) =>
          record.movementType === "IN" && val != null ? (
            <span className="text-primary">+{val}</span>
          ) : (
            "-"
          ),
      },
      {
        title: "QTY OUT",
        dataIndex: "qty",
        align: "right",
        width: 80,
        render: (val, record) =>
          record.movementType === "OUT" && val != null ? (
            <span className="text-red-500">-{val}</span>
          ) : (
            "-"
          ),
      },
      {
        title: "QTY AFTER",
        dataIndex: "qtyAfter",
        align: "right",
        width: 90,
      },
      {
        title: "REFERENCE",
        dataIndex: "refCode",
        width: 170,
        render: (val, record) => {
          if (val == null) return "-";
          if (debug.enabled) return <span className="break-all text-primary">{val}</span>;
          if (record.refId == null) return val;

          // Accept runtime reference types that may precede the generated SDK enum.
          const refType = String(record.refType);

          if (refType === "BATCH") {
            return (
              <Link
                to={href("/inventories/qr-generator/:id", {
                  id: String(record.refId),
                })}
                className="text-primary"
              >
                {val}
              </Link>
            );
          }

          if (refType === "REPACKING") {
            return (
              <Link
                to={href("/inventories/adjustment/:id", {
                  id: String(record.refId),
                })}
                className="text-primary"
              >
                {val}
              </Link>
            );
          }

          return val;
        },
      },
      {
        title: "BC OUTPUT STATUS",
        width: 150,
        render: (
          _value: unknown,
          record: V1StockMovementsGet200ResponseDataRecordsInner,
        ) => <BcOutputStatusTag status={record.bcProductionEntryOutbox?.status} />,
      },
      {
        title: "BC ENTRY NO.",
        width: 120,
        render: (
          _value: unknown,
          record: V1StockMovementsGet200ResponseDataRecordsInner,
        ) => record.bcProductionEntryOutbox?.bcEntryNo ?? "-",
      },
      {
        title: "BC ERROR",
        width: 200,
        render: (
          _value: unknown,
          record: V1StockMovementsGet200ResponseDataRecordsInner,
        ) => {
          const error = record.bcProductionEntryOutbox?.lastErrorMessage;
          return error ? (
            <Tooltip title={<span className="break-words">{error}</span>}>
              <span className="line-clamp-5 break-words text-red-600">{error}</span>
            </Tooltip>
          ) : "-";
        },
      },
      {
        title: "ACTION",
        width: 140,
        align: "center",
        render: (
          _value: unknown,
          record: V1StockMovementsGet200ResponseDataRecordsInner,
        ) => {
          const status = record.bcProductionEntryOutbox?.status;

          const undo = record.actions?.undo;
          const canPreviewUndo = undo?.canPreview === true;

          return (
            <div className="flex flex-col items-center gap-2">
              {canPreviewUndo ? (
                <Tooltip title="Undo stock movement">
                  <Button
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<UndoOutlined />}
                    disabled={record.id == null || !id}
                    onClick={() => { if (record.id != null) setUndoMovementId(record.id); }}
                  >
                    Undo
                  </Button>
                </Tooltip>
              ) : undo?.blockedReasonCode && undo.blockedReasonMessage ? (
                <Tooltip title={undo.blockedReasonMessage}>
                  <InfoCircleOutlined
                    className="text-neutral-500"
                    tabIndex={0}
                    aria-label={undo.blockedReasonMessage}
                  />
                </Tooltip>
              ) : null}
              {status === BC_PRODUCTION_ENTRY_STATUS.FAILED ? (
                <Button
                  size="small"
                  loading={
                    retryMutation.isPending &&
                    retryMutation.variables === record.id
                  }
                  disabled={record.id == null || debug.enabled}
                  onClick={() => { if (!debug.enabled && record.id != null) retryMutation.mutate(record.id); }}
                >
                  Retry BC Sync
                </Button>
              ) : null}
              {!canPreviewUndo && !undo?.blockedReasonMessage &&
                status !== BC_PRODUCTION_ENTRY_STATUS.FAILED ? "-" : null}
            </div>
          );
        },
      },
      // {
      //   title: "ORDER ID",
      //   dataIndex: "refId",
      //   width: 182,
      //   align: "right",
      //   render: (val, record) =>
      //     val != null ? (
      //       <Link
      //         to={`/orders/order-list-and-tracking/${record.id}`}
      //         className="text-primary"
      //       >
      //         {val}
      //       </Link>
      //     ) : (
      //       "-"
      //     ),
      // },
    ];

  return (
    <div className="section py-6">
      {STOCK_MOVEMENT_DEBUG_ENABLED ? (
        <StockMovementDebugControls enabled={debug.enabled} scenario={debug.scenario}
          disabled={undoMovementId !== null || retryMutation.isPending}
          onChange={(enabled, scenario) => {
            setUndoMovementId(null);
            debug.reset(enabled, scenario);
            updatePaginationParams({ page: 1, pageSize });
          }} />
      ) : null}
      <Table
        rowKey="id"
        loading={!debug.enabled && isPending}
        columns={columns}
        dataSource={movementData}
        rowClassName={(record) =>
          record.undoOf ? "[&>td]:bg-[#fffaf2]" : ""
        }
        pagination={{
          total: debug.enabled ? debugPage.total : data?.total,
          current: page,
          pageSize,
          simple: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (page, pageSize) =>
            updatePaginationParams({ page, pageSize }),
        }}
        scroll={{ x: 2040 }}
      />
      {undoMovementId !== null && id ? (
        <StockMovementUndoModal
          key={undoMovementId}
          stockMovementId={undoMovementId}
          itemId={id}
          debug={debug.enabled ? debug.adapter : undefined}
          onClose={() => setUndoMovementId(null)}
        />
      ) : null}
    </div>
  );
};

export default StockMovementTableDetail;

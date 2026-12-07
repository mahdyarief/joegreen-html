import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { ArrowRightOutlined, ReloadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, ConfigProvider, Form, Input, Modal, Radio, Spin, Tooltip } from "antd";
import { queries } from "~/queries";
import { undoStockMovement, type UndoStockMovementBody } from "~/queries/stock-movement";
import { STOCK_MOVEMENT_UNDO_REASON_LABELS } from "./stock-movement-undo-constants";
import DisplayTypeStatus from "~/components/display-type-status";
import styles from "./stock-movement-undo-modal.module.css";
import type { StockMovementDebugAdapter } from "./debug/stock-movement-debug";

function errorDetails(error: unknown) {
  const fallback = "Unable to complete this request.";
  if (isAxiosError<unknown>(error)) {
    const body = error.response?.data;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return { message: fallback, code: undefined };
    }
    return {
      message: "message" in body && typeof body.message === "string" && body.message.trim()
        ? body.message : fallback,
      code: "code" in body && typeof body.code === "string" && body.code.trim()
        ? body.code : undefined,
    };
  }
  return { message: error instanceof Error ? error.message : fallback, code: undefined };
}

export default function StockMovementUndoModal({
  stockMovementId,
  itemId,
  onClose,
  debug,
}: {
  stockMovementId: number;
  itemId: string;
  onClose: () => void;
  debug?: StockMovementDebugAdapter;
}) {
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<UndoStockMovementBody>();
  const reasonCode = Form.useWatch("reasonCode", form);
  const [submitting, setSubmitting] = useState(false);
  // Cover rapid clicks and form validation before mutation pending is rendered.
  const submitLock = useRef(false);
  const livePreview = queries.stockMovement.undoPreview(stockMovementId);
  const preview = useQuery({
    queryKey: debug ? [...debug.queryKey, stockMovementId] : livePreview.queryKey,
    queryFn: (context) => debug
      ? debug.preview(stockMovementId)
      : livePreview.queryFn({ ...context, queryKey: livePreview.queryKey }),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const data = preview.data;
  const matchesTarget = data?.movement.id === stockMovementId && data.movement.ItemId === itemId;
  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof undoStockMovement>[0]) => debug
      ? debug.submit(input.stockMovementId, input.v1StockMovementsStockMovementIdUndoPostRequest)
      : undoStockMovement(input),
    retry: false,
    // This mutation handles scoped invalidation instead of the provider's global default.
    meta: { invalidates: [] },
    onSuccess: (result) => {
      // Refresh in the background; committed success must not wait on GET requests.
      if (!debug) void Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: queries.stockMovement.list._def }),
        queryClient.invalidateQueries({ queryKey: queries.stockManagement.list._def }),
        queryClient.invalidateQueries({ queryKey: queries.stockManagement.detail(itemId).queryKey }),
        queryClient.invalidateQueries({ queryKey: queries.qrBundles._def }),
        queryClient.invalidateQueries({ queryKey: queries.qrBatches.list._def }),
        queryClient.invalidateQueries({ queryKey: queries.stockReports._def }),
        ...(data?.movement.refType === "BATCH" ? [
          queryClient.invalidateQueries({ queryKey: queries.qrBatches.detail(data.movement.refId).queryKey }),
        ] : []),
        queryClient.invalidateQueries({ queryKey: ["bcIntegration", "logs"] }),
        queryClient.invalidateQueries({ queryKey: ["bcIntegration", "log-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["bcIntegration", "log-summary"] }),
      ]);
      notification.success({
        message: "Stock movement undone",
        description: `${result.movement.movementCode}: stock ${result.movement.qtyBefore} to ${result.movement.qtyAfter} pcs.`,
      });
      onClose();
    },
    onError: () => {
      if (debug) return;
      // Refresh history, but do not retry a possibly committed mutation automatically.
      void queryClient.invalidateQueries({ queryKey: queries.stockMovement.list._def });
      void queryClient.invalidateQueries({ queryKey: queries.stockManagement.detail(itemId).queryKey });
    },
  });
  const canSubmit = Boolean(reasonCode) && matchesTarget && data?.eligibility.canUndo === true &&
    !preview.isFetching && !preview.isError && !mutation.isError && !submitting;

  const submit = async () => {
    if (!canSubmit || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      const values = await form.validateFields();
      await mutation.mutateAsync({
        stockMovementId,
        v1StockMovementsStockMovementIdUndoPostRequest: {
          reasonCode: values.reasonCode,
          note: values.note?.trim() || null,
        },
      });
    } catch {
      // Validation stays on the form; API errors stay visible below until reload.
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };
  const reload = async () => {
    if (submitLock.current || preview.isFetching) return;
    await preview.refetch();
    mutation.reset();
  };
  const rejection = mutation.isError ? errorDetails(mutation.error) : null;
  const hasPreview = Boolean(data && matchesTarget);
  const stockIn = data?.movement.movementType === "IN";
  const movementCode = data?.movement.movementCode ?? `#${stockMovementId}`;
  const undoLabel = data ? `${data.undo.movementType} ${data.undo.movementType === "IN" ? "+" : "-"}${data.undo.qty}` : "";
  const reasonOptions = Object.entries(STOCK_MOVEMENT_UNDO_REASON_LABELS);

  return (
    <ConfigProvider
      form={{ className: "" }}
    >
    <Modal
      open
      title={hasPreview ? `Undo Stock ${stockIn ? "In" : "Out"}` : "Undo Stock Movement"}
      width={540}
      centered
      styles={{
        body: { maxHeight: "max(160px, calc(100dvh - 240px))", overflowY: "auto" },
      }}
      aria-label={hasPreview ? `Undo Stock ${stockIn ? "In" : "Out"}` : "Undo Stock Movement"}
      onCancel={() => { if (!submitLock.current) onClose(); }}
      onOk={() => void submit()}
      okText={data && matchesTarget ? `Post Undo (${undoLabel})` : "Post Undo"}
      confirmLoading={submitting}
      okButtonProps={{ disabled: !canSubmit, style: { height: "auto", minHeight: 52, maxWidth: "100%", whiteSpace: "normal" } }}
      cancelButtonProps={{ disabled: submitting }}
      footer={(_, { OkBtn, CancelBtn }) => (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {!preview.isPending ? (
            <Tooltip title="Refresh Preview">
              <Button aria-label="Refresh Preview" icon={<ReloadOutlined />} loading={preview.isFetching} disabled={submitting} onClick={() => void reload()} className="mr-auto" />
            </Tooltip>
          ) : null}
          <CancelBtn />
          <OkBtn />
        </div>
      )}
      closable={!submitting}
      keyboard={!submitting}
      maskClosable={!submitting}
      destroyOnHidden
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          {hasPreview && data ? (
            <p className="m-0 break-words text-body-1 text-gray-500">
              A new {data.undo.movementType} movement of {data.undo.qty} pcs is added,
              marked as undo of {movementCode}. The original row is not changed.
            </p>
          ) : null}
        </div>
        {preview.isPending ? (
          <div className="flex h-40 items-center justify-center"><Spin /></div>
        ) : preview.isError ? (
          <Alert type="error" showIcon message="Preview unavailable" description={errorDetails(preview.error).message} />
        ) : data && matchesTarget ? (
          <>
            <section className="rounded-lg border border-gray-200 bg-gray-50 p-4" aria-label="Movement to undo">
              <h3 className="mb-2 mt-0 text-body-2 font-semibold text-gray-400">MOVEMENT TO UNDO</h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-body-1">
                <DisplayTypeStatus status={data.movement.movementType} />
                <span className="font-semibold text-gray-800">{stockIn ? "+" : "-"}{data.movement.qty} pcs</span>
                <span className="text-gray-400">{new Date(data.movement.createdAt).toLocaleString()}</span>
              </div>
              <p className="mb-0 mt-3 break-words text-body-1 text-gray-500">
                {movementCode} &middot; reference {data.movement.refCode} &middot; created by {data.movement.CreatedByAccount?.fullName ?? "-"}
              </p>
            </section>
            <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-2 sm:gap-4" aria-label="Stock projection">
              <div className="min-w-0 rounded-lg border border-gray-200 px-3 py-3 text-center">
                <div className="text-body-1 text-gray-400">Stock now</div>
                <div className="mt-1 break-all text-heading-5 font-bold text-gray-800">{data.undo.qtyBefore}</div>
              </div>
              <ArrowRightOutlined className="text-center text-gray-400" aria-hidden />
              <div className={`min-w-0 rounded-lg border px-3 py-3 text-center ${data.undo.qtyAfter < 0 ? "border-red-200 bg-red-50" : data.eligibility.canUndo ? "border-green-200 bg-green-50" : "border-gray-200 bg-gray-50"}`}>
                <div className="text-body-1 text-gray-400">After undo</div>
                <div className={`mt-1 break-all text-heading-5 font-bold ${data.undo.qtyAfter < 0 ? "text-red-600" : data.eligibility.canUndo ? "text-primary" : "text-gray-800"}`}>{data.undo.qtyAfter}</div>
              </div>
            </div>
            <Form<UndoStockMovementBody> form={form} layout="vertical" disabled={submitting || !data.eligibility.canUndo}>
              <Form.Item name="reasonCode" label="Reason" className="mb-3!" rules={[{ required: true, message: "Select a reason." }]}>
                <Radio.Group className={styles.reasons} aria-label="Undo reason">
                  {reasonOptions.map(([value, label]) => <Radio.Button value={value} key={value}>{label}</Radio.Button>)}
                </Radio.Group>
              </Form.Item>
              <Form.Item name="note" className="mb-0!" rules={[{
                validator: (_, value: string | null | undefined) => !value || value.trim().length <= 255
                  ? Promise.resolve() : Promise.reject(new Error("Note must not exceed 255 characters.")),
              }]}>
                <Input.TextArea aria-label="Optional undo note" placeholder="Add a short note (optional)" autoSize={{ minRows: 1, maxRows: 3 }} maxLength={255} />
              </Form.Item>
            </Form>
            {data.eligibility.canUndo ? reasonCode ? (
              <div className="break-words rounded-lg bg-green-50 px-3.5 py-3 text-body-1 text-green-700">
                New row {undoLabel} &middot; reference {data.movement.refCode} &middot; undo of {movementCode}. No BC sync is created.
              </div>
            ) : (
              <div className="break-words rounded-lg bg-gray-50 px-3.5 py-3 text-body-1 text-gray-400">
                Pick a reason to continue. It is saved on the new undo movement with your name and the time.
              </div>
            ) : (
              <Alert type="error" showIcon={false} message={data.eligibility.blockedReasonMessage ?? "This movement cannot be undone."}
                description={data.eligibility.blockedReasonCode ? <span className="break-words text-xs">{data.eligibility.blockedReasonCode}</span> : undefined}
              />
            )}
          </>
        ) : (
          <Alert type="error" showIcon message="Preview does not match the selected movement." />
        )}
        {rejection ? <Alert type="error" showIcon message="Undo not completed" description={
          <div className="break-words">{rejection.message}{rejection.code ? <div className="mt-1 text-xs">{rejection.code}</div> : null}</div>
        } /> : null}
      </div>
    </Modal>
    </ConfigProvider>
  );
}

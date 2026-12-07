import {
  CheckCircleFilled,
  CloseCircleFilled,
  CloseOutlined,
  ExclamationCircleFilled,
  FileTextOutlined,
} from "@ant-design/icons";
import { Button, List, Modal, Typography } from "antd";
import type { ReactNode } from "react";
import type { StockProcessResult } from "./stock-process-result.types";
import FolderMinusIcon from "~/assets/folder-minus-icon";

const { Text } = Typography;

type Props = {
  open: boolean;
  type: "stock-in" | "stock-out";
  result: StockProcessResult | null;
  onClose: () => void;
};

const titleByType: Record<Props["type"], string> = {
  "stock-in": "STOCK IN RECEIPT",
  "stock-out": "STOCK OUT RECEIPT",
};

const stateConfig: Record<
  NonNullable<Props["result"]>["state"],
  {
    message: string;
    description: string;
    icon: ReactNode;
    borderClass: string;
  }
> = {
  success: {
    message: "Stock in Done",
    description:
      "Your stock in process is done. Successfully processed items are listed below.",
    icon: <CheckCircleFilled className="text-primary" />,
    borderClass: "border-primary",
  },
  partial: {
    message: "Stock in Done",
    description:
      "Your stock process is done. Successfully processed and rejected items are listed below.",
    icon: <ExclamationCircleFilled className="text-warning" />,
    borderClass: "border-warning",
  },
  failed: {
    message: "Stock in Completed with Error",
    description:
      "There are rejected items. Please hand them over to the warehouse admin.",
    icon: <CloseCircleFilled className="text-error" />,
    borderClass: "border-error",
  },
};

type ItemStatus = "SUCCESS" | "FAILED" | "IN_PROGRESS" | "PENDING";

const statusPillConfig: Record<
  ItemStatus,
  { label: string; className: string }
> = {
  SUCCESS: {
    label: "Completed",
    className: "border-cyan-500 text-cyan-500",
  },
  FAILED: {
    label: "Failed",
    className: "border-error text-error",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "border-primary text-primary",
  },
  PENDING: {
    label: "Pending",
    className: "border-cyan-500 text-cyan-500",
  },
};

const renderStatusPill = (status: ItemStatus) => {
  const { label, className } =
    statusPillConfig[status] ?? statusPillConfig.SUCCESS;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[10px] font-semibold leading-4 ${className}`}
    >
      {label}
    </span>
  );
};

const StockProcessResultModal = ({ open, type, result, onClose }: Props) => {
  if (!result) return null;

  const config = stateConfig[result.state];
  const typeLabel = type === "stock-in" ? "stock in" : "stock out";
  const showSuccessList =
    result.state === "success" || result.state === "partial";
  const showFailedList =
    result.state === "failed" || result.state === "partial";

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={null}
      closeIcon={
        <span className="flex size-6 items-center justify-center rounded-full bg-white/20">
          <CloseOutlined className="text-[10px] text-white" />
        </span>
      }
      footer={null}
      width={480}
      styles={{
        body: { padding: 0 },
        content: { overflow: "hidden", borderRadius: 16, padding: 0 },
      }}
    >
      <div>
        <div className="flex items-center justify-between bg-primary px-6 py-4">
          <Text className="text-sm font-bold tracking-[0.08em] text-white">
            {titleByType[type]}
          </Text>
        </div>

        <div className="space-y-4 bg-gray-100 p-4">
          <div
            className={`rounded-xl border-2 bg-white p-3 ${config.borderClass}`}
          >
            <div className="flex items-start gap-2">
              <span className="mt-0.5 text-base leading-none">
                {config.icon}
              </span>
              <div className="space-y-0.5">
                <Text className="block text-sm font-bold leading-5">
                  {config.message.replace(
                    "Stock in",
                    type === "stock-in" ? "Stock in" : "Stock out"
                  )}
                </Text>
                <Text className="block text-xs leading-4 text-gray-500">
                  {config.description.replaceAll("stock in", typeLabel)}
                </Text>
              </div>
            </div>
          </div>

          <div className="max-h-[45vh] space-y-4 overflow-y-auto">
          {showSuccessList && (
            <div>
              <Text className="mb-2 block text-base font-bold leading-6 text-gray-900">
                Stock list ({result.successItems.length})
              </Text>
              <List
                dataSource={result.successItems}
                locale={{ emptyText: "No successful bundles." }}
                split={false}
                renderItem={(item) => (
                  <List.Item className="mb-2 rounded-xl! border! border-gray-200! bg-white! px-3! py-2.5!">
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <FolderMinusIcon className="size-4 shrink-0 text-gray-400" />
                        <div className="min-w-0">
                          <Text className="block break-all text-xs font-bold text-gray-800">
                            {item.bundleCode}
                          </Text>
                        </div>
                      </div>
                      <div className="shrink-0">{renderStatusPill(item.status as ItemStatus)}</div>
                    </div>
                  </List.Item>
                )}
              />
            </div>
          )}

          {showFailedList && (
            <div>
              <Text className="mb-2 block text-base font-bold leading-6 text-gray-900">
                Rejected Items List ({result.failedItems.length})
              </Text>
              <List
                dataSource={result.failedItems}
                locale={{ emptyText: "No failed bundles." }}
                split={false}
                renderItem={(item) => (
                  <List.Item className="mb-2 rounded-xl! border! border-gray-200! bg-white! px-3! py-2.5!">
                    <div className="w-full space-y-1">
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileTextOutlined className="shrink-0 text-sm text-gray-400" />
                          <div className="min-w-0">
                            <Text className="block break-all text-xs font-bold text-gray-800">
                              {item.bundleCode}
                            </Text>
                          </div>
                        </div>
                        <div className="shrink-0">{renderStatusPill(item.status as ItemStatus)}</div>
                      </div>
                      {item.reason ? (
                        <div className="pl-5">
                          <Text className="block text-[10px] font-bold uppercase tracking-wide text-gray-500">
                            Reason
                          </Text>
                          <Text className="block break-words text-body-1 leading-5 text-gray-600">
                            {item.reason}
                          </Text>
                        </div>
                      ) : null}
                    </div>
                  </List.Item>
                )}
              />
            </div>
          )}

          </div>

          <div className="pt-1">
            <Button
              block
              type="primary"
              onClick={onClose}
              className="h-12 rounded-full! border-none! bg-gray-900! text-sm font-semibold text-white hover:bg-gray-800!"
            >
              Done
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default StockProcessResultModal;

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  Button,
  Col,
  Form,
  Input,
  message,
  Modal,
  Row,
  Table,
  Typography,
} from "antd";
import type { ColumnType } from "antd/es/table";
import { useCallback, useState } from "react";
import { apiClient } from "~/api/client";
import BagIcon from "~/assets/bag-icon";
import CubeScanIcon from "~/assets/cube-scan-icon";
import { QRScanner } from "~/lib/qr-scanner";
import DeleteIcon from "~/assets/delete-icon";
import {
  V1QrBundleCodeGet200ResponseDataStatusEnum,
  type V1QrBundleCodeGet200ResponseData,
} from "~/sdk";
import StockProcessResultModal from "./stock-process-result-modal";
import type {
  StockProcessResult,
  StockProcessStatus,
} from "./stock-process-result.types";

const { Title, Text } = Typography;

type BundleQR = {
  type: "bundle";
  code: string;
};

function parseQR<T extends Record<string, string>>(input: string): Partial<T> {
  const idx = input.indexOf("?");
  if (idx === -1) return {};

  return Object.fromEntries(
    new URLSearchParams(input.slice(idx + 1)),
  ) as Partial<T>;
}

type Props = {
  open: boolean;
  onClose: () => void;
};

const STOCK_IN_ELIGIBLE_STATUSES = new Set<string>([
  V1QrBundleCodeGet200ResponseDataStatusEnum.QrGenerated,
  V1QrBundleCodeGet200ResponseDataStatusEnum.StockOut,
]);

const isStockInEligibleStatus = (status?: string | null) =>
  Boolean(status && STOCK_IN_ELIGIBLE_STATUSES.has(status));

const StockInModal = ({ open, onClose }: Props) => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [step, setStep] = useState<"scan" | "form">("scan");
  const [scanInput, setScanInput] = useState("");
  const [scannedItems, setScannedItems] = useState<
    V1QrBundleCodeGet200ResponseData[]
  >([]);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [stockProcessResult, setStockProcessResult] =
    useState<StockProcessResult | null>(null);

  const handleRemoveScannedItem = (bundleCode?: string | null) => {
    if (!bundleCode) return;
    setScannedItems((prev) =>
      prev.filter((item) => item.bundleCode !== bundleCode),
    );
  };

  const summaryData = scannedItems.reduce(
    (acc, item) => {
      const code = item.Item?.itemCode ?? "-";
      const name = item.ProductMaster?.name ?? "-";
      const bcProductionOrderNo = item.Batch?.bcProdOrderNo ?? "-";
      const bcProductionOrderLineNo = item.Batch?.bcProdOrderLineNo ?? "-";
      const key = [
        code,
        bcProductionOrderNo,
        bcProductionOrderLineNo,
      ].join(":");

      const existing = acc.find((s) => s.key === key);

      if (existing) {
        existing.totalQuantity += item.piecesCount ?? 0;
      } else {
        acc.push({
          key,
          productCode: code,
          productName: name,
          bcProductionOrderNo,
          bcProductionOrderLineNo,
          totalQuantity: item.piecesCount ?? 0,
        });
      }

      return acc;
    },
    [] as {
      key: string;
      productCode: string;
      productName: string;
      bcProductionOrderNo: string;
      bcProductionOrderLineNo: string | number;
      totalQuantity: number;
    }[],
  );

  const summaryColumns = [
    {
      title: "#",
      render: (_: unknown, __: unknown, index: number) => index + 1,
      width: 50,
    },
    { title: "ITEM CODE", dataIndex: "productCode" },
    { title: "ITEM NAME", dataIndex: "productName" },
    { title: "BC PRODUCTION ORDER", dataIndex: "bcProductionOrderNo" },
    {
      title: "BC PROD. LINE",
      dataIndex: "bcProductionOrderLineNo",
      align: "center" as const,
    },
    {
      title: "TOTAL QUANTITY",
      dataIndex: "totalQuantity",
      align: "center" as const,
    },
  ];

  const itemListColumns: ColumnType<V1QrBundleCodeGet200ResponseData>[] = [
    {
      title: "#",
      render: (_, __, index) => index + 1,
      width: 50,
    },
    {
      title: "BUNDLE ID",
      dataIndex: "bundleCode",
      width: 180,
    },
    {
      title: "ITEM CODE",
      dataIndex: ["Item", "itemCode"],
      width: 149,
    },
    {
      title: "ITEM NAME",
      dataIndex: ["ProductMaster", "name"],
      width: 181,
    },
    {
      title: "BC PRODUCTION ORDER",
      width: 190,
      render: (_: unknown, record: V1QrBundleCodeGet200ResponseData) =>
        record.Batch?.bcProdOrderNo ?? "-",
    },
    {
      title: "BC PROD. LINE",
      width: 150,
      align: "center" as const,
      render: (_: unknown, record: V1QrBundleCodeGet200ResponseData) =>
        record.Batch?.bcProdOrderLineNo ?? "-",
    },
    {
      title: "PIECES / BUNDLE",
      dataIndex: "piecesCount",
      width: 160,
      align: "center",
    },
    {
      title: "ACTION",
      key: "action",
      width: 70,
      align: "center",
      render: (_, record) => (
        <Button
          type="text"
          onClick={() => handleRemoveScannedItem(record.bundleCode)}
        >
          <DeleteIcon className="size-4" />
        </Button>
      ),
    },
  ];

  const scanMutation = useMutation({
    mutationFn: async (code: string) => {
      const response = await apiClient.qr.v1QrBundleCodeGet({ code });
      return response.data.data;
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || "Failed to scan bundle");
    },
    onSuccess: (data) => {
      if (!data) {
        message.error("Bundle not found");
        return;
      }

      if (data.status === V1QrBundleCodeGet200ResponseDataStatusEnum.InStock) {
        message.error("This bundle is already in stock");
        return;
      }

      if (!isStockInEligibleStatus(data.status)) {
        message.error("This bundle cannot be stocked in");
        return;
      }

      // if (!data.Batch?.BcReleasedProdOrderLineId) {
      //   message.error("This bundle is not mapped to a BC Production Order");
      //   return;
      // }

      setScannedItems((prev) => [...prev, data]);
      message.success("Bundle scanned successfully");
    },
  });

  const handleScan = useCallback(
    (bundleCode: string) => {
      if (!bundleCode) {
        message.warning("Please enter a bundle ID");
        return;
      }

      if (scannedItems.some((item) => item.bundleCode === bundleCode)) {
        message.warning("This bundle has already been scanned");
        setScanInput("");
        return;
      }

      scanMutation.mutate(bundleCode);
      setScanInput("");
    },
    [scanMutation, scannedItems],
  );

  const handleConfirmScan = () => {
    if (scannedItems.length === 0) {
      message.warning("Please scan at least one bundle");
      return;
    }
    setStep("form");
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (scannedItems.length === 0) {
        throw new Error("No items to stock in");
      }

      const bundleIds = scannedItems
        .map((item) => item.id)
        .filter(Boolean) as string[];

      const payload = {
        bundleIds,
      };

      const response =
        await apiClient.stockMovement.v1StockMovementsStockInPost({
          v1StockMovementsStockInPostRequest: payload,
        });

      return response.data;
    },

    onError: (error: unknown) => {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || "Failed to stock in");
    },
    onSuccess: (response) => {
      const data = response.data;
      const results = data?.results ?? [];
      const scannedItemLookup = new Map<string, V1QrBundleCodeGet200ResponseData>();
      scannedItems.forEach((item) => {
        [item.id, item.bundleCode, item.QrBatchId, item.Batch?.batchCode]
          .filter((key): key is string => Boolean(key))
          .forEach((key) => scannedItemLookup.set(key, item));
      });
      const getScannedItem = (bundleRef?: string) =>
        bundleRef ? scannedItemLookup.get(bundleRef) : undefined;

      const successItems = results
        .filter((x) => x.status === "SUCCESS")
        .map((x) => {
          const scannedItem = getScannedItem(x.bundleId);
          return {
            bundleCode: scannedItem?.bundleCode ?? x.bundleId ?? "-",
            bundleName: scannedItem?.ProductMaster?.name ?? undefined,
            status: "SUCCESS" as const,
          };
        });

      const failedItems = results
        .filter((x) => x.status !== "SUCCESS")
        .map((x) => {
          const scannedItem = getScannedItem(x.bundleId);
          return {
            bundleCode: scannedItem?.bundleCode ?? x.bundleId ?? "-",
            bundleName: scannedItem?.ProductMaster?.name ?? undefined,
            status: "FAILED" as const,
            reason: x.reason ?? undefined,
          };
        });

      let state: StockProcessStatus;
      if ((data?.failedCount ?? 0) === 0) state = "success";
      else if ((data?.successCount ?? 0) === 0) state = "failed";
      else state = "partial";

      setStockProcessResult({
        state,
        successItems,
        failedItems,
      });
      onClose();
      setResultModalOpen(true);

      queryClient.invalidateQueries({
        queryKey: ["stockMovement", "list"],
        exact: false,
      });

      setStep("scan");
      setScanInput("");
      setScannedItems([]);
      form.resetFields();
    },
  });

  const handleClose = () => {
    setStep("scan");
    setScanInput("");
    setScannedItems([]);
    form.resetFields();
    onClose();
  };

  const handleCloseResultModal = () => {
    setResultModalOpen(false);
    setStockProcessResult(null);
  };

  const grandTotal = scannedItems.reduce(
    (sum, item) => sum + (item.piecesCount ?? 0),
    0,
  );

  const renderScanStep = () => {
    return (
      <>
        <QRScanner
          onScan={(result) => {
            const resultParse = parseQR<BundleQR>(result);
            if (!resultParse.code) return;
            handleScan(resultParse.code);
          }}
        />
        <div className="mb-4 space-y-4">
          <Input.Search
            placeholder="QR Scan (enter bundle ID like BATCH-A001)"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onSearch={() => {
              handleScan(scanInput.trim());
            }}
            enterButton="Scan"
            size="middle"
            loading={scanMutation.isPending}
          />
          <div className="max-w-[250px] mx-auto rounded-lg overflow-hidden">
            <Scanner
              paused={scanMutation.isPending}
              allowMultiple={false}
              scanDelay={2000}
              onScan={(result) => {
                const scannedQRCode = result[0].rawValue;
                const resultParse = parseQR<BundleQR>(scannedQRCode);
                if (!resultParse.code) return;
                handleScan(resultParse.code);
              }}
              constraints={{
                facingMode: "environment",
                aspectRatio: 1,
                width: { ideal: 400 },
                height: { ideal: 400 },
              }}
            />
          </div>
        </div>

        <Title level={4} className="mb-4">
          Item List
        </Title>

        <Table
          columns={itemListColumns}
          dataSource={scannedItems}
          pagination={false}
          size="large"
          scroll={{ x: 1100 }}
          locale={{
            emptyText: (
              <div className="py-10 flex items-center justify-center gap-3 text-secondary">
                <CubeScanIcon className="size-6 text-primary" />
                <span>Please scan the QR code on the bundle</span>
              </div>
            ),
          }}
        />
      </>
    );
  };

  const renderFormStep = () => (
    <div className="max-h-[600px] overflow-y-auto px-2">
      <div className="mb-6">
        <Title level={4} className="mb-4">
          Summary of Stock In Items
        </Title>
        <Table
          columns={summaryColumns}
          dataSource={summaryData}
          pagination={false}
          size="large"
          scroll={{ x: 1000 }}
        />
      </div>

      <div className="mb-4">
        <Title level={4} className="mb-4">
          Item List
        </Title>
        <Table
          columns={itemListColumns}
          dataSource={scannedItems}
          pagination={false}
          size="large"
          scroll={{ x: 1100 }}
        />
      </div>

      <div className="mt-8 p-5 border rounded-xl">
        <Row justify="space-between" align="middle">
          <Col>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
                <BagIcon className="size-5 text-primary" />
              </div>
              <Text className="text-2xl font-semibold">GRAND TOTAL</Text>
            </div>
          </Col>
          <Col>
            <Text className="text-2xl font-bold">{grandTotal} Items</Text>
          </Col>
        </Row>
      </div>
    </div>
  );

  const modalFooter =
    step === "scan" ? (
      <Button
        block
        className="rounded-full!"
        variant="solid"
        color="default"
        onClick={handleConfirmScan}
        disabled={scannedItems.length === 0}
      >
        CONFIRM
      </Button>
    ) : (
      <div className="flex justify-between gap-2">
        <Button
          className="rounded-full!"
          color="default"
          onClick={() => setStep("scan")}
        >
          BACK
        </Button>
        <Button
          block
          className="rounded-full!"
          variant="solid"
          color="default"
          onClick={() => submitMutation.mutate()}
          loading={submitMutation.isPending}
        >
          Confirm
        </Button>
      </div>
    );

  return (
    <>
      <Modal
        open={open}
        onCancel={handleClose}
        width={900}
        title="STOCK IN"
        footer={modalFooter}
      >
        {step === "scan" ? renderScanStep() : renderFormStep()}
      </Modal>

      <StockProcessResultModal
        open={resultModalOpen}
        type="stock-in"
        result={stockProcessResult}
        onClose={handleCloseResultModal}
      />
    </>
  );
};

export default StockInModal;

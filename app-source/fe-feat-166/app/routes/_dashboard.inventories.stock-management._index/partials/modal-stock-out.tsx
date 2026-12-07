import { useCallback, useState } from "react";
import {
  Modal,
  Button,
  Form,
  Select,
  Table,
  Typography,
  Row,
  Col,
  Input,
  message,
  Empty,
} from "antd";
import CubeScanIcon from "~/assets/cube-scan-icon";
import BagIcon from "~/assets/bag-icon";
import DeleteIcon from "~/assets/delete-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { apiClient } from "~/api/client";
import type {
  V1QrBundleCodeGet200ResponseData,
  V1QrOrderGet200ResponseData as V1QrOrderCodeGet200ResponseData,
  V1QrOrderGet200ResponseDataItemsInner as V1QrOrderCodeGet200ResponseDataItemsInner,
} from "~/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "~/queries";
import { useDebouncedCallback } from "use-debounce";
import Loading from "~/components/loading";
import type { ColumnsType } from "antd/es/table";
import { Scanner } from "@yudiel/react-qr-scanner";
import { QRScanner } from "~/lib/qr-scanner";
import StockProcessResultModal from "./stock-process-result-modal";
import type {
  StockProcessResult,
  StockProcessStatus,
} from "./stock-process-result.types";

const { Title, Text } = Typography;

type BundleQR = {
  type: string;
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

type ScannedBundle = V1QrBundleCodeGet200ResponseData & {
  key: string;
  isDifferentProject: boolean;
  totalQuantity: number;
};

type OrderItem = V1QrOrderCodeGet200ResponseDataItemsInner & {
  key: string;
};

type SelectCustomerFieldProps = {
  disabled: boolean;
  onChange?: (value: any) => void;
};

// function SelectCustomerField({ disabled, onChange }: SelectCustomerFieldProps) {
//   const [search, setSearch] = useState("");
//   const { data, isPending, isFetching } = useQuery(
//     queries.customers.dropdown({ search }),
//   );

//   const updateSearch = useDebouncedCallback((value: string) => {
//     setSearch(value);
//   }, 500);

//   return (
//     <Form.Item
//       name="customer"
//       label="Customer"
//       rules={[{ required: true, message: "Select Customer" }]}
//     >
//       <Select
//         placeholder="Select Customer"
//         options={data?.map((customer) => ({
//           label: `${customer.name} - ${customer.company}`,
//           value: customer.id,
//         }))}
//         labelInValue
//         suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
//         filterOption={false}
//         loading={isPending || isFetching}
//         onSearch={(value) => updateSearch(value)}
//         allowClear
//         showSearch
//         onChange={onChange}
//         notFoundContent={isPending ? <Loading /> : <Empty />}
//         disabled={disabled}
//         size="large"
//       />
//     </Form.Item>
//   );
// }

type SelectProjectFieldProps = {
  customerId?: string;
  disabled?: boolean;
  onChange?: (value: any) => void;
};

// function SelectProjectField({
//   customerId,
//   disabled,
//   onChange,
// }: SelectProjectFieldProps) {
//   const { data, isPending, isFetching } = useQuery({
//     ...queries.projects.dropdown({ customerId: customerId ?? "" }),
//     enabled: !!customerId,
//   });

//   return (
//     <Form.Item
//       name="project"
//       label="Project"
//       rules={[{ required: true, message: "Select Project" }]}
//     >
//       <Select
//         placeholder="Select Project"
//         options={data?.map((p) => ({
//           label: `${p.code} - ${p.name}`,
//           value: p.id,
//         }))}
//         suffixIcon={<ArrowDownBoldIcon />}
//         loading={isPending || isFetching}
//         disabled={!customerId || disabled}
//         showSearch
//         onChange={onChange}
//         filterOption={(input, option) =>
//           (option?.label?.toString() ?? "")
//             .toLowerCase()
//             .includes(input.toLowerCase())
//         }
//         size="large"
//       />
//     </Form.Item>
//   );
// }

type SelectOrderFieldProps = {
  projectId?: string;
  disabled?: boolean;
  onChange?: (value: any) => void;
};

// function SelectOrderField({
//   projectId,
//   disabled,
//   onChange,
// }: SelectOrderFieldProps) {
//   const { data, isPending, isFetching } = useQuery({
//     ...queries.orders.dropdown({ projectId }),
//     enabled: !!projectId,
//   });

//   return (
//     <Form.Item
//       name="order"
//       label="Order"
//       rules={[{ required: true, message: "Select Order" }]}
//     >
//       <Select
//         placeholder="Select Order"
//         options={data?.map((o) => ({
//           label: o.orderCode,
//           value: o.id,
//         }))}
//         suffixIcon={<ArrowDownBoldIcon />}
//         loading={isPending || isFetching}
//         disabled={!projectId || disabled}
//         onChange={(value, option) => {
//           if (onChange) {
//             onChange(value);
//           }
//         }}
//         showSearch
//         filterOption={(input, option) =>
//           (option?.label?.toString() ?? "")
//             .toLowerCase()
//             .includes(input.toLowerCase())
//         }
//         size="large"
//       />
//     </Form.Item>
//   );
// }

const StockOutModal = ({ open, onClose }: Props) => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [step, setStep] = useState<"select-order" | "scan-bundles">(
    "select-order",
  );

  const formValues = Form.useWatch([], form);
  const [orderScanInput, setOrderScanInput] = useState("");
  const [orderData, setOrderData] =
    useState<V1QrOrderCodeGet200ResponseData | null>(null);
  const [bundleScanInput, setBundleScanInput] = useState("");
  const [scannedBundles, setScannedBundles] = useState<ScannedBundle[]>([]);
  const [agree, setAgree] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [stockProcessResult, setStockProcessResult] =
    useState<StockProcessResult | null>(null);

  // const resetFields = (fields: string[]) => {
  //   form.setFieldsValue(
  //     fields.reduce((acc, f) => ({ ...acc, [f]: undefined }), {}),
  //   );
  //   if (fields.includes("order")) setOrderData(null);
  // };

  // const handleCustomerChange = () => resetFields(["project", "order"]);
  // const handleProjectChange = () => resetFields(["order"]);
  const projectId = formValues?.project;
  const orderId = formValues?.order;

  const hasDifferentProjectBundle = scannedBundles.some(
    (b) => b.isDifferentProject,
  );

  const { data: orderDetail, isFetching: loadingOrderData } = useQuery({
    ...queries.orders.detail(orderId),
    enabled: !!orderId && step === "scan-bundles",
  });

  const currentOrderData = orderDetail || orderData;

  // const orderScanMutation = useMutation({
  //   mutationFn: async (code: string) => {
  //     const response = await apiClient.qr.v1QrOrderCodeGet({ code });
  //     return response.data.data;
  //   },
  //   onError: (error: unknown) => {
  //     const err = error as { response?: { data?: { message?: string } } };
  //     message.error(err.response?.data?.message || "Failed to scan order");
  //   },
  //   onSuccess: (data) => {
  //     if (!data) {
  //       message.error("Order not found");
  //       return;
  //     }
  //     setOrderData(data);
  //     form.setFieldsValue({
  //       customer: {
  //         label: `${data.Customer?.name} - ${data.Customer?.company}`,
  //         value: data.Customer?.id,
  //       },
  //       project: data.Project?.id,
  //       order: data.id,
  //     });
  //     message.success("Order scanned successfully");
  //   },
  // });

  // const handleOrderScan = (code: string) => {
  //   if (!code) {
  //     message.warning("Please enter an order code");
  //     return;
  //   }
  //   orderScanMutation.mutate(code);
  //   setOrderScanInput("");
  // };

  // const handleConfirmOrder = async () => {
  //   try {
  //     await form.validateFields();

  //     const values = form.getFieldsValue();
  //     if (!values.order) {
  //       message.warning("Please select or scan an order");
  //       return;
  //     }

  //     setStep("scan-bundles");
  //   } catch (error) {
  //     message.warning("Please fill all required fields");
  //   }
  // };

  const bundleScanMutation = useMutation({
    mutationFn: async (code: string) => {
      const response = await apiClient.qr.v1QrBundleCodeGet({ code });
      return response.data.data as V1QrBundleCodeGet200ResponseData;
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

      if (data.status !== "IN_STOCK") {
        message.error("This bundle is not in stock");
        return;
      }

      const bundleProjectId = data.Batch?.ProjectId;
      const isDifferentProject =
        bundleProjectId !== null && bundleProjectId !== projectId;

      const newBundle: ScannedBundle = {
        ...data,
        key: data.id ?? bundleScanInput,
        isDifferentProject,
        totalQuantity: data.piecesCount ?? 0,
      };

      setScannedBundles((prev) => [...prev, newBundle]);

      // if (isDifferentProject) {
      //   message.warning("This bundle belongs to a different project");
      // } else {
      //   message.success("Bundle scanned successfully");
      // }
    },
  });

  const handleBundleScan = useCallback(
    (code: string) => {
      if (!code) {
        message.warning("Please enter a bundle code");
        return;
      }

      if (scannedBundles.some((item) => item.QrBatchId === code)) {
        message.warning("This bundle has already been scanned");
        setBundleScanInput("");
        return;
      }

      bundleScanMutation.mutate(code);
      setBundleScanInput("");
    },
    [bundleScanMutation, scannedBundles],
  );

  const handleRemoveBundle = (key: string) => {
    setScannedBundles((prev) => prev.filter((b) => b.key !== key));
  };

  const handleBack = () => {
    setStep("select-order");
    setScannedBundles([]);
    setAgree(false);
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const bundleIds = scannedBundles
        .map((b) => b.id)
        .filter((id): id is string => Boolean(id));

      const response = await apiClient.stockMovement.v1StockMovementsStockOutManualPost({
        v1StockMovementsStockOutManualPostRequest: {
          bundleIds,
        },
      });
      return response.data;
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || "Failed to stock out");
    },
    onSuccess: (response) => {
      const data = response.data;
      const results = data?.results ?? [];
      const scannedBundleLookup = new Map<string, ScannedBundle>();
      scannedBundles.forEach((item) => {
        [item.id, item.bundleCode, item.QrBatchId, item.Batch?.batchCode]
          .filter((key): key is string => Boolean(key))
          .forEach((key) => scannedBundleLookup.set(key, item));
      });
      const getScannedBundle = (bundleRef?: string) =>
        bundleRef ? scannedBundleLookup.get(bundleRef) : undefined;

      const successItems = results
        .filter((x) => x.status === "SUCCESS")
        .map((x) => {
          const scannedBundle = getScannedBundle(x.bundleId);
          return {
            bundleCode: scannedBundle?.bundleCode ?? x.bundleId ?? "-",
            bundleName: scannedBundle?.ProductMaster?.name ?? undefined,
            status: "SUCCESS" as const,
          };
        });

      const failedItems = results
        .filter((x) => x.status !== "SUCCESS")
        .map((x) => {
          const scannedBundle = getScannedBundle(x.bundleId);
          return {
            bundleCode: scannedBundle?.bundleCode ?? x.bundleId ?? "-",
            bundleName: scannedBundle?.ProductMaster?.name ?? undefined,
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
      setScannedBundles([]);
      setAgree(false);
      setBundleScanInput("");
    },
  });

  const handleSubmit = async () => {
    if (scannedBundles.length === 0) {
      message.warning("Please scan at least one bundle");
      return;
    }

    if (hasDifferentProjectBundle && !agree) {
      message.warning(
        "Please agree to proceed with bundles from different projects",
      );
      return;
    }

    submitMutation.mutate();
  };

  const handleClose = () => {
    setStep("select-order");
    setOrderScanInput("");
    setBundleScanInput("");
    setOrderData(null);
    setScannedBundles([]);
    setAgree(false);
    form.resetFields();
    onClose();
  };

  const handleCloseResultModal = () => {
    setResultModalOpen(false);
    setStockProcessResult(null);
  };

  const orderItems =
    currentOrderData?.Items?.map((
      item: V1QrOrderCodeGet200ResponseDataItemsInner,
      index: number,
    ) => ({
      ...item,
      key: item.id || `item-${index}`,
    })) || [];

  const orderFulfillmentColumns: ColumnsType<OrderItem> = [
    {
      title: "#",
      width: 50,
      render: (_value, _record, index: number) => index + 1,
    },
    {
      title: "Item Code",
      dataIndex: "ItemCode",
      render: (value: string | null) => value || "-",
    },
    {
      title: "Product Name",
      dataIndex: "snapProductName",
    },
    {
      title: "Qty Order",
      dataIndex: "quantity",
      align: "center" as const,
    },
    {
      title: "Qty To Out",
      dataIndex: "qtyOut",
      align: "center" as const,
      render: (value: number | undefined) => value || 0,
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status: string) => (
        <span
          className={
            status === "FULFILLED" ? "text-green-600" : "text-gray-500"
          }
        >
          {status || "Pending"}
        </span>
      ),
    },
  ];

  const scannedBundleColumns: ColumnsType<ScannedBundle> = [
    {
      title: "#",
      width: 48,
      render: (_value, _record, index: number) => index + 1,
    },
    {
      title: "BUNDLE ID",
      width: 150,
      render: (record) => record.Batch?.batchCode || "-",
    },
    {
      title: "ITEM CODE",
      width: 180,
      render: (record) => record.Item?.itemCode || "-",
    },
    {
      title: "ITEM NAME",
      width: 200,
      render: (record) => record.ProductMaster?.name || "-",
    },
    {
      title: "PIECES / BUNDLE",
      width: 130,
      align: "center" as const,
      render: (record) => record.piecesCount ?? 0,
    },
    {
      title: "TOTAL QTY",
      width: 100,
      align: "center" as const,
      render: (record) => record.totalQuantity ?? 0,
    },
    {
      title: "ACTION",
      key: "action",
      width: 60,
      render: (record: ScannedBundle) => (
        <Button type="text" onClick={() => handleRemoveBundle(record.key)}>
          <DeleteIcon className="size-4" />
        </Button>
      ),
    },
  ];

  const grandTotal = scannedBundles.reduce(
    (sum, b) => sum + b.totalQuantity,
    0,
  );

  // const renderSelectOrderStep = () => (
  //   <>
  //     <div className="mb-4 space-y-4">
  //       <Input.Search
  //         placeholder="Scan Order QR Code (e.g., SO-JGP24-01369)"
  //         value={orderScanInput}
  //         onChange={(e) => setOrderScanInput(e.target.value)}
  //         onSearch={handleOrderScan}
  //         enterButton="Scan"
  //         loading={orderScanMutation.isPending}
  //         size="middle"
  //       />
  //       <div className="max-w-[250px] mx-auto rounded-lg overflow-hidden">
  //         <Scanner
  //           allowMultiple={false}
  //           scanDelay={2000}
  //           onScan={(result) => {
  //             const scannedQRCode = result[0].rawValue;
  //             const resultParse = parseQR<BundleQR>(scannedQRCode);
  //             if (!resultParse.code) return;
  //             handleOrderScan(resultParse.code);
  //           }}
  //           constraints={{
  //             facingMode: "environment",
  //             aspectRatio: 1,
  //             width: { ideal: 400 },
  //             height: { ideal: 400 },
  //           }}
  //         />
  //       </div>
  //     </div>

  //     <div className="w-full flex items-center my-6">
  //       <div className="flex-1 border-t border-gray-300"></div>
  //       <span className="mx-3 text-sm text-gray-500 uppercase">
  //         or Select Manually
  //       </span>
  //       <div className="flex-1 border-t border-gray-300"></div>
  //     </div>

  {
    /* <Form form={form} layout="vertical" requiredMark={false}>
        <SelectCustomerField disabled={false} onChange={handleCustomerChange} />
        <SelectProjectField
          customerId={formValues?.customer?.value}
          onChange={handleProjectChange}
        />
        <SelectOrderField projectId={formValues?.project} />
      </Form> */
  }
  //   </>
  // );

  const renderScanBundlesStep = () => {
    // useQRScanner({
    //   onScan: (result) => {
    //     const resultParse = parseQR<BundleQR>(result);
    //     if (!resultParse.code) return;
    //     handleBundleScan(resultParse.code);
    //   },
    // });

    return (
      <>
        <QRScanner
          onScan={(result) => {
            const resultParse = parseQR<BundleQR>(result);
            if (!resultParse.code) return;
            handleBundleScan(resultParse.code);
          }}
        />
        <div className="max-h-[600px] overflow-y-auto px-2">
          <div className="mb-4 space-y-4">
            <Input.Search
              placeholder="QR Scan (enter bundle ID like BATCH-A001)"
              value={bundleScanInput}
              onChange={(e) => setBundleScanInput(e.target.value)}
              onSearch={handleBundleScan}
              enterButton="Scan"
              loading={bundleScanMutation.isPending}
              size="middle"
            />
            <div className="max-w-[250px] mx-auto rounded-lg overflow-hidden">
              <Scanner
                allowMultiple={false}
                paused={bundleScanMutation.isPending}
                scanDelay={2000}
                onScan={(result) => {
                  const scannedQRCode = result[0].rawValue;
                  const resultParse = parseQR<BundleQR>(scannedQRCode);
                  if (!resultParse.code) return;
                  handleBundleScan(resultParse.code);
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
          {/* 
      <div className="mb-6">
        <Title level={5}>
          Order Fulfillment - {currentOrderData?.orderCode || ""}
        </Title>
        <Table
          columns={orderFulfillmentColumns}
          dataSource={orderItems}
          pagination={false}
          size="small"
        />
      </div> */}

          <div className="mb-6">
            <Title level={5}>Scanned Bundle List</Title>
            <Table
              columns={scannedBundleColumns}
              dataSource={scannedBundles}
              pagination={false}
              size="small"
              rowClassName={(record) =>
                record.isDifferentProject ? "bg-red-50" : ""
              }
              locale={{
                emptyText: (
                  <div className="py-10 flex items-center justify-center gap-3 text-secondary">
                    <CubeScanIcon className="size-6 text-primary" />
                    <span>Please scan the QR code on the bundle</span>
                  </div>
                ),
              }}
            />

            {hasDifferentProjectBundle && (
              <div className="mt-4 space-y-3">
                <Text type="danger" className="block text-sm">
                  * One or more bundle(s) belong to a different project
                  (highlighted above). By proceeding, you acknowledge that these
                  bundles will be assigned to this project and a PO Reproduce
                  will be created automatically.
                </Text>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>I understand and agree to proceed.</span>
                </label>
              </div>
            )}
          </div>

          <div className="mt-8 p-5 border rounded-xl">
            <Row justify="space-between" align="middle">
              <Col>
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
                    <BagIcon className="size-5 text-primary" />
                  </div>
                  <Text className="text-base font-semibold">GRAND TOTAL</Text>
                </div>
              </Col>
              <Col>
                <Text className="text-xl font-bold">{grandTotal} Items</Text>
              </Col>
            </Row>
          </div>
        </div>
      </>
    );
  };

  // const modalFooter =
  //   step === "select-order" ? (
  //     <Button
  //       block
  //       className="rounded-full!"
  //       variant="solid"
  //       color="default"
  //       onClick={handleConfirmOrder}
  //       disabled={!orderId && !orderData}
  //       loading={loadingOrderData}
  //     >
  //       CONFIRM
  //     </Button>
  //   ) : (
  //     <div className="flex gap-2">
  //       <Button className="rounded-full!" onClick={handleBack}>
  //         Back
  //       </Button>
  //       <Button
  //         block
  //         className="rounded-full!"
  //         variant="solid"
  //         color="default"
  //         onClick={handleSubmit}
  //         loading={submitting}
  //         disabled={
  //           scannedBundles.length === 0 || (hasDifferentProjectBundle && !agree)
  //         }
  //       >
  //         CONFIRM
  //       </Button>
  //     </div>
  //   );

  return (
    <>
      <Modal
        open={open}
        onCancel={handleClose}
        width={1100}
        title={<div className="text-left text-lg font-bold">STOCK OUT</div>}
        footer={
          <div className="flex gap-2">
            <Button
              block
              className="rounded-full!"
              variant="solid"
              color="default"
              onClick={handleSubmit}
              loading={submitMutation.isPending}
              disabled={
                scannedBundles.length === 0 ||
                (hasDifferentProjectBundle && !agree)
              }
            >
              CONFIRM
            </Button>
          </div>
        }
      >
        {renderScanBundlesStep()}
        {/* {step === "select-order"
          ? renderSelectOrderStep()
          : renderScanBundlesStep()} */}
      </Modal>

      <StockProcessResultModal
        open={resultModalOpen}
        type="stock-out"
        result={stockProcessResult}
        onClose={handleCloseResultModal}
      />
    </>
  );
};

export default StockOutModal;

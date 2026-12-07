import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Form, message, Modal, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useRef, useState } from "react";
import { apiClient } from "~/api/client";
import CubeScanIcon from "~/assets/cube-scan-icon";
import DeleteIcon from "~/assets/delete-icon";
import { queries } from "~/queries";
import type { V1QrBundleCodeGet200ResponseData } from "~/sdk";
import AdjustmentConfigurationStep, {
  ADJUSTMENT_ALLOCATION_ERROR,
  canAllocateResultLengthsToSourcePanels,
  type AdjustmentSourceBundleGroup,
} from "./adjustment-configuration-step";
import {
  calculateAdjustmentGroupPreview,
  normalizeResultRows,
  type AddAdjustmentFormFields,
} from "./adjustment-payload";
import AdjustmentScanStep from "./adjustment-scan-step";
import PopupMaterialIsNotAllocatedConfirmation from "./popup-material-is-not-allocated-confirmation";

const { Title } = Typography;

const ADJUSTMENT_SOURCE_BUNDLE_ALLOWED_STATUSES = [
  "QR_GENERATED",
  "IN_STOCK",
] as const;

type Props = {
  open: boolean;
  onClose: () => void;
};

type ModalStep = "scan" | "configure";

type ApiMutationError = {
  message?: string;
  response?: {
    data?: {
      message?: string;
    };
  };
};

function getBundleIdentity(bundle: V1QrBundleCodeGet200ResponseData) {
  return bundle.bundleCode;
}

function getBundleIdentityKeys(
  bundle: Partial<V1QrBundleCodeGet200ResponseData>,
) {
  return [bundle.bundleCode].filter((key): key is string => Boolean(key));
}

function getBundleGroupKey(bundle: V1QrBundleCodeGet200ResponseData) {
  return [
    bundle.ProductMaster?.id,
    bundle.Item?.id,
    bundle.Item?.lengthMm,
  ].join("__");
}

function getScannedBundleGroups(
  bundles: V1QrBundleCodeGet200ResponseData[],
): AdjustmentSourceBundleGroup[] {
  const groups = new Map<string, AdjustmentSourceBundleGroup>();

  bundles.forEach((bundle) => {
    const ProductMasterId = bundle.ProductMaster?.id;
    const sourceItemId = bundle.Item?.id;
    const sourceLengthMm = bundle.Item?.lengthMm;

    if (!ProductMasterId || !sourceItemId || !sourceLengthMm) return;

    const key = getBundleGroupKey(bundle);
    const existing = groups.get(key);
    if (existing) {
      existing.sourceBundles.push(bundle);
      return;
    }

    groups.set(key, {
      key,
      ProductMasterId,
      sourceItemId,
      sourceItemCode: bundle.Item?.itemCode ?? "-",
      sourceLengthMm,
      productName: bundle.ProductMaster?.name,
      displaySpecification: bundle.ProductMaster?.displaySpecification,
      sourceBundles: [bundle],
    });
  });

  return Array.from(groups.values());
}

const AddAdjustmentModal = ({ open, onClose }: Props) => {
  const queryClient = useQueryClient();
  const { notification } = App.useApp();
  const [form] = Form.useForm<AddAdjustmentFormFields>();
  const [step, setStep] = useState<ModalStep>("scan");
  const [scannedBundles, setScannedBundles] = useState<
    V1QrBundleCodeGet200ResponseData[]
  >([]);
  const [isMaterialWarningOpen, setIsMaterialWarningOpen] = useState(false);
  const [pendingAdjustmentValues, setPendingAdjustmentValues] =
    useState<AddAdjustmentFormFields | null>(null);
  const scannedBundleKeysRef = useRef(new Set<string>());
  const scannedBundleGroups = getScannedBundleGroups(scannedBundles);

  const handleRemoveBundle = (bundleCode?: string | null) => {
    if (!bundleCode) return;
    const removedBundle = scannedBundles.find(
      (item) => item.bundleCode === bundleCode,
    );
    getBundleIdentityKeys(removedBundle ?? {}).forEach((key) => {
      scannedBundleKeysRef.current.delete(key);
    });
    setScannedBundles((prev) =>
      prev.filter((item) => item.bundleCode !== bundleCode),
    );
  };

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

      if (
        data.status &&
        !ADJUSTMENT_SOURCE_BUNDLE_ALLOWED_STATUSES.includes(
          data.status as (typeof ADJUSTMENT_SOURCE_BUNDLE_ALLOWED_STATUSES)[number],
        )
      ) {
        message.error("Source bundle must be QR Generated or In Stock");
        return;
      }

      if (!data.id || !data.bundleCode) {
        message.error("Scanned bundle data is incomplete");
        return;
      }

      if (!data.ProductMaster?.id || !data.Item?.id) {
        message.error("Scanned bundle is missing source item data");
        return;
      }

      if (!data.Item.lengthMm) {
        message.error("Scanned bundle is missing source item length");
        return;
      }

      const bundleKeys = getBundleIdentityKeys(data);

      if (bundleKeys.some((key) => scannedBundleKeysRef.current.has(key))) {
        message.warning("This bundle has already been scanned");
        return;
      }

      bundleKeys.forEach((key) => scannedBundleKeysRef.current.add(key));
      setScannedBundles((prev) => [...prev, data]);
      message.success("Bundle scanned successfully");
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (values: AddAdjustmentFormFields) => {
      const payloadGroups = scannedBundleGroups.map((group, groupIndex) => ({
        ProductMasterId: group.ProductMasterId,
        sourceLengthMm: group.sourceLengthMm,
        sourceBundleIds: group.sourceBundles
          .map((item) => item.id)
          .filter((id): id is string => Boolean(id)),
        results: normalizeResultRows(values.groups?.[groupIndex]?.results),
      }));

      if (payloadGroups.length === 0) {
        throw new Error("Please scan at least one source bundle");
      }

      if (payloadGroups.some((group) => group.sourceBundleIds.length === 0)) {
        throw new Error("Scanned bundle data is incomplete");
      }

      const hasInvalidAllocation = scannedBundleGroups.some(
        (group, groupIndex) => {
          const sourcePiecesCount = group.sourceBundles.reduce(
            (sum, bundle) => sum + (bundle.piecesCount ?? 0),
            0,
          );

          return !canAllocateResultLengthsToSourcePanels(
            group.sourceLengthMm,
            sourcePiecesCount,
            values.groups?.[groupIndex]?.results,
          );
        },
      );

      if (hasInvalidAllocation) {
        throw new Error(ADJUSTMENT_ALLOCATION_ERROR);
      }

      const response = await apiClient.adjustment.v1AdjustmentsPost({
        v1AdjustmentsPostRequest: {
          groups: payloadGroups,
        },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.adjustments.list._def,
        exact: false,
      });
    },
  });

  const handleScan = useCallback(
    (bundleCode: string) => {
      if (!bundleCode) {
        message.warning("Please enter a bundle ID");
        return;
      }

      if (
        scannedBundles.some(
          (item) =>
            getBundleIdentity(item) === bundleCode ||
            item.bundleCode === bundleCode ||
            item.Batch?.batchCode === bundleCode ||
            item.id === bundleCode,
        )
      ) {
        message.warning("This bundle has already been scanned");
        form.setFieldValue("scanInput", "");
        return;
      }

      scanMutation.mutate(bundleCode);
      form.setFieldValue("scanInput", "");
    },
    [form, scanMutation, scannedBundles],
  );

  const handleClose = () => {
    setStep("scan");
    form.resetFields();
    setScannedBundles([]);
    setIsMaterialWarningOpen(false);
    setPendingAdjustmentValues(null);
    scannedBundleKeysRef.current.clear();
    onClose();
  };

  const handleNext = () => {
    if (scannedBundles.length === 0) {
      message.warning("Please scan at least one source bundle");
      return;
    }

    form.setFieldValue(
      "groups",
      scannedBundleGroups.map((_group, index) => ({
        results: form.getFieldValue(["groups", index, "results"]) ?? [],
      })),
    );
    setStep("configure");
  };

  const hasMaterialOffcut = (values: AddAdjustmentFormFields) => {
    return scannedBundleGroups.some((group, groupIndex) => {
      const preview = calculateAdjustmentGroupPreview(
        group.sourceLengthMm,
        group.sourceBundles,
        values.groups?.[groupIndex]?.results,
      );

      return preview.offcutLengthMm > 0;
    });
  };

  const submitAdjustment = (values: AddAdjustmentFormFields) => {
    submitMutation.mutate(values, {
      onSuccess: () => {
        notification.success({
          message: "Adjustment Created Successfully",
          description: "The adjustment has been created successfully.",
        });
        handleClose();
      },
      onError: (error: unknown) => {
        const err = error as ApiMutationError;
        setIsMaterialWarningOpen(false);
        setPendingAdjustmentValues(null);
        notification.error({
          message: "Unable to Create Adjustment",
          description:
            err.response?.data?.message ||
            err.message ||
            "Failed to create adjustment",
        });
      },
    });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (hasMaterialOffcut(values)) {
        setPendingAdjustmentValues(values);
        setIsMaterialWarningOpen(true);
        return;
      }

      submitAdjustment(values);
    } catch {
      message.warning("Please complete New Item Configuration");
    }
  };

  const handleConfirmMaterialWarning = () => {
    if (!pendingAdjustmentValues) {
      setIsMaterialWarningOpen(false);
      return;
    }

    submitAdjustment(pendingAdjustmentValues);
  };

  const itemColumns: ColumnsType<V1QrBundleCodeGet200ResponseData> = [
    {
      title: "#",
      width: 50,
      render: (_value, _record, index) => index + 1,
    },
    {
      title: "BUNDLE ID",
      width: 180,
      render: (record) => record.bundleCode ?? record.Batch?.batchCode ?? "-",
    },
    {
      title: "ITEM CODE",
      width: 180,
      render: (record) => record.Item?.itemCode ?? "-",
    },
    {
      title: "ITEM NAME",
      width: 220,
      render: (record) => (
        <div>
          <div className="font-medium">{record.ProductMaster?.name ?? "-"}</div>
          <div className="text-xs text-gray-500">
            {record.ProductMaster?.displaySpecification}
          </div>
        </div>
      ),
    },
    {
      title: "PIECES / BUNDLE",
      dataIndex: "piecesCount",
      width: 150,
      align: "center",
    },
  ];

  const scanItemColumns: ColumnsType<V1QrBundleCodeGet200ResponseData> = [
    ...itemColumns,
    {
      title: "ACTION",
      key: "action",
      width: 80,
      align: "center",
      render: (_value, record) => (
        <Button
          danger
          size="small"
          onClick={() => handleRemoveBundle(record.bundleCode)}
          icon={<DeleteIcon className="size-4" />}
        />
      ),
    },
  ];

  const modalFooter =
    step === "scan" ? (
      <Button
        block
        className="rounded-full!"
        variant="solid"
        color="default"
        onClick={handleNext}
        disabled={scannedBundles.length === 0}
      >
        CONFIRM
      </Button>
    ) : (
      <div className="grid grid-cols-2 gap-6">
        <Button
          block
          className="rounded-full!"
          color="default"
          onClick={() => setStep("scan")}
        >
          CANCEL
        </Button>
        <Button
          block
          className="rounded-full!"
          variant="solid"
          color="default"
          onClick={handleSubmit}
          loading={submitMutation.isPending}
        >
          SAVE
        </Button>
      </div>
    );

  return (
    <>
      <Modal
        open={open}
        onCancel={handleClose}
        width={step === "configure" ? 1132 : 1000}
        title={step === "configure" ? "ADJUSTMENT" : "ADD ADJUSTMENT"}
        footer={modalFooter}
      >
        <Form form={form} layout="vertical" initialValues={{ groups: [] }}>
          {step === "scan" && (
            <AdjustmentScanStep
              isScanning={scanMutation.isPending}
              onSearchScan={handleScan}
            />
          )}

          {step === "scan" && (
            <>
              <Title level={4} className="mb-4">
                Item List
              </Title>
              <Table
                rowKey="id"
                columns={scanItemColumns}
                dataSource={scannedBundles}
                pagination={false}
                size="large"
                locale={{
                  emptyText: (
                    <div className="py-10 flex items-center justify-center gap-3 text-secondary">
                      <CubeScanIcon className="size-6 text-primary" />
                      <span>Please scan the QR code on the source bundle</span>
                    </div>
                  ),
                }}
              />
            </>
          )}
          {step === "configure" && (
            <AdjustmentConfigurationStep groups={scannedBundleGroups} />
          )}
        </Form>
      </Modal>
      <PopupMaterialIsNotAllocatedConfirmation
        open={isMaterialWarningOpen}
        onClose={() => {
          setIsMaterialWarningOpen(false);
          setPendingAdjustmentValues(null);
        }}
        onConfirm={handleConfirmMaterialWarning}
        confirmLoading={submitMutation.isPending}
      />
    </>
  );
};

export default AddAdjustmentModal;

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Button,
  ConfigProvider,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
} from "antd";
import type { LabeledValue } from "antd/es/select";
import type { UploadFile } from "antd/es/upload";
import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import { apiClient } from "~/api/client";
import AlertIcon from "~/assets/alert-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import HashtagIcon from "~/assets/hashtag-icon";
import TrashIcon from "~/assets/trash-icon";
import Card from "~/components/card";
import Loading from "~/components/loading";
import Tag from "~/components/tag";
import UploadFormItem from "~/components/upload-form-item";
import { replacementClaimReasonOptions } from "~/lib/replacement-claim-reasons";
import { capitalize } from "~/lib/utils";
import { useSelectedProject } from "~/providers/project-provider";
import { queries } from "~/queries";
import {
  V1OrdersGet200ResponseDataRecordsInnerStatusEnum,
  V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum,
  V1ReplacementClaimsPostRequestTypeEnum,
  V1UploadPresignedUrlsPostRequestFilesInnerContextEnum,
  type V1ReplacementClaimsPostRequest,
  type V1ReplacementClaimsPostRequestItemsInner,
} from "~/sdk";

interface ReplacementItem {
  OrderItemId: string | null;
  itemLabel?: string;
  category: "PANEL" | "ACCESSORY" | null;
  orderedQty: number | null;
  claimQty: number;
  reasonCode?: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum;
  files: UploadFile[];
  uploadedFileIds?: string[];
}

interface FormFields {
  order: LabeledValue | null;
  replacementType: V1ReplacementClaimsPostRequestTypeEnum;
  replacementItems: ReplacementItem[];
}

const buildPresignedPayload = (values: FormFields) => {
  const orderId = values.order?.value;

  if (!orderId) throw new Error("Order is required");

  return {
    files: values.replacementItems.flatMap((item) =>
      item.files
        .filter((f) => f.originFileObj)
        .map((file, fileIndex) => {
          const rawFile = file.originFileObj as File;

          return {
            clientKey: `replacement-${item.OrderItemId}-file-${fileIndex}`,
            context:
              V1UploadPresignedUrlsPostRequestFilesInnerContextEnum.OrderReplacementClaimPhoto,
            entityId: String(orderId),
            contentType: rawFile.type,
            originalName: rawFile.name,
            fileSize: rawFile.size,
          };
        }),
    ),
  };
};

const buildReplacementItemsPayload = (
  replacementItems: ReplacementItem[],
  uploadedFiles: { fileId: string; clientKey: string }[],
): V1ReplacementClaimsPostRequestItemsInner[] => {
  return replacementItems.map((item, index) => {
    const prefix = `replacement-${item.OrderItemId}-file-`;

    const photoUploadIds = uploadedFiles
      .filter((f) => f.clientKey.startsWith(prefix))
      .map((f) => f.fileId);

    return {
      OrderItemId: item.OrderItemId!,
      claimQty: item.claimQty,
      displayOrder: index + 1, // 🔥 unique & sequential
      reasonCode: item.reasonCode!,
      ...(photoUploadIds.length ? { photoUploadIds } : {}),
    };
  });
};
function SelectOrderField({ disabled }: { disabled?: boolean }) {
  const { activeProject } = useSelectedProject();

  const form = Form.useFormInstance<FormFields>();
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.orders.dropdown({
      pageSize: 100,
      search,
      projectId: activeProject?.id,
      status: V1OrdersGet200ResponseDataRecordsInnerStatusEnum.OrderConfirmed,
    }),
  );
  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  return (
    <Form.Item<FormFields>
      name="order"
      rules={[{ required: true }]}
      style={{ marginBottom: 0 }}
    >
      <Select
        placeholder="Search Order ID or PO Number"
        options={data?.map((order) => ({
          label: order.customerPoNumber ? (
            <span>
              {`${order.orderCode}`}{" "}
              <Tag color="orange" className="ml-1 text-body-1">
                {order.customerPoNumber}
              </Tag>
            </span>
          ) : (
            order.orderCode
          ),
          value: order.id,
        }))}
        labelInValue
        suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
        filterOption={false}
        loading={isPending || isFetching}
        onSearch={(value) => updateSearch(value)}
        allowClear
        showSearch
        notFoundContent={isPending ? <Loading /> : <Empty />}
        onSelect={() => {
          form.setFieldsValue({
            replacementItems: [
              {
                OrderItemId: null,
                itemLabel: undefined,
                category: null,
                orderedQty: null,
                claimQty: 0,
                reasonCode: undefined,
                files: [],
              },
            ],
          });
        }}
        disabled={disabled}
      />
    </Form.Item>
  );
}

function ChooseReplacementItems() {
  const form = Form.useFormInstance<FormFields>();
  const selectedOrderId = Form.useWatch(["order", "value"], form) ?? "";
  const [search, setSearch] = useState("");
  const updateSearch = useDebouncedCallback(setSearch, 400);
  const { data, isPending, isFetching } = useQuery({
    ...queries.orders.dropdownItems({
      orderId: selectedOrderId,
      search,
      pageSize: 100,
    }),
    enabled: !!selectedOrderId,
  });

  useEffect(() => {
    updateSearch.cancel();
    setSearch("");
  }, [selectedOrderId, updateSearch]);

  const selectedReplacementItems =
    Form.useWatch(["replacementItems"], form) ?? [];

  if (!selectedOrderId) {
    return (
      <div className="bg-red-100 px-6 py-4 flex items-center gap-4 rounded-lg border ">
        <AlertIcon className="text-destructive size-6 shrink-0" />
        <p className="text-subtitle-2 font-medium text-neutral-80 tracking-tight">
          Please select order to continue.
        </p>
      </div>
    );
  }
  const orderProducts = (data ?? []).flatMap((item) => {
    if (
      !item.id ||
      (item.category !== "PANEL" && item.category !== "ACCESSORY")
    ) {
      return [];
    }

    return [
      {
        label: `${item.snapProductName} - ${item.itemCode ?? item.snapProductCode} (${item.category})`,
        value: item.id,
        orderedQty: item.quantity ?? 0,
        category: item.category,
      },
    ];
  });

  const handleProductChange = (value: string, name: number) => {
    const selectedProduct = orderProducts.find((p) => p.value === value);
    form.setFieldValue(
      ["replacementItems", name, "itemLabel"],
      selectedProduct?.label,
    );
    form.setFieldValue(
      ["replacementItems", name, "category"],
      selectedProduct?.category ?? null,
    );
    form.setFieldValue(["replacementItems", name, "reasonCode"], undefined);
    form.setFieldValue(
      ["replacementItems", name, "orderedQty"],
      selectedProduct?.orderedQty ?? null,
    );
    if (selectedProduct) {
      form.setFieldValue(["replacementItems", name, "claimQty"], 1);
    }
  };

  return (
    <ConfigProvider theme={{ components: { Form: { itemMarginBottom: 24 } } }}>
      <Form.List
        name="replacementItems"
        rules={[
          {
            validator: async (_, replacementItems) => {
              if (!replacementItems || replacementItems.length === 0) {
                return Promise.reject(
                  new Error("At least one replacement item is required"),
                );
              }
            },
          },
        ]}
      >
        {(fields, { add, remove }, { errors }) => (
          <>
            {fields.length === 0 && (
              <Empty
                description="No replacement items added yet"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className="py-8"
              />
            )}
            <div className="divide-y space-y-5">
              {fields.map(({ key, name }, index) => {
                const selectedItem = selectedReplacementItems[name];
                const category = selectedItem?.category;
                const itemOptions = orderProducts.map((item) => ({
                  label: item.label,
                  value: item.value,
                  disabled: selectedReplacementItems.some(
                    (selected, selectedIndex) =>
                      selectedIndex !== name &&
                      selected.OrderItemId === item.value,
                  ),
                }));
                if (
                  selectedItem?.OrderItemId &&
                  !itemOptions.some(
                    (item) => item.value === selectedItem.OrderItemId,
                  )
                ) {
                  itemOptions.unshift({
                    label: selectedItem.itemLabel ?? selectedItem.OrderItemId,
                    value: selectedItem.OrderItemId,
                    disabled: false,
                  });
                }
                return (
                  <div key={key}>
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-subtitle-1 font-black text-neutral-90">
                        Order Replacement Item #{index + 1}
                      </span>
                      <Button
                        icon={<TrashIcon className="size-5" />}
                        onClick={() => remove(name)}
                        size="small"
                        danger
                      />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-6">
                      <div>
                        <Form.Item
                          name={[name, "OrderItemId"]}
                          label="Item"
                          rules={[
                            {
                              required: true,
                              message: "Please select item",
                            },
                          ]}
                        >
                          <Select
                            placeholder="Select Item"
                            options={itemOptions}
                            showSearch
                            filterOption={false}
                            loading={isPending || isFetching}
                            notFoundContent={
                              isPending || isFetching ? <Loading /> : <Empty />
                            }
                            onSearch={updateSearch}
                            onOpenChange={(open) => {
                              if (!open) {
                                updateSearch.cancel();
                                setSearch("");
                              }
                            }}
                            onChange={(value) =>
                              handleProductChange(value, name)
                            }
                            size="large"
                            suffixIcon={
                              <ArrowDownBoldIcon className="text-neutral-60" />
                            }
                          />
                        </Form.Item>
                        <Form.Item name={[name, "itemLabel"]} hidden>
                          <Input />
                        </Form.Item>
                        <Form.Item name={[name, "category"]} hidden>
                          <Input />
                        </Form.Item>
                        <Form.Item
                          dependencies={[
                            ["replacementItems", name, "OrderItemId"],
                          ]}
                          noStyle
                        >
                          {({ getFieldValue }) => {
                            const OrderItemId = getFieldValue([
                              "replacementItems",
                              name,
                              "OrderItemId",
                            ]);
                            const orderedQty = getFieldValue([
                              "replacementItems",
                              name,
                              "orderedQty",
                            ]);
                            return (
                              <Form.Item
                                name={[name, "claimQty"]}
                                label="Claim Quantity"
                                rules={[
                                  {
                                    required: true,
                                    message: "Please enter claim quantity",
                                  },
                                  {
                                    validator: (_, value) => {
                                      if (value && value > orderedQty) {
                                        return Promise.reject(
                                          new Error(
                                            `Claim quantity cannot exceed ordered quantity (${orderedQty})`,
                                          ),
                                        );
                                      }
                                      if (value && value < 1) {
                                        return Promise.reject(
                                          new Error(
                                            "Claim quantity must be at least 1",
                                          ),
                                        );
                                      }
                                      return Promise.resolve();
                                    },
                                  },
                                ]}
                              >
                                <InputNumber
                                  min={1}
                                  placeholder="Enter claim quantity"
                                  style={{ width: "100%" }}
                                  disabled={!OrderItemId}
                                />
                              </Form.Item>
                            );
                          }}
                        </Form.Item>
                        <Form.Item
                          name={[name, "reasonCode"]}
                          label="Reason"
                          rules={[
                            { required: true, message: "Please select a reason" },
                          ]}
                        >
                          <Select
                            placeholder="Select Reason"
                            options={
                              category
                                ? replacementClaimReasonOptions[category]
                                : []
                            }
                            disabled={!category}
                            size="large"
                            suffixIcon={
                              <ArrowDownBoldIcon className="text-neutral-60" />
                            }
                          />
                        </Form.Item>
                      </div>
                      <div>
                        <Form.Item
                          name={[name, "orderedQty"]}
                          label="Ordered Quantity"
                        >
                          <Input disabled style={{ width: "100%" }} />
                        </Form.Item>
                        <UploadFormItem
                          formItemProps={{
                            listName: ["replacementItems", name, "files"],
                            name: [name, "files"],
                            label: "Upload DO / Photos as Proof",
                            placeholder: "Select Files",
                            rules: [
                              {
                                required: true,
                                message: "Please DO / Photos as Proof",
                              },
                            ],
                          }}
                          uploadProps={{
                            accept: "image/png, image/jpeg, application/pdf",
                            multiple: true,
                            maxCount: 5,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Button
              type="primary"
              onClick={() => {
                add({
                  OrderItemId: null,
                  itemLabel: undefined,
                  category: null,
                  orderedQty: null,
                  claimQty: 1,
                  reasonCode: undefined,
                  files: [],
                });
              }}
              size="middle"
              block
            >
              + ADD NEW ITEM
            </Button>

            <Form.ErrorList errors={errors} className="text-destructive mt-2" />
          </>
        )}
      </Form.List>
    </ConfigProvider>
  );
}

const ReplacementOrderForm = ({
  isSubmitting = false,
  onSubmit,
  initialValues = undefined,
}: {
  isSubmitting: boolean;
  onSubmit: (values: V1ReplacementClaimsPostRequest) => void;
  initialValues?: Partial<FormFields>;
}) => {
  const navigate = useNavigate();
  const [form] = Form.useForm<FormFields>();

  const uploadMutation = useMutation({
    mutationFn: async (values: FormFields) => {
      const presignedPayload = buildPresignedPayload(values);

      if (!presignedPayload.files.length) return null;

      const presignedResponse =
        await apiClient.upload.v1UploadPresignedUrlsPost({
          v1UploadPresignedUrlsPostRequest: presignedPayload,
        });

      const presignedFiles = presignedResponse.data.data?.files;

      if (!presignedFiles?.length) {
        throw new Error("Failed to get presigned URLs");
      }

      const fileMap = new Map<string, File>();

      values.replacementItems.forEach((item) => {
        item.files
          .filter((f) => f.originFileObj)
          .forEach((file, fileIndex) => {
            const key = `replacement-${item.OrderItemId}-file-${fileIndex}`;
            fileMap.set(key, file.originFileObj as File);
          });
      });

      await Promise.all(
        presignedFiles.map((presigned) => {
          const rawFile = fileMap.get(presigned.clientKey!);
          if (!rawFile) {
            throw new Error(
              `File not found for clientKey ${presigned.clientKey}`,
            );
          }
          return axios.put(presigned.presignedUrl!, rawFile, {
            headers: {
              "Content-Type": rawFile.type,
            },
          });
        }),
      );

      return presignedFiles.map((file) => ({
        fileId: String(file.id),
        clientKey: String(file.clientKey),
      }));
    },
  });

  return (
    <div className="section py-6 flex-1">
      <Form
        layout="vertical"
        className="space-y-8"
        form={form}
        requiredMark={false}
        initialValues={initialValues}
        onFinish={async (values) => {
          const uploadedFiles = await uploadMutation.mutateAsync(values);
          const replacementItemsPayload = buildReplacementItemsPayload(
            values.replacementItems,
            uploadedFiles ?? [],
          );

          onSubmit({
            OrderId: Number(values.order?.value),
            items: replacementItemsPayload,
            type: values.replacementType,
          });
        }}
      >
        <div className="grid grid-cols-2 gap-8">
          <Card
            title="Choose Order"
            icon={<BoxOutlineIcon className="size-5" />}
            separator
          >
            <SelectOrderField disabled={Boolean(initialValues?.order?.value)} />
          </Card>
          <Card
            title="Replacement Type"
            icon={<BoxOutlineIcon className="size-5" />}
            separator
          >
            <Form.Item<FormFields>
              name="replacementType"
              rules={[{ required: true }]}
              style={{ marginBottom: 0 }}
            >
              <Select
                placeholder="Select Replacement Type"
                options={Object.values(
                  V1ReplacementClaimsPostRequestTypeEnum,
                ).map((type) => ({
                  label: capitalize(type),
                  value: type,
                }))}
                suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
                filterOption
                optionFilterProp="label"
                showSearch
              />
            </Form.Item>
          </Card>
        </div>
        <Card
          title="List Items"
          icon={<HashtagIcon className="size-5" />}
          separator
        >
          <ChooseReplacementItems />
        </Card>
        <div className="flex gap-6 justify-end">
          <Button
            size="large"
            htmlType="submit"
            className="w-[180px]"
            color="default"
            disabled={isSubmitting}
            onClick={() => {
              navigate(-1);
            }}
          >
            CANCEL
          </Button>
          <Button
            size="large"
            htmlType="submit"
            className="w-[180px]"
            variant="solid"
            color="default"
            loading={isSubmitting || uploadMutation.isPending}
          >
            SUBMIT
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ReplacementOrderForm;

import { useQuery } from "@tanstack/react-query";
import { App, Button, Empty, Form, Input, InputNumber, Table } from "antd";
import { useEffect, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import AddIcon from "~/assets/add-icon";
import AlertIcon from "~/assets/alert-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import CloseCircleBoldIcon from "~/assets/close-circle-bold-icon";
import MinusIcon from "~/assets/minus-icon";
import SearchIcon from "~/assets/search-icon";
import ShopAddOutlineIcon from "~/assets/shop-add-outline-icon";
import TrashIcon from "~/assets/trash-icon";
import Card from "~/components/card";
import {
  getTruckWeightValidation,
  roundWeightKg,
  type TruckToleranceValues,
} from "~/lib/truck-tolerance";
import ZoomImage from "~/components/zoom-image";
import { cn, formatNumber } from "~/lib/utils";
import { queries } from "~/queries";
import { ORDER_FORM_LIMITS } from "~/lib/order-creation";
import type { V1OrdersAvailableProductsGet200ResponseDataRecordsInner } from "~/sdk";

export type AccessoriesFields = {
  items: (V1OrdersAvailableProductsGet200ResponseDataRecordsInner & {
    id: string;
    quantity: number;
    totalWeight: number;
  })[];
  totalWeight: number;
};

function DescriptionCell({ value }: { value?: string | null }) {
  return <div className="whitespace-normal break-words">{value || "-"}</div>;
}

function WeightField({ index, weight }: { index: number; weight: number }) {
  const form = Form.useFormInstance<AccessoriesFields>();
  const quantity = Form.useWatch(["items", index, "quantity"], form) ?? 0;

  const itemWeight = roundWeightKg(weight * quantity);

  useEffect(() => {
    form.setFieldValue(["items", index, "totalWeight"], itemWeight);
  }, [itemWeight]);

  return (
    <div>
      <Form.Item noStyle name={[index, "totalWeight"]} />
      <span>{formatNumber(itemWeight)}</span>
    </div>
  );
}

const ListOfAccessories = ({
  readOnly = false,
  selfCollection,
  projectId,
  totalPanelItemCount,
}: {
  readOnly?: boolean;
  selfCollection: boolean;
  projectId?: string;
  totalPanelItemCount: number;
}) => {
  const form = Form.useFormInstance<AccessoriesFields>();
  const { notification } = App.useApp();
  const selectedItems = Form.useWatch("items", form) ?? [];
  const [search, setSearch] = useState("");
  const availableProductsProjectId = projectId ?? "";

  const { data, isFetching } = useQuery({
    ...queries.orders.availableProducts({
      category: "ACCESSORY",
      search,
      fulfillmentMethod: selfCollection ? "SELF_COLLECTION" : undefined,
      projectId: availableProductsProjectId,
    }),
    enabled: Boolean(availableProductsProjectId),
  });

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  const [openSelection, setOpenSelection] = useState(false);

  return (
    <Card
      title="List of Accessories"
      icon={<BoxOutlineIcon className="size-5" />}
      separator
    >
      <div className="flex gap-4 items-center">
        <Input
          size="middle"
          placeholder="Search accessory by name or code..."
          prefix={<SearchIcon className="size-5" />}
          allowClear
          variant="filled"
          onFocus={() => {
            if (!openSelection) {
              setOpenSelection(true);
            }
          }}
          onChange={(e) => updateSearch(e.target.value)}
        />
        {openSelection && (
          <Button
            size="middle"
            variant="outlined"
            icon={<CloseCircleBoldIcon className="size-5" />}
            onClick={() => setOpenSelection(false)}
          />
        )}
      </div>
      {openSelection ? (
        <Table<any>
          rowKey="id"
          className="mt-4"
          dataSource={(data?.data ?? []) as any[]}
          loading={isFetching}
          pagination={false}
          rowSelection={{
            preserveSelectedRowKeys: true,
            selectedRowKeys: selectedItems.map((item) => item.id!),
            getCheckboxProps: (record) => ({
              disabled: readOnly || (
                !selectedItems.some((item) => item.id === record.id) &&
                selectedItems.length + totalPanelItemCount >= ORDER_FORM_LIMITS.itemRows
              ),
            }),
            onChange(selectedRowKeys, selectedRows) {
              if (readOnly) return;
              if (selectedRowKeys.length + totalPanelItemCount > ORDER_FORM_LIMITS.itemRows) {
                notification.error({
                  message: "Item Limit Exceeded",
                  description: "Maximum 50 panel and accessory rows combined.",
                });
                return;
              }
              const availableRows = new Map(
                [...selectedItems, ...selectedRows].filter(Boolean).map((item) => [item.id, item]),
              );
              form.setFieldValue(
                "items",
                selectedRowKeys.map((key) => availableRows.get(key)).filter(Boolean).map((item) => {
                  const prevValues = selectedItems.find(
                    (panel) => panel.id === item.id,
                  );
                  return {
                    ...item,
                    ...prevValues,
                    quantity: prevValues?.quantity ?? 1,
                  };
                }),
              );
            },
          }}
          columns={[
            {
              title: "ITEM NAME",
              dataIndex: "name",
              width: 280,
              render: (value, record) => {
                return (
                  <div className="flex gap-4 items-center">
                    <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                      <ZoomImage
                        src={record.ImageUpload?.url}
                        alt={record.name}
                      />
                    </div>
                    <div className="whitespace-normal break-words">
                      <div>{value}</div>
                      <div className="text-primary break-all">{record.code}</div>
                    </div>
                  </div>
                );
              },
            },
            {
              title: "DESCRIPTION",
              dataIndex: "displaySpecification",
              width: 320,
              render: (value) => <DescriptionCell value={value} />,
            },
            {
              title: "WEIGHT (KG)",
              dataIndex: "unitWeightKg",
              width: 120,
              render: (value) => (
                <span className="font-bold text-body-1">
                  {value} KG
                </span>
              ),
            },
          ]}
          scroll={{ x: 760 }}
        />
      ) : (
        <div className="pt-6 text-center text-neutral-70">
          Click the search field above to browse and add accessories
        </div>
      )}
    </Card>
  );
};

const ChosenAccessories = ({
  repeatLoadCount,
  readOnly = false,
  preserveSavedWeights = false,
  truck,
  totalPanelWeight,
  selfCollection,
  totalPanelItemCount,
}: {
  readOnly?: boolean;
  preserveSavedWeights?: boolean;
  repeatLoadCount?: number;
  truck: TruckToleranceValues;
  totalPanelWeight: number;
  selfCollection: boolean;
  totalPanelItemCount: number;
}) => {
  const form = Form.useFormInstance<AccessoriesFields>();
  const selectedAccessories = Form.useWatch("items", form) ?? [];

  const totalWeight = roundWeightKg(
    selectedAccessories.reduce(
      (sum, item) => sum + (item.totalWeight ?? 0),
      0,
    ),
  );
  const totalWeightPlusPanel = selfCollection
    ? 0
    : totalWeight + totalPanelWeight;
  const loadValidation = getTruckWeightValidation({
    ...truck,
    totalWeightKg: totalWeightPlusPanel,
  });
  const hasLoad = totalWeightPlusPanel > 0;

  useEffect(() => {
    if (!preserveSavedWeights) form.setFieldValue("totalWeight", totalWeight);
  }, [form, preserveSavedWeights, totalWeight]);

  return (
    <Card
      title="Choose Accessories"
      icon={<ShopAddOutlineIcon className="size-5" />}
    >
      {repeatLoadCount && <p className="text-body-2 text-neutral-60">Quantities are per load. The same items will be repeated across {repeatLoadCount} loads.</p>}
      <Form.List name="items" rules={[{
        validator: (_, items: AccessoriesFields["items"] = []) =>
          items.length + totalPanelItemCount <= ORDER_FORM_LIMITS.itemRows
            ? Promise.resolve()
            : Promise.reject(new Error("Maximum 50 panel and accessory rows combined")),
      }]}>
        {(_fields, { remove }, { errors }) => {
          return (
            <>
              {selectedAccessories.length > 0 ? (
                <div>
                  <Table
                    rowKey="id"
                    className="mt-6"
                    dataSource={selectedAccessories}
                    pagination={false}
                    columns={[
                      {
                        title: "#",
                        key: "rowNumber",
                        render: (_value, _record, index) => index + 1,
                      },
                      {
                        title: "ITEM NAME",
                        dataIndex: "name",
                        width: 260,
                        render: (value, record) => {
                          return (
                            <div className="flex gap-4 items-center">
                              <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                                <ZoomImage
                                  src={record.ImageUpload?.url}
                                  alt={record.name}
                                />
                              </div>
                              <div className="whitespace-normal break-words">
                                <div>{value}</div>
                                <div className="text-primary break-all">
                                  {record.code}
                                </div>
                              </div>
                            </div>
                          );
                        },
                      },
                      {
                        title: "DESCRIPTION",
                        dataIndex: "displaySpecification",
                        width: 300,
                        render: (value) => <DescriptionCell value={value} />,
                      },
                      {
                        title: "QUANTITY",
                        key: "quantity",
                        render(_value, record, index) {
                          const currentQuantity = record.quantity ?? 1;
                          return (
                            <div className="flex gap-2 items-center">
                              <Button
                                size="small"
                                variant="outlined"
                                icon={
                                  <MinusIcon className="size-4 text-neutral-60" />
                                }
                                disabled={readOnly || currentQuantity <= 1}
                                onClick={() => {
                                  form.setFieldValue(
                                    ["items", index, "quantity"],
                                    currentQuantity - 1,
                                  );
                                }}
                              />
                              <Form.Item name={[index, "quantity"]} noStyle>
                                <InputNumber
                                  size="small"
                                  controls={false}
                                  className="[&_input]:text-center! [&_input]:font-extrabold!"
                                  min={1}
                                />
                              </Form.Item>
                              <Button
                                size="small"
                                variant="outlined"
                                type="primary"
                                icon={
                                  <AddIcon className="size-4 text-neutral-60" />
                                }
                                onClick={() => {
                                  form.setFieldValue(
                                    ["items", index, "quantity"],
                                    currentQuantity + 1,
                                  );
                                }}
                              />
                            </div>
                          );
                        },
                      },
                      {
                        title: "WEIGHT (KG)",
                        dataIndex: "unitWeightKg",
                        width: 120,
                        render: (value, record, index) =>
                          preserveSavedWeights
                            ? formatNumber(record.totalWeight)
                            : <WeightField index={index} weight={value ?? 0} />,
                      },
                      {
                        title: "ACTIONS",
                        key: "actions",
                        width: 100,
                        align: "center",
                        render: (_, _record, index) => (
                          <Button
                            title="Delete"
                            size="small"
                            danger
                            variant="outlined"
                            icon={
                              <TrashIcon className="size-4 text-neutral-60" />
                            }
                            onClick={() => {
                              remove(index);
                            }}
                          />
                        ),
                      },
                    ]}
                    scroll={{ x: 930 }}
                  />
                  <div className="flex items-center justify-between gap-4 text-neutral-60 mt-6">
                    <div>
                      Total Accessory Weight:{" "}
                      <span className="text-neutral-90 font-semibold">
                        {formatNumber(totalWeight, { unit: "KG" })}
                      </span>
                    </div>
                    {!selfCollection && (
                      <div className="text-right space-y-1">
                        <div className="text-neutral-60">
                          Allowed range:{" "}
                          {formatNumber(loadValidation.lowerBoundKg, {
                            unit: "KG",
                          })}{" "}
                          -{" "}
                          {formatNumber(loadValidation.upperBoundKg, {
                            unit: "KG",
                          })}
                        </div>
                        <div
                          className={cn(
                            "flex items-center justify-end gap-1",
                            loadValidation.isOverUpperBound &&
                            "text-destructive",
                            hasLoad &&
                            !loadValidation.isOverUpperBound &&
                            loadValidation.isUnderLowerBound &&
                            "text-amber-600",
                          )}
                        >
                          {loadValidation.isOverUpperBound && <AlertIcon />}
                          Current load:{" "}
                          {formatNumber(totalWeightPlusPanel, {
                            unit: "KG",
                          })}
                          {loadValidation.isOverUpperBound
                            ? ` (over by ${formatNumber(
                              loadValidation.overUpperBoundKg,
                              {
                                unit: "KG",
                              },
                            )})`
                            : hasLoad && loadValidation.isUnderLowerBound
                              ? ` (under lower bound by ${formatNumber(
                                loadValidation.missingToLowerBoundKg,
                                { unit: "KG" },
                              )})`
                              : ` (${formatNumber(
                                loadValidation.remainingToUpperBoundKg,
                                { unit: "KG remaining" },
                              )})`}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Empty
                  image="/empty.svg"
                  description={
                    <span className="text-subtitle-2 font-bold text-neutral-60">
                      Select List of Accessories First
                    </span>
                  }
                  styles={{ image: { height: 172, marginBottom: 24 } }}
                  className="flex flex-col items-center justify-center py-4"
                />
              )}
              <Form.ErrorList errors={errors} className="text-red-500" />
            </>
          );
        }}
      </Form.List>
    </Card>
  );
};

const SelectAccessoriesStep = ({
  repeatLoadCount,
  readOnly = false,
  preserveSavedWeights = false,
  initialValues,
  onBackClick,
  truck,
  totalPanelWeight,
  selfCollection,
  projectId,
  totalPanelItemCount,
}: {
  readOnly?: boolean;
  preserveSavedWeights?: boolean;
  repeatLoadCount?: number;
  initialValues?: AccessoriesFields;
  onBackClick: (values: AccessoriesFields) => void;
  truck: TruckToleranceValues;
  totalPanelWeight: number;
  selfCollection: boolean;
  projectId?: string;
  totalPanelItemCount: number;
}) => {
  const [form] = Form.useForm<AccessoriesFields>();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    }
  }, [initialValues]);

  return (
    <Form
      name="select-accessories"
      disabled={readOnly}
      layout="vertical"
      className="space-y-8"
      form={form}
    >
      <Form.Item<AccessoriesFields> name="totalWeight" hidden noStyle>
        <Input type="hidden" />
      </Form.Item>
      {!preserveSavedWeights && (
        <ListOfAccessories
          readOnly={readOnly}
          selfCollection={selfCollection}
          projectId={projectId}
          totalPanelItemCount={totalPanelItemCount}
        />
      )}
      <ChosenAccessories
        repeatLoadCount={repeatLoadCount}
        readOnly={readOnly}
        preserveSavedWeights={preserveSavedWeights}
        truck={truck}
        totalPanelWeight={totalPanelWeight}
        totalPanelItemCount={totalPanelItemCount}
        selfCollection={selfCollection}
      />
      <div className="flex justify-end gap-6">
        <Button
          size="large"
          className="w-[180px]"
          onClick={() => {
            const values = form.getFieldsValue();
            onBackClick(values);
          }}
          disabled={false}
        >
          BACK
        </Button>
        <Button
          size="large"
          htmlType="submit"
          disabled={false}
          className="w-[180px]"
          variant="solid"
          color="default"
        >
          NEXT
        </Button>
      </div>
    </Form>
  );
};

export default SelectAccessoriesStep;

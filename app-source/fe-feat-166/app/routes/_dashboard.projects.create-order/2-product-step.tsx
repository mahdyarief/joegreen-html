import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Form, Input, InputNumber, Table } from "antd";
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
import { cn, formatNumber, generateItemCode } from "~/lib/utils";
import { queries } from "~/queries";
import { ORDER_FORM_LIMITS } from "~/lib/order-creation";
import {
  getAdjacentPanelLength,
  getPanelLengthError,
  getPanelLengthRules,
  MAX_ORDER_PANEL_LENGTH_MM,
  type SavedPanelLengths,
} from "~/lib/order-panel-length";
import type { V1OrdersAvailableProductsGet200ResponseDataRecordsInner } from "~/sdk";

export type ProductFields = {
  items: (V1OrdersAvailableProductsGet200ResponseDataRecordsInner & {
    key: string;
    id: string;
    length?: number;
    lengthInput?: string;
    quantity: number;
    totalWeight: number;
    itemCodeRef: string;
  })[];
  totalWeight: number;
};

/** Keep incomplete/invalid typing visible while preventing a stale valid submission. */
function PanelLengthInput({
  value,
  onChange,
  disabled,
  id,
  textValue,
}: {
  value?: number;
  onChange?: (value: number | null, text: string) => void;
  disabled?: boolean;
  id?: string;
  textValue?: string;
}) {
  const [text, setText] = useState(textValue ?? (value == null ? "" : String(value)));

  useEffect(() => {
    if (value != null && Number.isNaN(value)) return;
    setText((current) => {
      if (value == null) return "";
      return current.trim() !== "" && Number(current) === value ? current : String(value);
    });
  }, [value]);

  return (
    <Input
      id={id}
      size="small"
      inputMode="numeric"
      aria-label="Panel length in millimeters"
      placeholder="Enter length"
      disabled={disabled}
      value={text}
      onChange={(event) => {
        const raw = event.target.value;
        setText(raw);
        const next = raw === "" ? null :
          /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : Number.NaN;
        onChange?.(next, raw);
      }}
    />
  );
}

function WeightField({
  index,
  dryWeight,
  width,
}: {
  index: number;
  dryWeight: number;
  width: number;
}) {
  const form = Form.useFormInstance<ProductFields>();
  const quantity = Form.useWatch(["items", index, "quantity"], form) ?? 0;
  const length = Form.useWatch(["items", index, "length"], form) ?? 0;
  const unitWeight = dryWeight * (width / 1000) *
    (Number.isFinite(length) ? length / 1000 : 0);
  const itemWeight = roundWeightKg(unitWeight * quantity);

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

const ListOfPanels = ({
  readOnly = false,
  selfCollection,
  projectId,
  totalAccessoryItemCount,
}: {
  readOnly?: boolean;
  selfCollection: boolean;
  projectId?: string;
  totalAccessoryItemCount: number;
}) => {
  const form = Form.useFormInstance<ProductFields>();
  const selectedPanels = Form.useWatch("items", form) ?? [];
  const [openSelection, setOpenSelection] = useState(false);
  const [search, setSearch] = useState("");
  const availableProductsProjectId = projectId ?? "";

  const { data, isFetching } = useQuery({
    ...queries.orders.availableProducts({
      category: "PANEL",
      search,
      fulfillmentMethod: selfCollection ? "SELF_COLLECTION" : undefined,
      projectId: availableProductsProjectId,
    }),
    enabled: Boolean(availableProductsProjectId),
  });

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  return (
    <Card
      title="List of Panel"
      icon={<BoxOutlineIcon className="size-5" />}
      separator
    >
      <div className="flex gap-4 items-center">
        <Input
          size="middle"
          placeholder="Search panel by name or code..."
          prefix={<SearchIcon className="size-5" />}
          allowClear
          variant="filled"
          onChange={(e) => updateSearch(e.target.value)}
          onFocus={() => {
            if (!openSelection) {
              setOpenSelection(true);
            }
          }}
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
          columns={[
            {
              title: "ADD",
              key: "add-item",
              width: 80,
              align: "center",
              render: (_value, record) => {
                return (
                  <Button
                    type="primary"
                    size="small"
                    icon={<AddIcon />}
                    disabled={readOnly ||
                      selectedPanels.length + totalAccessoryItemCount >= ORDER_FORM_LIMITS.itemRows}
                    onClick={() => {
                      if (readOnly || (form.getFieldValue("items")?.length ?? 0) + totalAccessoryItemCount >= ORDER_FORM_LIMITS.itemRows) return;
                      form.setFieldValue("items", [
                        ...selectedPanels,
                        {
                          ...record,
                          itemCodeRef: record.code,
                          length: undefined,
                          quantity: 1,
                          key: crypto.randomUUID(),
                        },
                      ]);
                    }}
                    title={
                      selectedPanels.length + totalAccessoryItemCount >= ORDER_FORM_LIMITS.itemRows
                        ? "Maximum 50 panel and accessory rows combined"
                        : "Add Item"
                    }
                  />
                );
              },
            },
            {
              title: "ITEM NAME",
              dataIndex: "name",
              render: (value, record) => {
                return (
                  <div className="flex gap-4 items-center">
                    <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                      <ZoomImage
                        src={record.ImageUpload?.url}
                        alt={record.name}
                      />
                    </div>
                    <div>
                      <div>{value}</div>
                      <div className="text-primary">{record.code}</div>
                    </div>
                  </div>
                );
              },
            },
            {
              title: "DESCRIPTION",
              dataIndex: "displaySpecification",
            },
            {
              title: "DRY WEIGHT/M²",
              dataIndex: "dryWeightPerM2",
              width: 150,
              render: (value) => `${value} KG/M²`,
            },
          ]}
          scroll={{ y: 250, x: "max-content" }}
        />
      ) : (
        <div className="pt-6 text-center text-neutral-70">
          Click the search field above to browse and add panels
        </div>
      )}
    </Card>
  );
};

const ChosenOfPanel = ({
  repeatLoadCount,
  savedPanelLengths,
  readOnly = false,
  preserveSavedWeights = false,
  truck,
  totalAccessoryWeight,
  selfCollection,
  totalAccessoryItemCount,
}: {
  repeatLoadCount?: number;
  savedPanelLengths?: SavedPanelLengths;
  readOnly?: boolean;
  preserveSavedWeights?: boolean;
  truck: TruckToleranceValues;
  totalAccessoryWeight: number;
  selfCollection: boolean;
  totalAccessoryItemCount: number;
}) => {
  const form = Form.useFormInstance<ProductFields>();
  const selectedPanels = Form.useWatch("items", form) ?? [];

  const totalWeight = roundWeightKg(
    selectedPanels.reduce(
      (sum, item) => sum + (item.totalWeight ?? 0),
      0,
    ),
  );

  const totalWeightPlusAccessory = selfCollection
    ? 0
    : totalWeight + totalAccessoryWeight;
  const loadValidation = getTruckWeightValidation({
    ...truck,
    totalWeightKg: totalWeightPlusAccessory,
  });
  const hasLoad = totalWeightPlusAccessory > 0;

  useEffect(() => {
    if (!preserveSavedWeights) form.setFieldValue("totalWeight", totalWeight);
  }, [form, preserveSavedWeights, totalWeight]);

  return (
    <Card
      title="Chosen of Panel"
      icon={<ShopAddOutlineIcon className="size-5" />}
    >
      {repeatLoadCount && <p className="text-body-2 text-neutral-60">Quantities are per load. The same items will be repeated across {repeatLoadCount} loads.</p>}
      <Form.List name="items" rules={[{
        validator: (_, items: ProductFields["items"] = []) =>
          items.length + totalAccessoryItemCount <= ORDER_FORM_LIMITS.itemRows
            ? Promise.resolve()
            : Promise.reject(new Error("Maximum 50 panel and accessory rows combined")),
      }]}>
        {(_fields, { remove }, { errors }) => {
          return (
            <>
              {selectedPanels.length > 0 ? (
                <div>
                  <Table
                    className="mt-6"
                    dataSource={selectedPanels}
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
                        render: (value, record) => {
                          return (
                            <div className="flex gap-4 items-center">
                              <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                                <ZoomImage
                                  src={record.ImageUpload?.url}
                                  alt={record.name}
                                />
                              </div>
                              <div>
                                <div>{value}</div>
                                <div className="text-primary">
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
                      },
                      {
                        title: "LENGTH (MM)",
                        dataIndex: "length",
                        width: 260,
                        render: (_value, record, index) => {
                          const rules = getPanelLengthRules(record);
                          const previous = getAdjacentPanelLength(record.length, rules, -1);
                          const next = getAdjacentPanelLength(record.length, rules, 1);

                          /** Keep traceability code updates aligned with typed and stepped lengths. */
                          const updateItemCode = (value: number | null, text?: string) => {
                            form.setFieldValue(["items", index, "lengthInput"], text ?? String(value ?? ""));
                            form.setFieldValue(
                              ["items", index, "code"],
                              value != null && Number.isInteger(value) && value > 0 && value <= MAX_ORDER_PANEL_LENGTH_MM
                                ? generateItemCode(record.itemCodeRef, value)
                                : record.itemCodeRef,
                            );
                          };

                          /** Programmatic step changes must also revalidate the form field. */
                          const changeLength = (value: number | undefined) => {
                            if (readOnly || value == null) return;
                            form.setFieldValue(["items", index, "length"], value);
                            updateItemCode(value);
                            void form.validateFields([["items", index, "length"]]).catch(() => undefined);
                          };

                          return (
                            <div className="min-w-[220px] max-w-[280px]">
                              <div className="flex items-start gap-2">
                                <Button
                                  size="small"
                                  title="Decrease length"
                                  aria-label="Decrease panel length"
                                  icon={<MinusIcon className="size-4" />}
                                  disabled={readOnly || previous == null}
                                  onClick={() => changeLength(previous)}
                                />
                                <Form.Item
                                  name={[index, "length"]}
                                  className="min-w-0 flex-1 [&_.joe-green-form-item-control-input]:items-start! [&_.joe-green-form-item-control-input]:min-h-auto!"
                                  rules={[
                                    {
                                      validator: (_, value: number | null | undefined) => {
                                        if (preserveSavedWeights) return Promise.resolve();
                                        const error = getPanelLengthError(value, record, savedPanelLengths?.get(record.id));
                                        return error ? Promise.reject(new Error(error)) : Promise.resolve();
                                      },
                                    },
                                  ]}
                                  getValueFromEvent={(value: number | null) => value ?? undefined}
                                  style={{ marginBottom: 0 }}
                                >
                                  <PanelLengthInput
                                    disabled={readOnly}
                                    textValue={record.lengthInput}
                                    onChange={updateItemCode}
                                  />
                                </Form.Item>
                                <Button
                                  size="small"
                                  title="Increase length"
                                  aria-label="Increase panel length"
                                  icon={<AddIcon className="size-4" />}
                                  disabled={readOnly || next == null}
                                  onClick={() => changeLength(next)}
                                />
                              </div>
                              <div className="mt-1 text-xs text-neutral-60">
                                {rules
                                  ? `${formatNumber(rules.min)}-${formatNumber(rules.max)} mm; step ${formatNumber(rules.step)} mm`
                                  : "Length configuration unavailable"}
                              </div>
                            </div>
                          );
                        },
                      },
                      {
                        title: "QUANTITY",
                        key: "quantity",
                        render: (_value, record, index) => {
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
                        dataIndex: "weight",
                        width: 120,
                        render: (_value, record, index) =>
                          preserveSavedWeights ? (
                            formatNumber(record.totalWeight)
                          ) : (
                            <WeightField
                              index={index}
                              dryWeight={record.dryWeightPerM2!}
                              width={record.widthMm!}
                            />
                          ),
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
                    scroll={{ x: "max-content" }}
                  />
                  <div className="flex items-center justify-between gap-4 text-neutral-60 mt-6">
                    <div>
                      Total Panel Weight:{" "}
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
                          {formatNumber(totalWeightPlusAccessory, {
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
                      Select List of Panel First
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

const SelectProductStep = ({
  repeatLoadCount,
  savedPanelLengths,
  readOnly = false,
  preserveSavedWeights = false,
  initialValues,
  onBackClick,
  truck,
  totalAccessoryWeight,
  selfCollection,
  projectId,
  totalAccessoryItemCount,
}: {
  repeatLoadCount?: number;
  savedPanelLengths?: SavedPanelLengths;
  readOnly?: boolean;
  preserveSavedWeights?: boolean;
  initialValues?: ProductFields;
  onBackClick: (values: ProductFields) => void;
  truck: TruckToleranceValues;
  totalAccessoryWeight: number;
  selfCollection: boolean;
  projectId?: string;
  totalAccessoryItemCount: number;
}) => {
  const [form] = Form.useForm<ProductFields>();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    }
  }, [initialValues]);

  return (
    <Form
      name="select-product"
      disabled={readOnly}
      layout="vertical"
      className="space-y-8"
      form={form}
    >
      <Form.Item<ProductFields> name="totalWeight" hidden noStyle>
        <Input type="hidden" />
      </Form.Item>
      {!preserveSavedWeights && (
        <ListOfPanels
          readOnly={readOnly}
          selfCollection={selfCollection}
          projectId={projectId}
          totalAccessoryItemCount={totalAccessoryItemCount}
        />
      )}
      <ChosenOfPanel
        repeatLoadCount={repeatLoadCount}
        savedPanelLengths={savedPanelLengths}
        readOnly={readOnly}
        preserveSavedWeights={preserveSavedWeights}
        truck={truck}
        totalAccessoryWeight={totalAccessoryWeight}
        totalAccessoryItemCount={totalAccessoryItemCount}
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

export default SelectProductStep;

import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
} from "antd";
import { useEffect, useState } from "react";

import { useQuery } from "@tanstack/react-query";
import type { DefaultOptionType } from "antd/es/select";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import { useDebouncedCallback } from "use-debounce";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import CalendarIcon from "~/assets/calendar-icon";
import CopyIcon from "~/assets/copy-icon";
import DeleteIcon from "~/assets/delete-icon";
import SettingIcon from "~/assets/setting-icon";
import Card from "~/components/card";
import Loading from "~/components/loading";
import { generateItemCode } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1DropdownBcProductionOrderLinesGet200ResponseDataInner,
  V1DropdownBcResourcesGet200ResponseDataInner,
  V1DropdownProductMastersGet200ResponseDataInner,
} from "~/sdk";

// PM requested to temporarily hide only the old BC Released Production Order
// mapping section. BC Actual Resource Code remains visible because Stock In /
// Production Entry needs the QR Batch resource snapshot.
const SHOW_BUSINESS_CENTRAL_SECTION = false;
const MAX_BUNDLE_QTY = 65535;
const MIN_CAPPED_LENGTH_MM = 500;

function isValidPanelLength(
  lengthMm: number | null | undefined,
  product: V1DropdownProductMastersGet200ResponseDataInner | undefined,
) {
  if (typeof lengthMm !== "number" || !Number.isInteger(lengthMm) || !product) {
    return false;
  }

  const { minLengthMm, maxLengthMm, lengthStepMm } = product;
  return (
    typeof minLengthMm === "number" &&
    typeof maxLengthMm === "number" &&
    typeof lengthStepMm === "number" &&
    lengthStepMm > 0 &&
    lengthMm >= minLengthMm &&
    lengthMm <= maxLengthMm &&
    (lengthMm - minLengthMm) % lengthStepMm === 0
  );
}

function getBundleQtyError(
  value: number | null | undefined,
  maxPcsPerBundle: number | null,
) {
  if (value == null) return "Input pcs per Bundle";
  if (!Number.isInteger(value) || value < 1 || value > MAX_BUNDLE_QTY) {
    return `Pcs per bundle must be a whole number between 1 and ${MAX_BUNDLE_QTY}`;
  }
  if (maxPcsPerBundle != null && value > maxPcsPerBundle) {
    return `Maximum ${maxPcsPerBundle} pcs per bundle for this product`;
  }
  return null;
}

export interface QRFormFields {
  bcProductionOrderLine?: string;
  bcProductionOrderLineRecord?: V1DropdownBcProductionOrderLinesGet200ResponseDataInner;
  actualResourceCode?: string;
  actualResource?: V1DropdownBcResourcesGet200ResponseDataInner;
  product: DefaultOptionType;
  productMaster: V1DropdownProductMastersGet200ResponseDataInner;
  customer: DefaultOptionType;
  project?: DefaultOptionType;
  lengthMm: number;
  productDimension?: string;
  itemCode?: string;
  bcProdOrderDueDate?: Dayjs | string;
  totalBundle: number;
  piecesPerBundle: number;
  bundles: Array<{ qty: number }>;
}

interface AddRowModalFields {
  bundle: number;
  qty: number;
}

interface QRFormProps {
  initialValues?: QRFormFields;
  onSubmit?: (values: QRFormFields) => void;
  loading?: boolean;
}

function toNumber(value?: number | string | null) {
  if (value == null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatDecimalQty(value?: number | string | null, uom?: string | null) {
  const numericValue = toNumber(value);
  if (numericValue == null) return "-";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(numericValue);

  return `${formatted}${uom ? ` ${uom}` : ""}`;
}

function formatPieceQty(value?: number | string | null, uom?: string | null) {
  const numericValue = toNumber(value);
  if (numericValue == null) return "-";
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(numericValue));

  return `${formatted}${uom ? ` ${uom}` : ""}`;
}

function getFinishedQuantity2nd(
  line: V1DropdownBcProductionOrderLinesGet200ResponseDataInner,
) {
  const quantity = toNumber(line.quantity);
  const quantity2nd = toNumber(line.quantity2nd);
  const remainingQuantity = toNumber(line.remainingQuantity);

  if (quantity2nd == null || remainingQuantity == null) return undefined;
  if (quantity == null || quantity <= 0) return undefined;
  const finishedPrimary = Math.max(quantity - remainingQuantity, 0);
  const qty2ndRatio = quantity2nd / quantity;
  return Math.max(Math.round(finishedPrimary * qty2ndRatio), 0);
}

function getRemainingQuantity2nd(
  line: V1DropdownBcProductionOrderLinesGet200ResponseDataInner,
) {
  const quantity2nd = toNumber(line.quantity2nd);
  const finishedQuantity2nd = getFinishedQuantity2nd(line);

  if (quantity2nd == null || finishedQuantity2nd == null) return undefined;
  return Math.max(quantity2nd - finishedQuantity2nd, 0);
}

function SelectBcProductionOrderField({ disabled }: { disabled: boolean }) {
  const form = Form.useFormInstance<QRFormFields>();
  const selectedLine = Form.useWatch("bcProductionOrderLineRecord", form);
  const selectedProductionOrderLine = Form.useWatch("bcProductionOrderLine", form);
  const [productionOrderSearch, setProductionOrderSearch] = useState("");
  const productionOrderLinesQuery = useQuery(
    queries.bcIntegration.productionOrderLinesDropdown({
      search: productionOrderSearch,
      pageSize: 20,
    }),
  );
  const updateProductionOrderSearch = useDebouncedCallback((value: string) => {
    setProductionOrderSearch(value);
  }, 500);

  const selectedResource = Form.useWatch("actualResource", form);

  return (
    <Card title="Business Central" separator icon={<SettingIcon />}>
      <div className="grid grid-cols-1 gap-x-9 md:grid-cols-2">
        <Form.Item<QRFormFields>
          name="bcProductionOrderLine"
          label="Production Order"
        >
          <Select<string>
            placeholder="Search PO number, item code, or product name"
            options={(productionOrderLinesQuery.data ?? []).map((line) => ({
              label: `${line.prodOrderNo} - Line ${line.lineNo} - ${line.itemNo ?? "-"}`,
              value: line.id!,
            }))}
            optionRender={({ value }) => {
              const line = productionOrderLinesQuery.data?.find(
                (item) => item.id === value,
              );
              if (!line) return null;

              return (
                <div className="py-1">
                  <div className="font-medium">
                    {line.prodOrderNo} - Line {line.lineNo}
                  </div>
                  <div className="text-xs text-neutral-60">
                    {line.itemNo} - {line.description}
                  </div>
                  <div className="text-xs text-neutral-60">
                    {line.locationCode || "-"} - Remaining{" "}
                    {formatDecimalQty(line.remainingQuantity, line.uom)} /{" "}
                    {formatPieceQty(line.quantity2nd, line.uom2nd)}
                  </div>
                </div>
              );
            }}
            suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            filterOption={false}
            onSearch={(value) => updateProductionOrderSearch(value)}
            allowClear
            showSearch
            loading={productionOrderLinesQuery.isPending || productionOrderLinesQuery.isFetching}
            notFoundContent={productionOrderLinesQuery.isPending ? <Loading /> : <Empty />}
            disabled={disabled}
            onChange={(value) => {
              if (!value) {
                form.setFieldsValue({
                  bcProductionOrderLineRecord: undefined,
                  actualResourceCode: undefined,
                  actualResource: undefined,
                  product: undefined,
                  productMaster: undefined,
                  lengthMm: undefined,
                  itemCode: undefined,
                });
                return;
              }

              const line = productionOrderLinesQuery.data?.find(
                (item) => item.id === value,
              );
              if (!line) return;

              const lengthMm = toNumber(line.lengthMm);

              form.setFieldsValue({
                bcProductionOrderLineRecord: line,
                actualResourceCode: undefined,
                actualResource: undefined,
                product: {
                  label: `${line.productCode} - ${line.productName} - ${line.displaySpecification ?? "-"}`,
                  value: line.ProductMasterId,
                },
                productMaster: {
                  id: line.ProductMasterId,
                  code: line.productCode,
                  name: line.productName,
                  displaySpecification: line.displaySpecification,
                  maxPcsPerBundle: line.maxPcsPerBundle,
                  category: "PANEL",
                  minLengthMm: lengthMm,
                  maxLengthMm: lengthMm,
                  lengthStepMm: 50,
                } as V1DropdownProductMastersGet200ResponseDataInner,
                lengthMm,
                itemCode: line.itemCode,
              });
            }}
          />
        </Form.Item>
        <SelectActualResourceField
          disabled={disabled}
          enabled={Boolean(selectedProductionOrderLine)}
          required={Boolean(selectedProductionOrderLine)}
        />
      </div>

      {selectedLine && (
        <div className="grid gap-3 rounded-lg border bg-neutral-10 p-4 text-sm md:grid-cols-3">
          <div>
            <div className="text-neutral-60">BC Production Order</div>
            <div className="font-semibold">{selectedLine.prodOrderNo}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Prod. Line</div>
            <div className="font-semibold">{selectedLine.lineNo}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Item No.</div>
            <div className="font-semibold">{selectedLine.itemNo}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Description</div>
            <div className="font-semibold">{selectedLine.description}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Description 2</div>
            <div className="font-semibold">{selectedLine.description2 ?? "-"}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Location</div>
            <div className="font-semibold">{selectedLine.locationCode || "-"}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC Actual Resource Code</div>
            <div className="font-semibold">
              {selectedResource?.label ?? selectedResource?.no ?? "-"}
            </div>
          </div>
          <div>
            <div className="text-neutral-60">BC UOM</div>
            <div className="font-semibold">{selectedLine.uom ?? "-"}</div>
          </div>
          <div>
            <div className="text-neutral-60">BC 2nd UOM</div>
            <div className="font-semibold">{selectedLine.uom2nd ?? "-"}</div>
          </div>
          <div className="md:col-span-3">
            <div className="mb-2 text-neutral-60">BC Quantity</div>
            <div className="overflow-hidden rounded-md border bg-white">
              <div className="grid grid-cols-3 bg-neutral-20 px-3 py-2 text-xs font-semibold text-neutral-70">
                <span>Type</span>
                <span>{selectedLine.uom ?? "-"}</span>
                <span>{selectedLine.uom2nd ?? "-"}</span>
              </div>
              <div className="grid grid-cols-3 px-3 py-2">
                <span>Planned</span>
                <span className="font-semibold">
                  {formatDecimalQty(selectedLine.quantity)}
                </span>
                <span className="font-semibold">
                  {formatPieceQty(selectedLine.quantity2nd)}
                </span>
              </div>
              <div className="grid grid-cols-3 border-t px-3 py-2">
                <span>Finished</span>
                <span className="font-semibold">
                  {formatDecimalQty(selectedLine.finishedQuantity)}
                </span>
                <span className="font-semibold">
                  {formatPieceQty(getFinishedQuantity2nd(selectedLine))}
                </span>
              </div>
              <div className="grid grid-cols-3 border-t px-3 py-2">
                <span>Remaining</span>
                <span className="font-semibold">
                  {formatDecimalQty(selectedLine.remainingQuantity)}
                </span>
                <span className="font-semibold">
                  {formatPieceQty(getRemainingQuantity2nd(selectedLine))}
                </span>
              </div>
            </div>
          </div>
          <div>
            <div className="text-neutral-60">Mapped Item</div>
            <div className="font-semibold">{selectedLine.itemCode ?? "-"}</div>
          </div>
        </div>
      )}
    </Card>
  );
}

function SelectActualResourceField({
  disabled,
  enabled = true,
  required = true,
}: {
  disabled: boolean;
  enabled?: boolean;
  required?: boolean;
}) {
  const form = Form.useFormInstance<QRFormFields>();
  const [resourceSearch, setResourceSearch] = useState("");
  const resourcesQuery = useQuery({
    ...queries.bcIntegration.resourcesDropdown({
      search: resourceSearch || undefined,
      pageSize: 100,
    }),
    enabled,
  });
  const updateResourceSearch = useDebouncedCallback((value: string) => {
    setResourceSearch(value);
  }, 500);

  return (
    <Form.Item<QRFormFields>
      name="actualResourceCode"
      label="BC Actual Resource Code"
      rules={
        required
          ? [
              {
                required: true,
                message: "Select BC Actual Resource Code",
              },
            ]
          : undefined
      }
    >
      <Select<string>
        placeholder="Search resource code or name"
        options={(resourcesQuery.data ?? []).map((resource) => ({
          label: resource.label ?? resource.no,
          value: resource.value ?? resource.no!,
        }))}
        optionRender={({ value }) => {
          const resource = resourcesQuery.data?.find(
            (item) => item.value === value || item.no === value,
          );
          if (!resource) return null;

          return (
            <div className="py-1">
              <div className="font-medium">{resource.no}</div>
              <div className="text-xs text-neutral-60">
                {resource.name ?? resource.name2 ?? "-"}
              </div>
            </div>
          );
        }}
        suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
        filterOption={false}
        onSearch={(value) => updateResourceSearch(value)}
        allowClear
        showSearch
        loading={resourcesQuery.isPending || resourcesQuery.isFetching}
        notFoundContent={resourcesQuery.isPending ? <Loading /> : <Empty />}
        disabled={disabled || !enabled}
        onChange={(value) => {
          if (!value) {
            form.setFieldValue("actualResource", undefined);
            return;
          }

          const resource = resourcesQuery.data?.find(
            (item) => item.value === value || item.no === value,
          );
          form.setFieldValue("actualResource", resource);
        }}
      />
    </Form.Item>
  );
}

function SelectProductField({ disabled }: { disabled: boolean }) {
  const form = Form.useFormInstance<QRFormFields>();
  const [search, setSearch] = useState("");
  const { data, isPending, isFetching } = useQuery(
    queries.products.dropdown({ search, category: "PANEL", status: "PUBLISHED" }),
  )

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  return (
    <Form.Item<QRFormFields>
      name="product"
      label="Product"
      rules={[{ required: true }]}
    >
      <Select<DefaultOptionType>
        placeholder="Select Product"
        options={data?.map((product) => ({
          label: `${product.code} - ${product.name} - ${product.displaySpecification}`,
          value: product.id,
        }))}
        labelInValue
        suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
        filterOption={false}
        loading={isPending || isFetching}
        onSearch={(value) => updateSearch(value)}
        allowClear
        showSearch
        notFoundContent={isPending ? <Loading /> : <Empty />}
        disabled={disabled}
        onClear={() => {
          form.setFieldsValue({
            productMaster: undefined,
            itemCode: undefined,
          });
        }}
        onSelect={(option) => {
          const selectedProduct = data?.find(
            (product) => product.id === option.value,
          );
          const lengthMm = form.getFieldValue("lengthMm");
          form.setFieldsValue({
            productMaster: selectedProduct,
            itemCode: selectedProduct
              ? generateItemCode(selectedProduct.code ?? "", lengthMm)
              : undefined,
          });
        }}
      />
    </Form.Item>
  );
}

// function SelectCustomerField({ disabled }: { disabled: boolean }) {
//   const form = Form.useFormInstance<QRFormFields>();
//   const [search, setSearch] = useState("");
//   const { data, isPending, isFetching } = useQuery({
//     ...queries.customers.dropdown({ search }),
//   });

//   const updateSearch = useDebouncedCallback((value: string) => {
//     setSearch(value);
//   }, 500);

//   return (
//     <Form.Item<QRFormFields> name="customer" label="Customer (Optional)">
//       <Select<DefaultOptionType>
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
//         notFoundContent={isPending ? <Loading /> : <Empty />}
//         disabled={disabled}
//         onChange={() => {
//           form.setFieldValue("project", null);
//         }}
//       />
//     </Form.Item>
//   );
// }
// function SelectProjectField({ disabled }: { disabled: boolean }) {
//   const form = Form.useFormInstance<QRFormFields>();
//   const customerId = Form.useWatch(["customer", "value"], form) ?? "";
//   const [search, setSearch] = useState("");
//   const { data, isPending, isFetching } = useQuery({
//     ...queries.projects.dropdown({ search, customerId: `${customerId}` }),
//     enabled: !!customerId,
//   });

//   const updateSearch = useDebouncedCallback((value: string) => {
//     setSearch(value);
//   }, 500);

//   return (
//     <Form.Item<QRFormFields> name="project" label="Project (Optional)">
//       <Select<DefaultOptionType>
//         placeholder="Select Project"
//         options={data?.map((project) => ({
//           label: project.code,
//           value: project.id,
//         }))}
//         labelInValue
//         suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
//         filterOption={false}
//         loading={isPending || isFetching}
//         onSearch={(value) => updateSearch(value)}
//         allowClear
//         showSearch
//         notFoundContent={isPending ? <Loading /> : <Empty />}
//         disabled={disabled || !customerId}
//       />
//     </Form.Item>
//   );
// }
function InputLengthField({ disabled }: { disabled: boolean }) {
  const form = Form.useFormInstance<QRFormFields>();
  const product = Form.useWatch("productMaster", form);
  const itemCodeRef = product?.code ?? "";
  const max = product?.maxLengthMm ?? 0;
  const min = product?.minLengthMm ?? 0;
  const step = product?.lengthStepMm ?? 50;
  return (
    <>
      <Form.Item<QRFormFields>
        name="lengthMm"
        label="Length (mm)"
        extra={
          itemCodeRef ? (
            <div className="text-sm font-normal">
              ({min} - {max}, +{step})
            </div>
          ) : undefined
        }
        rules={[
          {
            required: true,
            message: "Input Length",
          },
          {
            validator: async (_, value) => {
              if (value == null) return Promise.resolve();
              if (!Number.isInteger(value)) {
                return Promise.reject(new Error("Length must be a whole number"));
              }
              if (value < min) {
                return Promise.reject(
                  new Error(`Length must be at least ${min}`),
                );
              }
              if (value > max) {
                return Promise.reject(
                  new Error(`Length must be at most ${max}`),
                );
              }
              if ((value - min) % step !== 0) {
                return Promise.reject(
                  new Error(`Length must increase by ${step} from ${min}`),
                );
              }
            },
          },
        ]}
      >
        <InputNumber
          placeholder="Enter panel length"
          onChange={(value) => {
            form.setFieldValue(
              "itemCode",
              value == null
                ? undefined
                : generateItemCode(itemCodeRef, Number(value)),
            );
          }}
          step={step}
          min={min}
          max={max}
          style={{ width: "100%" }}
          disabled={disabled || !itemCodeRef}
        />
      </Form.Item>
    </>
  );
}

function AddRowModal({
  open,
  maxPcsPerBundle,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  maxPcsPerBundle: number | null;
  onConfirm: (values: AddRowModalFields) => void;
  onCancel: () => void;
}) {
  const [modalForm] = Form.useForm<AddRowModalFields>();

  const handleOk = () => {
    void modalForm
      .validateFields()
      .then((values) => {
        onConfirm(values);
        modalForm.resetFields();
      })
      .catch(() => {});
  };

  const handleCancel = () => {
    modalForm.resetFields();
    onCancel();
  };

  return (
    <Modal
      title="Add Bundle Row"
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      okText="Add"
      cancelText="Cancel"
      destroyOnClose
    >
      <Form
        form={modalForm}
        layout="vertical"
        requiredMark={false}
        initialValues={{ bundle: 1, qty: 1 }}
        size="large"
        className="pt-2"
      >
        <Form.Item<AddRowModalFields>
          name="bundle"
          label="Bundle Quantity"
          rules={[
            { required: true, message: "Input Bundle Quantity" },
            {
              type: "integer",
              min: 1,
              message: "Bundle quantity must be a positive whole number",
            },
          ]}
        >
          <InputNumber
            style={{ width: "100%" }}
            placeholder="How many bundles?"
            addonAfter="bundle"
          />
        </Form.Item>
        <Form.Item<AddRowModalFields>
          name="qty"
          label="Pcs per Bundle"
          rules={[
            {
              validator: async (_, value) => {
                const error = getBundleQtyError(value, maxPcsPerBundle);
                if (error) throw new Error(error);
              },
            },
          ]}
        >
          <InputNumber
            style={{ width: "100%" }}
            placeholder="How many pcs per bundle?"
            addonAfter="pcs"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

const QRForm = ({ initialValues, onSubmit, loading = false }: QRFormProps) => {
  const disabledForm = !onSubmit;
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<QRFormFields>();
  const watchedBcProductionLine = Form.useWatch(
    "bcProductionOrderLineRecord",
    form,
  );
  const selectedBcProductionLine = SHOW_BUSINESS_CENTRAL_SECTION
    ? watchedBcProductionLine
    : undefined;
  const selectedProduct = Form.useWatch("productMaster", form);
  const selectedLengthMm = Form.useWatch("lengthMm", form);
  const thicknessCap = selectedProduct?.maxPcsPerBundle ?? null;
  const maxPcsPerBundle =
    isValidPanelLength(selectedLengthMm, selectedProduct) &&
    selectedLengthMm < MIN_CAPPED_LENGTH_MM
      ? null
      : thicknessCap;

  useEffect(() => {
    void form.validateFields([["bundles"]], { recursive: true }).catch(() => {});
  }, [form, selectedProduct?.id, selectedLengthMm, maxPcsPerBundle]);

  const handleFinish = async (values: QRFormFields) => {
    const lengthMm = toNumber(values.lengthMm);
    const bcFields = SHOW_BUSINESS_CENTRAL_SECTION
      ? {
          bcProductionOrderLineRecord: form.getFieldValue(
            "bcProductionOrderLineRecord",
          ),
          actualResource: form.getFieldValue("actualResource"),
        }
      : {
          bcProductionOrderLine: undefined,
          bcProductionOrderLineRecord: undefined,
          actualResource: undefined,
        };

    onSubmit?.({
      ...values,
      ...bcFields,
      lengthMm: lengthMm ?? values.lengthMm,
    });
  };

  return (
    <div className="section py-12">
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{ bcProdOrderDueDate: dayjs().subtract(1, "day"), ...initialValues }}
        requiredMark={false}
        size="large"
        className="grid gap-6"
      >
        <Form.Item<QRFormFields> name="productMaster" noStyle hidden>
          <Input type="hidden" />
        </Form.Item>
        <Form.Item<QRFormFields>
          name="bcProductionOrderLineRecord"
          noStyle
          hidden
        />
        <Form.Item<QRFormFields> name="actualResource" noStyle hidden />
        {SHOW_BUSINESS_CENTRAL_SECTION && (
          <SelectBcProductionOrderField disabled={disabledForm} />
        )}
        <Card title="Bundle Details" separator icon={<BoxOutlineIcon />}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
            <SelectProductField disabled={disabledForm || Boolean(selectedBcProductionLine)} />
            <InputLengthField disabled={Boolean(selectedBcProductionLine)} />
            <Form.Item<QRFormFields>
              name="itemCode"
              label="Item Code"
              extra={
                selectedBcProductionLine
                  ? "Filled from the selected BC Production Order line"
                  : "Enter valid length to generate item code"
              }
            >
              <Input disabled />
            </Form.Item>
            <Form.Item<QRFormFields>
              name={["productMaster", "displaySpecification"]}
              label="Product Dimension"
            >
              <Input disabled placeholder="N/A" />
            </Form.Item>
            <Form.Item<QRFormFields>
              name="bcProdOrderDueDate"
              label="BC Production Due Date"
              rules={[
                {
                  required: true,
                  message: "Select BC Production Due Date",
                },
              ]}
            >
              <DatePicker
                size="large"
                style={{ width: "100%", height: 79 }}
                format="YYYY-MM-DD"
                placeholder="Select Due Date"
                disabled={disabledForm}
                suffixIcon={<CalendarIcon className="size-5 text-neutral-90" />}
              />
            </Form.Item>
            {!SHOW_BUSINESS_CENTRAL_SECTION && (
              <SelectActualResourceField disabled={disabledForm} />
            )}
            {/* <SelectCustomerField disabled={disabledForm} />
            <SelectProjectField disabled={disabledForm} /> */}
          </div>
        </Card>

        <Form.List
          name="bundles"
          initialValue={[{ qty: 1 }]}
        >
          {(fields, { add, remove }) => {
            const handleAddConfirm = (values: AddRowModalFields) => {
              for (let i = 0; i < values.bundle; i++) {
                add({ qty: values.qty });
              }
              setModalOpen(false);
            };

            return (
              <>
                <AddRowModal
                  open={modalOpen}
                  maxPcsPerBundle={maxPcsPerBundle}
                  onConfirm={handleAddConfirm}
                  onCancel={() => setModalOpen(false)}
                />
                <Card
                  title={
                    <div className="flex items-center justify-between">
                      <h3 className="text-heading-5 font-black text-neutral-90 tracking-tighter flex-1">
                        Bundle Configuration
                      </h3>
                      <Button
                        size="middle"
                        icon={<AddIcon />}
                        onClick={() => setModalOpen(true)}
                        type="primary"
                      >
                        Add Row
                      </Button>
                    </div>
                  }
                  separator
                  icon={<SettingIcon />}
                >
                  {fields.length === 0 ? (
                    <Empty description="No bundles yet. Click Add Row to add one." />
                  ) : (
                    <div className="space-y-3 max-h-[600px] overflow-y-auto">
                      {fields.map((field) => (
                        <div
                          key={field.key}
                          className="flex items-center p-3 border rounded-lg gap-4 bg-neutral-10"
                        >
                          {/* Row label */}
                          <span className="text-subtitle-2 font-semibold text-neutral-60 w-20 shrink-0">
                            Bundle #{field.name + 1}
                          </span>

                          {/* Pcs input */}
                          <div className="flex-1">
                            <Form.Item
                              name={[field.name, "qty"]}
                              rules={[
                                {
                                  validator: async (_, value) => {
                                    const error = getBundleQtyError(
                                      value,
                                      maxPcsPerBundle,
                                    );
                                    if (error) throw new Error(error);
                                  },
                                },
                              ]}
                              style={{ marginBottom: 0 }}
                            >
                              <InputNumber
                                style={{ width: "100%" }}
                                size="middle"
                                placeholder="Pcs per bundle"
                                addonAfter="pcs"
                              />
                            </Form.Item>
                          </div>

                          {/* Actions */}
                          <Space.Compact>
                            <Form.Item<QRFormFields>
                              dependencies={["bundles", field.name, "qty"]}
                              noStyle
                            >
                              {({ getFieldValue }) => (
                                <Button
                                  size="middle"
                                  icon={<CopyIcon className="size-5" />}
                                  title="Duplicate Row"
                                  onClick={() => {
                                    void form
                                      .validateFields([["bundles", field.name, "qty"]])
                                      .then(() => {
                                        const qty = getFieldValue([
                                          "bundles",
                                          field.name,
                                          "qty",
                                        ]);
                                        add({ qty });
                                      })
                                      .catch(() => {});
                                  }}
                                />
                              )}
                            </Form.Item>
                            <Button
                              size="middle"
                              danger
                              title="Delete Row"
                              icon={<DeleteIcon className="size-5" />}
                              onClick={() => remove(field.name)}
                            />
                          </Space.Compact>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </>
            );
          }}
        </Form.List>
        {/* {isEdit && bundles.length > 0 && (
          <div className="my-16 flex flex-wrap gap-4">
            {bundles.map((bundle, i) => (
              <div
                key={bundle.id}
                className="flex flex-col items-center gap-2 border rounded-lg p-4 shadow-sm"
              >
                <DisplayQrStatus status={bundle.status} />
                <img
                  src={bundle.imageUrl}
                  alt={`Bundle ${i + 1}`}
                  className="w-[200px] h-[200px] border rounded-lg"
                />
                <span className="text-sm font-medium">
                  {bundle.pcsCode ?? `${initialValues?.batchId}-B000${i + 1}`}
                </span>
                <span className="text-sm font-medium">{bundle.pieces} pcs</span>
              </div>
            ))}
          </div>
        )} */}

        <div className="flex justify-end">
          <Button
            htmlType="submit"
            loading={loading}
            size="large"
            className="w-[262px]"
            variant="solid"
            color="default"
          >
            Create Production Plan
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default QRForm;

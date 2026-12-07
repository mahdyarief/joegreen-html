import { Alert, App, Button, Checkbox, Form, Input, Modal, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import AlertIcon from "~/assets/alert-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import TruckOutlineIcon from "~/assets/truck-outline-icon";
import WeightIcon from "~/assets/weight-icon";
import Card from "~/components/card";
import DisplayItemValue from "~/components/display-item-value";
import {
  getTruckWeightValidation,
  roundWeightKg,
} from "~/lib/truck-tolerance";
import ZoomImage from "~/components/zoom-image";
import { capitalize, cn, formatNumber } from "~/lib/utils";
import { getEffectiveTruckCount, getOrderPoPreview, ORDER_FORM_LIMITS } from "~/lib/order-creation";
import { getOrderReviewProjection } from "~/lib/order-review";
import type { InformationFields } from "~/routes/_dashboard.projects.create-order/1-information-step";
import type { ProductFields } from "~/routes/_dashboard.projects.create-order/2-product-step";
import type { AccessoriesFields } from "~/routes/_dashboard.projects.create-order/3-accessories-step";
import PopupUnderloadConfirmation from "~/routes/_dashboard.projects.create-order/popup-underload-confirmation";

export type ShippingAddressFields = {
  shippingName: string;
  shippingCompany: string;
  shippingProjectName?: string;
  shippingPhone: string | null;
  shippingAddress: string;
  postalCode: string;
  shippingOtherDetails: string;
};

export const normalizeOptionalShippingPhone = (phone?: string | null) =>
  phone || null;

const ModalShippingAddress = ({
  open,
  onCancel,
  onSuccess,
  initialValues,
}: {
  open: boolean;
  onCancel: () => void;
  onSuccess: (editValues: ShippingAddressFields) => void;
  initialValues: ShippingAddressFields;
}) => {
  const [form] = Form.useForm<ShippingAddressFields>();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    }
  }, [initialValues]);

  return (
    <Modal
      title="Edit Shipping Address"
      open={open}
      onCancel={() => onCancel()}
      onOk={() => {
        form.submit();
      }}
      okText="Save"
      cancelButtonProps={{ style: { minWidth: 150 } }}
      okButtonProps={{ style: { minWidth: 150 } }}
      width={900}
    >
      <Form
        name="edit-shipping-address"
        layout="vertical"
        form={form}
        size="middle"
        className="space-y-6!"
        onFinish={(values) => {
          onSuccess({
            ...values,
            shippingPhone: normalizeOptionalShippingPhone(values.shippingPhone),
          });
        }}
      >
        <Form.Item<ShippingAddressFields> name="shippingPhone" hidden noStyle />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Form.Item<ShippingAddressFields>
            label="Company"
            name="shippingCompany"
            style={{ marginBottom: 0 }}
            rules={[{ required: true }]}
          >
            <Input disabled placeholder="-" />
          </Form.Item>
          <Form.Item<ShippingAddressFields>
            label="Full Address"
            name="shippingAddress"
            style={{ marginBottom: 0 }}
            rules={[{ required: true }]}
          >
            <Input.TextArea placeholder="Enter shipping address" />
          </Form.Item>
          <Form.Item<ShippingAddressFields>
            label="Project"
            name="shippingProjectName"
            style={{ marginBottom: 0 }}
            rules={[
              {
                required: true,
                message: "Project is required from selected order/project.",
              },
            ]}
          >
            <Input disabled placeholder="-" />
          </Form.Item>
          <Form.Item<ShippingAddressFields>
            label="Other Details"
            name="shippingOtherDetails"
            style={{ marginBottom: 0 }}
          >
            <Input.TextArea placeholder="Enter shipping other details" />
          </Form.Item>
          <Form.Item<ShippingAddressFields>
            label="Contact"
            name="shippingName"
            style={{ marginBottom: 0 }}
            rules={[{ required: true }]}
          >
            <Input placeholder="Enter shipping contact" />
          </Form.Item>
          <Form.Item<ShippingAddressFields>
            label="Postal Code"
            name="postalCode"
            style={{ marginBottom: 0 }}
            rules={[{ required: true }]}
          >
            <Input placeholder="Enter postal code" />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
};

const ShippingAddress = () => {
  const form = Form.useFormInstance<ShippingAddressFields>();
  const [modalChangeAddress, setModalChangeAddress] = useState<{
    open: boolean;
    initialValues: ShippingAddressFields | null;
  }>({
    open: false,
    initialValues: null,
  });

  const shippingName = Form.useWatch("shippingName", form);
  const shippingCompany = Form.useWatch("shippingCompany", form);
  const shippingProjectName = Form.useWatch("shippingProjectName", form);
  const shippingAddress = Form.useWatch("shippingAddress", form);
  const postalCode = Form.useWatch("postalCode", form) || "-";
  const shippingOtherDetails =
    Form.useWatch("shippingOtherDetails", form) || "-";

  return (
    <>
      <Form.Item<ShippingAddressFields> name="shippingName" hidden noStyle />
      <Form.Item<ShippingAddressFields> name="shippingCompany" hidden noStyle />
      <Form.Item<ShippingAddressFields>
        name="shippingProjectName"
        hidden
        noStyle
      />
      <Form.Item<ShippingAddressFields> name="shippingPhone" hidden noStyle />
      <Form.Item<ShippingAddressFields> name="shippingAddress" hidden noStyle />
      <Form.Item<ShippingAddressFields> name="postalCode" hidden noStyle />
      <Form.Item<ShippingAddressFields>
        name="shippingOtherDetails"
        hidden
        noStyle
      />
      <Card
        title={
          <div className="flex justify-between items-center">
            Shipping Address
            <Button
              icon={<Edit2Icon className="size-5" />}
              variant="outlined"
              color="primary"
              size="small"
              onClick={() => {
                setModalChangeAddress({
                  open: true,
                  initialValues: form.getFieldsValue(),
                });
              }}
            >
              Edit Address
            </Button>
          </div>
        }
        icon={<BoxOutlineIcon className="size-5" />}
        separator
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-9">
          <div className="space-y-5 divide-y">
            <DisplayItemValue label="COMPANY" value={shippingCompany} />
            <DisplayItemValue label="PROJECT" value={shippingProjectName} />
            <DisplayItemValue label="CONTACT" value={shippingName} />
          </div>
          <div className="space-y-5 divide-y">
            <DisplayItemValue label="FULL ADDRESS" value={shippingAddress} />
            <DisplayItemValue
              label="OTHER DETAILS"
              value={shippingOtherDetails}
            />
            <DisplayItemValue label="POSTAL CODE" value={postalCode} />
          </div>
        </div>
      </Card>
      <ModalShippingAddress
        open={modalChangeAddress.open}
        initialValues={modalChangeAddress.initialValues!}
        onSuccess={(edit) => {
          form.setFieldsValue(edit);
          setModalChangeAddress({ open: false, initialValues: null });
        }}
        onCancel={() =>
          setModalChangeAddress({ open: false, initialValues: null })
        }
      />
    </>
  );
};

const ReviewNumber = ({ value, perLoad, loads, unit }: {
  value: number;
  perLoad?: number;
  loads?: number;
  unit: string;
}) => (
  <div className="break-words">
    <div>{formatNumber(value)}</div>
    {loads && perLoad !== undefined && (
      <div className="text-sm leading-5 font-normal text-neutral-60 mt-1">{loads} loads x <span className="whitespace-nowrap">{formatNumber(perLoad)} {unit}</span></div>
    )}
  </div>
);

const ReviewWeightTotal = ({ label, totalWeight, perLoadItems, loads }: {
  label: string;
  totalWeight: number;
  perLoadItems?: { totalWeight: number }[];
  loads?: number;
}) => (
  <div className="mt-3 text-right text-neutral-60 text-sm leading-5">
    <div>{label}: <span className="whitespace-nowrap text-neutral-90 font-semibold">{formatNumber(totalWeight, { unit: "KG" })}</span></div>
    {loads && (
      <div className="mt-1">{loads} loads x <span className="whitespace-nowrap">{formatNumber(roundWeightKg((perLoadItems ?? []).reduce((sum, item) => sum + item.totalWeight, 0)))} KG</span> per load</div>
    )}
  </div>
);

const PanelList = ({
  items = [],
  totalWeight,
  perLoadItems,
  repeatLoadCount,
}: {
  items?: ProductFields["items"];
  totalWeight: number;
  perLoadItems?: ProductFields["items"];
  repeatLoadCount?: number;
}) => {
  return (
    <div className="space-y-3">
      <h3 className="text-heading-5 text-neutral-90 font-bold">Panel List</h3>
      <div>
        <Table
          dataSource={items}
          pagination={false}
          columns={[
            {
              title: "#",
              key: "rowNumber",
              width: 50,
              render: (_value, _record, index) => index + 1,
            },
            {
              title: "ITEM NAME",
              dataIndex: "name",
              render(value, record) {
                return (
                  <div className="flex items-center gap-4">
                    <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                      <ZoomImage
                        src={record.ImageUpload?.url}
                        alt={record.code}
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
              title: "QUANTITY",
              dataIndex: "quantity",
              width: repeatLoadCount ? 180 : undefined,
              render: (value, record, index) => <ReviewNumber value={value} perLoad={perLoadItems?.[index]?.quantity} loads={repeatLoadCount} unit={record.unitOfMeasure ?? "pcs"} />,
            },
            {
              title: "DRY WEIGHT (KG/M²)",
              dataIndex: "dryWeightPerM2",
              width: 170,
              className: "font-bold text-body-1",
              render: (value: number | null | undefined) =>
                value == null ? "Unavailable" : formatNumber(value),
            },
            {
              title: "WEIGHT (KG)",
              dataIndex: "totalWeight",
              width: repeatLoadCount ? 230 : 150,
              className: "font-bold text-body-1",
              render: (value, _record, index) => <ReviewNumber value={value} perLoad={perLoadItems?.[index]?.totalWeight} loads={repeatLoadCount} unit="KG" />,
            },
          ]}
          scroll={{ x: repeatLoadCount ? 1200 : 1000 }}
        />
        <ReviewWeightTotal label="Total Panels Weight" totalWeight={totalWeight} perLoadItems={perLoadItems} loads={repeatLoadCount} />
      </div>
    </div>
  );
};

const AccessoryList = ({
  items = [],
  totalWeight,
  perLoadItems,
  repeatLoadCount,
}: {
  items?: AccessoriesFields["items"];
  totalWeight: number;
  perLoadItems?: AccessoriesFields["items"];
  repeatLoadCount?: number;
}) => {
  return (
    <div className="space-y-3">
      <h3 className="text-heading-5 text-neutral-90 font-bold">
        Accessories List
      </h3>
      <Table
        rowKey="id"
        dataSource={items}
        pagination={false}
        columns={[
          {
            title: "#",
            key: "rowNumber",
            width: 50,
            render: (_value, _record, index) => index + 1,
          },
          {
            title: "ITEM NAME",
            dataIndex: "name",
            render(value, record) {
              return (
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                    <ZoomImage
                      src={record.ImageUpload?.url}
                      alt={record.code}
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
            title: "QUANTITY",
            dataIndex: "quantity",
            width: repeatLoadCount ? 180 : undefined,
            render: (value, record, index) => <ReviewNumber value={value} perLoad={perLoadItems?.[index]?.quantity} loads={repeatLoadCount} unit={record.unitOfMeasure ?? "pcs"} />,
          },
          {
            title: "WEIGHT (KG)",
            dataIndex: "totalWeight",
            width: repeatLoadCount ? 230 : 120,
            className: "font-bold text-body-1",
            render: (value, _record, index) => <ReviewNumber value={value} perLoad={perLoadItems?.[index]?.totalWeight} loads={repeatLoadCount} unit="KG" />,
          },
        ]}
        scroll={{ x: repeatLoadCount ? 1000 : 800 }}
      />
      <ReviewWeightTotal label="Total Accessories Weight" totalWeight={totalWeight} perLoadItems={perLoadItems} loads={repeatLoadCount} />
    </div>
  );
};

const ReviewOrderStep = ({
  information,
  product,
  accessories,
  onBackClick,
  isSubmitting,
  initialValues,
  isEdit = false,
  truckFieldsReadOnly = false,
  savedTotalWeightKg,
  customerPoSuffix,
  customerPoNumber,
}: {
  information: InformationFields;
  product: ProductFields;
  accessories: AccessoriesFields;
  onBackClick: (values: ShippingAddressFields) => void;
  isSubmitting: boolean;
  initialValues?: ShippingAddressFields;
  isEdit?: boolean;
  truckFieldsReadOnly?: boolean;
  savedTotalWeightKg?: number;
  customerPoSuffix?: string | null;
  customerPoNumber?: string | null;
}) => {
  const { notification } = App.useApp();
  const [form] = Form.useForm<ShippingAddressFields>();
  const [isUnderloadConfirmationOpen, setIsUnderloadConfirmationOpen] =
    useState(false);
  const [underloadAcknowledged, setUnderloadAcknowledged] = useState(false);
  const selfCollection = information.selfCollection;
  const isSplit =
    !isEdit && !selfCollection && information.orderCreationMode === "SPLIT";
  const isRepeat = !isEdit && !selfCollection && information.orderCreationMode === "REPEAT";
  const repeatLoadCount = isRepeat ? information.numberOfTrucks : undefined;
  const projection = getOrderReviewProjection(information, product, accessories, isEdit);
  const itemCount = (product.items?.length ?? 0) + (accessories.items?.length ?? 0);
  const invalidItemCount = itemCount < 1 || itemCount > ORDER_FORM_LIMITS.itemRows;

  const totalPanelsWeight = projection.product.totalWeight;
  const totalAccessoriesWeight = projection.accessories.totalWeight;
  const totalWeight = savedTotalWeightKg ?? roundWeightKg(
    totalPanelsWeight + totalAccessoriesWeight,
  );
  const truck = {
    maxLoadTon: information.truckMaxLoadTon,
    belowToleranceTon: information.truckBelowToleranceTon,
    aboveToleranceTon: information.truckAboveToleranceTon,
  };
  const perLoadValidation = getTruckWeightValidation({
    ...truck,
    truckCount: getEffectiveTruckCount(
      information.numberOfTrucks,
      information.orderCreationMode,
      isEdit,
    ),
    totalWeightKg: selfCollection ? 0 : roundWeightKg(product.totalWeight + accessories.totalWeight),
  });
  const loadValidation = isRepeat ? getTruckWeightValidation({
    ...truck,
    truckCount: information.numberOfTrucks,
    totalWeightKg: totalWeight,
  }) : perLoadValidation;
  const isOverloaded =
    !truckFieldsReadOnly &&
    (loadValidation.isOverUpperBound || (isRepeat && perLoadValidation.isOverUpperBound));

  const usedCapacityPercentage =
    loadValidation.upperBoundKg > 0
      ? formatNumber((totalWeight / loadValidation.upperBoundKg) * 100)
      : "0";
  const hasLoad = totalWeight > 0;
  const shouldConfirmUnderload =
    !truckFieldsReadOnly && !selfCollection && hasLoad &&
    (loadValidation.isUnderLowerBound || (isRepeat && perLoadValidation.isUnderLowerBound));
  const isSubmitDisabled =
    invalidItemCount ||
    isOverloaded ||
    (shouldConfirmUnderload && !underloadAcknowledged);
  const submitDisabledTooltip =
    shouldConfirmUnderload && !underloadAcknowledged
      ? "Tick the acknowledgement checkbox before placing the order"
      : undefined;

  const validateReviewForm = () => {
    if (isSubmitDisabled || isSubmitting) return false;
    if (!selfCollection && !form.getFieldValue("postalCode")) {
      notification.error({
        message: "Postal Code is required",
        description: "Please enter postal code",
      });
      return false;
    }

    return true;
  };

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    }
  }, [initialValues]);

  useEffect(() => {
    setUnderloadAcknowledged(false);
    setIsUnderloadConfirmationOpen(false);
  }, [
    information.truckAboveToleranceTon,
    information.truckBelowToleranceTon,
    information.truckMaxLoadTon,
    information.numberOfTrucks,
    information.orderCreationMode,
    information.TruckId,
    selfCollection,
    shouldConfirmUnderload,
    totalWeight,
  ]);

  return (
    <Form form={form} name="review" layout="vertical" className="space-y-4">
      {!selfCollection && <ShippingAddress />}
      <Card
        title="Delivery Detail"
        icon={<BoxOutlineIcon className="size-5" />}
        className="space-y-4"
        separator
      >
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 [&>div]:min-w-0 [&>div]:break-words">
          {!selfCollection && (
            <DisplayItemValue
              label="SELECTED TRUCK"
              value={`${capitalize(information.truckSize)} (${information.truckMaxLoadTon} tons)`}
            />
          )}
          {!selfCollection && (
            <DisplayItemValue
              label={isSplit ? "ALLOWED WEIGHT RANGE PER ORDER" : "ALLOWED WEIGHT RANGE"}
              value={<div>{`${formatNumber(loadValidation.lowerBoundTon)} - ${formatNumber(loadValidation.upperBoundTon)} tons`}{isRepeat && <div className="text-sm font-normal text-neutral-60 mt-1">{information.numberOfTrucks} loads x {formatNumber(perLoadValidation.lowerBoundTon)} - {formatNumber(perLoadValidation.upperBoundTon)} tons per load</div>}</div>}
            />
          )}

          <DisplayItemValue
            label={
              selfCollection ? "COLLECTION DATE PERIOD" : "DELIVERY DATE PERIOD"
            }
            value={!isEdit && !selfCollection && information.deliveryPeriod === "DAY"
              ? dayjs(information.deliveryStartDate).format("DD MMM YYYY")
              : `${dayjs(information.deliveryStartDate).format("DD MMM YYYY")} - ${dayjs(information.deliveryEndDate).format("DD MMM YYYY")}`}
          />
          {!selfCollection && (
            <DisplayItemValue
              label={isEdit ? "Number of Trucks" : "NUMBER OF LOADS"}
              value={`${information.numberOfTrucks}`}
            />
          )}
          {!selfCollection && !isEdit && (
            <DisplayItemValue label="PERIOD" value={capitalize(information.deliveryPeriod ?? "DAY")} />
          )}
          {!selfCollection && !isEdit && information.numberOfTrucks >= 2 && (
            <DisplayItemValue label="ORDER TYPE" value={isRepeat ? "Duplicate loads" : isSplit ? "Bulk Order" : "Individual loads"} />
          )}
          {!selfCollection && !isEdit && (
            <DisplayItemValue
              label="ORDERS TO CREATE"
              value={isSplit ? `${information.numberOfTrucks} separate orders, 1 load each` : isRepeat ? `1 order, ${information.numberOfTrucks} loads with identical items` : `1 order, ${information.numberOfTrucks} ${information.numberOfTrucks === 1 ? "load" : "loads"}`}
            />
          )}
          <DisplayItemValue
            label={isEdit ? "Customer PO Number" : "CUSTOMER PO BASE"}
            className="min-w-0 break-all"
            value={isEdit
              ? (getOrderPoPreview(information.customerPO, customerPoSuffix, customerPoNumber) ?? "-")
              : (information.customerPO?.trim() || "-")}
          />
        </div>
        {!selfCollection && information.isLorryCrane && (
          <div>
            <Alert
              type="warning"
              message="Lorry Crane"
              description="Transfer via lorry/lorry crane may be required for restricted access sites."
            />
          </div>
        )}
        {Array.isArray(product.items) && product.items.length > 0 && (
          <PanelList items={projection.product.items} totalWeight={projection.product.totalWeight} perLoadItems={product.items} repeatLoadCount={repeatLoadCount} />
        )}
        {Array.isArray(accessories.items) && accessories.items.length > 0 && (
          <AccessoryList
            items={projection.accessories.items}
            totalWeight={projection.accessories.totalWeight}
            perLoadItems={accessories.items}
            repeatLoadCount={repeatLoadCount}
          />
        )}
      </Card>
      {invalidItemCount && (
        <Alert type="error" message="An order must contain between 1 and 50 panel and accessory rows combined." />
      )}
      <div className="space-y-4">
        <div className="bg-white px-6 py-5 rounded-2xl border space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="shrink-0 size-9 rounded-full flex items-center justify-center bg-green-50 text-primary">
                <WeightIcon className="size-4" />
              </div>
              <h3 className="text-subtitle-2 font-semibold text-neutral-90 tracking-tighter uppercase">
                {isSplit ? "Weight Per Order" : "Total Weight"}
              </h3>
            </div>
            <h3
              className={cn(
                "ml-auto min-w-0 text-right text-2xl font-bold text-neutral-90",
                loadValidation.isOverUpperBound && "text-destructive",
              )}
            >
              <span className="whitespace-nowrap">{formatNumber(totalWeight, { unit: "KG" })}</span>
              {isRepeat && <span className="block text-base leading-6 font-normal text-neutral-60 mt-2">{information.numberOfTrucks} loads x <span className="whitespace-nowrap">{formatNumber(roundWeightKg(product.totalWeight + accessories.totalWeight))} KG</span> per load</span>}
            </h3>
          </div>
          {!selfCollection && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 text-neutral-60">
                <div className="flex min-w-0 items-center gap-4">
                  <TruckOutlineIcon className="size-4 mx-2 " />
                  <span>{isSplit ? "Nominal capacity per order: " : "Total nominal truck capacity: "}
                    <span className="whitespace-nowrap">{formatNumber(loadValidation.maxLoadKg, { unit: "KG" })}</span>
                  </span>
                </div>
                <div
                  className={cn(
                    "flex items-center gap-1",
                    loadValidation.isOverUpperBound && "text-destructive",
                    hasLoad &&
                    !loadValidation.isOverUpperBound &&
                    loadValidation.isUnderLowerBound &&
                    "text-amber-600",
                  )}
                >
                  {loadValidation.isOverUpperBound ? (
                    <>
                      <AlertIcon />
                      <span className="font-medium text-base">
                        Over by{" "}
                        {formatNumber(loadValidation.overUpperBoundKg, {
                          unit: "KG",
                        })}
                      </span>
                    </>
                  ) : hasLoad && loadValidation.isUnderLowerBound ? (
                    <span className="font-medium text-base">
                      Under lower bound by{" "}
                      {formatNumber(loadValidation.missingToLowerBoundKg, {
                        unit: "KG",
                      })}
                    </span>
                  ) : (
                    <>
                      {formatNumber(loadValidation.remainingToUpperBoundKg)} KG
                      remaining to upper bound ({usedCapacityPercentage}%
                      used){" "}
                    </>
                  )}
                </div>
              </div>
              <div className="text-sm text-neutral-60">
                Allowed {isSplit ? "weight per order" : "total weight"} (including tolerance): {formatNumber(loadValidation.lowerBoundKg)} - {formatNumber(loadValidation.upperBoundKg)} KG
              </div>
              <div className="text-sm text-neutral-60">
                Tolerance per truck: -
                {formatNumber(loadValidation.belowToleranceTon)} ton / +
                {formatNumber(loadValidation.aboveToleranceTon)} ton
              </div>
              {shouldConfirmUnderload && (
                <Alert
                  type="warning"
                  message={
                    <span className="text-subtitle-2 font-semibold text-destructive">
                      Additional charges may apply.
                    </span>
                  }
                  description={
                    <div className="space-y-3">
                      <p>
                        Total weight is below the lower bound of{" "}
                        <strong>
                          {formatNumber(loadValidation.lowerBoundKg, {
                            unit: "KG",
                          })}
                        </strong>
                        .
                        <br />
                        Your current load is below the recommended range for
                        the selected trucks.
                        {isRepeat && perLoadValidation.isUnderLowerBound && <> Each load is below {formatNumber(perLoadValidation.lowerBoundKg)} KG.</>}
                      </p>
                      <Checkbox
                        checked={underloadAcknowledged}
                        onChange={(event) =>
                          setUnderloadAcknowledged(event.target.checked)
                        }
                      >
                        I acknowledge that my current load is below the
                        recommended range and additional charges may apply.
                      </Checkbox>
                    </div>
                  }
                />
              )}
              {isOverloaded && (
                <div className="text-destructive text-base font-medium mt-4">
                  {isRepeat
                    ? "A load or the order total exceeds the upper bound. Reduce items per load or select a larger truck."
                    : isSplit
                    ? "Each order exceeds the one-truck upper bound. Reduce items, select a larger truck, or combine into one order."
                    : "Order exceeds the truck upper bound. Reduce items, increase the number of trucks, or select a larger truck."}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <div className="flex justify-end gap-6">
        <Button
          size="large"
          className="w-[180px]"
          onClick={() => {
            const values = form.getFieldsValue();
            onBackClick(values);
          }}
        >
          BACK
        </Button>
        <Tooltip title={submitDisabledTooltip}>
          <span className="inline-flex">
            <Button
              size="large"
              htmlType="button"
              className="w-56"
              variant="solid"
              color="default"
              loading={isSubmitting}
              disabled={isSubmitDisabled}
              onClick={() => {
                if (!validateReviewForm()) {
                  return;
                }

                if (shouldConfirmUnderload) {
                  setIsUnderloadConfirmationOpen(true);
                  return;
                }

                form.submit();
              }}
            >
              {isEdit ? "UPDATE ORDER" : "MAKE ORDER"}
            </Button>
          </span>
        </Tooltip>
      </div>
      <PopupUnderloadConfirmation
        open={isUnderloadConfirmationOpen}
        onClose={() => setIsUnderloadConfirmationOpen(false)}
        onConfirm={() => {
          if (!validateReviewForm()) {
            setIsUnderloadConfirmationOpen(false);
            return;
          }

          form.submit();
        }}
        confirmLoading={isSubmitting}
      />
    </Form>
  );
};

export default ReviewOrderStep;

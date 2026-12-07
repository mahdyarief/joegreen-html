import { useQuery } from "@tanstack/react-query";
import type { DatePickerProps } from "antd";
import {
  Alert,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Radio,
  Tooltip,
} from "antd";
import type { Dayjs } from "dayjs";
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import CalendarIcon from "~/assets/calendar-icon";
import HashtagIcon from "~/assets/hashtag-icon";
import NoteTextIcon from "~/assets/note-text-icon";
import TruckOutlineIcon from "~/assets/truck-outline-icon";
import Card from "~/components/card";
import Loading from "~/components/loading";
import dayjs, { toSG } from "~/lib/dayjs";
import { capitalize, cn } from "~/lib/utils";
import { queries } from "~/queries";
import {
  getOrderPoPreview,
  resetOrderFulfillmentInformation,
  ORDER_FORM_LIMITS,
  type OrderCreationMode,
} from "~/lib/order-creation";
import {
  getOrderDeliveryEndDate,
  parseOrderDateOnly,
  type OrderDeliveryPeriod,
} from "~/lib/order-delivery-period";

export type InformationFields = {
  selfCollection: boolean;
  TruckId: string;
  truckMaxLoadTon: number;
  truckBelowToleranceTon: number;
  truckAboveToleranceTon: number;
  truckSize: string;
  deliveryStartDate: Dayjs | null;
  deliveryEndDate: Dayjs | null;
  numberOfTrucks: number;
  isLorryCrane: boolean;
  customerPO: string;
  orderCreationMode?: OrderCreationMode;
  deliveryPeriod?: OrderDeliveryPeriod | null;
  CustomerId?: string;
  ProjectId?: string;
};

const isDateWithinBlackoutPeriod = (
  date: Dayjs,
  blackout: { startDate?: string; endDate?: string },
) => {
  if (!blackout.startDate || !blackout.endDate) return false;
  const startDate = dayjs(blackout.startDate).startOf("day");
  const endDate = dayjs(blackout.endDate).endOf("day");
  return (
    (date.isAfter(startDate) && date.isBefore(endDate)) ||
    date.isSame(startDate) ||
    date.isSame(endDate)
  );
};

const DeliveryPeriodField = ({
  selfCollection,
  isEdit,
  embedded = false,
  leadingField,
}: {
  selfCollection: boolean;
  isEdit: boolean;
  embedded?: boolean;
  leadingField?: ReactNode;
}) => {
  const form = Form.useFormInstance<InformationFields>();
  const startDateId = useId();
  const endDateId = useId();
  const orderConfigQuery = useQuery(queries.orders.config);
  const leadTimeDays = selfCollection
    ? orderConfigQuery.data?.collectionLeadTimeDays
    : orderConfigQuery.data?.deliveryLeadTimeDays;
  const minDate = selfCollection
    ? orderConfigQuery.data?.earliestCollectionDate &&
      toSG(orderConfigQuery.data.earliestCollectionDate)
    : orderConfigQuery.data?.earliestDeliveryDate &&
      (isEdit
        ? toSG(orderConfigQuery.data.earliestDeliveryDate)
        : parseOrderDateOnly(orderConfigQuery.data.earliestDeliveryDate));

  const deliveryStartDate = Form.useWatch("deliveryStartDate", form);
  const deliveryPeriod = Form.useWatch("deliveryPeriod", form);
  const isCreateDelivery = !isEdit && !selfCollection;
  const configReady = orderConfigQuery.isSuccess && !!minDate && minDate.isValid() &&
    typeof leadTimeDays === "number" && Array.isArray(orderConfigQuery.data?.BlackoutDates);

  useEffect(() => {
    if (isEdit || selfCollection) return;
    const end = getOrderDeliveryEndDate(deliveryStartDate, deliveryPeriod ?? "DAY");
    const currentEnd = form.getFieldValue("deliveryEndDate");
    if ((end?.format("YYYY-MM-DD") ?? null) !== (currentEnd?.format("YYYY-MM-DD") ?? null)) {
      form.setFieldValue("deliveryEndDate", end);
    }
  }, [deliveryPeriod, deliveryStartDate, form, isEdit, selfCollection]);

  const deliveryBlackoutsRecords = orderConfigQuery.data?.BlackoutDates ?? [];

  const isDateInBlackout = (date: Dayjs) =>
    deliveryBlackoutsRecords.some((blackout) =>
      isDateWithinBlackoutPeriod(date, blackout),
    );

  const getBlackoutForDate = (date: Dayjs) =>
    deliveryBlackoutsRecords.find((blackout) =>
      isDateWithinBlackoutPeriod(date, blackout),
    );

  const cellRender: DatePickerProps<Dayjs>["cellRender"] = (current, info) => {
    if (info.type !== "date") {
      return info.originNode;
    }

    if (typeof current === "number" || typeof current === "string") {
      return <div className="joe-green-picker-cell-inner">{current}</div>;
    }

    const blackout = getBlackoutForDate(current);

    if (blackout) {
      const title = blackout.reason
        ? `${blackout.type === "HOLIDAY" ? "Holiday" : "Operational"}: ${blackout.reason}`
        : blackout.type === "HOLIDAY"
          ? "Holiday"
          : "Operational Issue";

      return (
        <Tooltip title={title}>
          <div
            className={cn(
              "joe-green-picker-cell-inner   font-medium",
              blackout.type === "HOLIDAY"
                ? "text-destructive"
                : "text-blue-500",
            )}
          >
            {current.date()}
          </div>
        </Tooltip>
      );
    }

    return <div className="joe-green-picker-cell-inner">{current.date()}</div>;
  };

  const fields = (
    <div className={cn(
      "min-w-0",
      embedded && "grid grid-cols-1 items-start gap-x-6 gap-y-4 @[560px]/delivery:grid-cols-2",
      embedded && (deliveryPeriod === "DAY"
        ? "@[960px]/delivery:grid-cols-[240px_160px_minmax(0,1fr)]"
        : "@[960px]/delivery:grid-cols-[240px_160px_minmax(0,1fr)_minmax(0,1fr)]"),
    )}>
      {isCreateDelivery && (
        <div className={cn(
          embedded ? "contents" : "min-w-0",
        )}>
          {embedded && leadingField}
        <div className="min-w-0">
          {embedded && <div className="mb-2 text-sm font-semibold text-neutral-90">Delivery Period</div>}
        <Form.Item<InformationFields>
          name="deliveryPeriod"
          style={embedded ? { marginBottom: 0 } : undefined}
          rules={[{ required: true }]}
        >
          <Radio.Group
            aria-label="Delivery period"
            buttonStyle="solid"
            size="middle"
            className={embedded
              ? "flex! flex-col items-start gap-3 [&_.joe-green-radio-wrapper]:m-0! [&_.joe-green-radio-wrapper]:min-h-6"
              : "flex! w-full max-w-[480px] [&_.joe-green-radio-button-wrapper]:h-9! [&_.joe-green-radio-button-wrapper]:leading-[34px]! [&_.joe-green-radio-button-wrapper]:flex-1 [&_.joe-green-radio-button-wrapper]:min-w-0 [&_.joe-green-radio-button-wrapper]:text-center [&_.joe-green-radio-button-wrapper]:font-semibold [&_.joe-green-radio-button-wrapper:first-child]:rounded-l-md [&_.joe-green-radio-button-wrapper:last-child]:rounded-r-md [&_.joe-green-radio-button-wrapper:focus-within]:ring-2 [&_.joe-green-radio-button-wrapper:focus-within]:ring-primary/30"}
            options={[
            { label: "Day", value: "DAY" },
            { label: "Week", value: "WEEK" },
            { label: "Month", value: "MONTH" },
          ]} optionType={embedded ? "default" : "button"} />
        </Form.Item>
        </div>
        </div>
      )}
      {isCreateDelivery && (
        <Form.Item name="deliveryConfigReady" hidden rules={[{
          validator: () => configReady
            ? Promise.resolve()
            : Promise.reject(new Error("Delivery configuration is unavailable. Please retry.")),
        }]}><Input type="hidden" /></Form.Item>
      )}
      {orderConfigQuery.isPending && <div className={embedded ? "col-span-full" : undefined}><Loading /></div>}
      {(isCreateDelivery || isEdit) && !orderConfigQuery.isPending && !configReady && (
        <div className={embedded ? "col-span-full" : undefined}>
        <Alert type="error" message="Delivery configuration is unavailable" action={
          <Button loading={orderConfigQuery.isFetching} onClick={() => { void orderConfigQuery.refetch(); }}>Retry</Button>
        } />
        </div>
      )}
      {orderConfigQuery.isSuccess && minDate && (
        <div className={cn(
          "grid min-w-0 grid-cols-1",
          embedded
            ? "col-span-full gap-x-6 gap-y-2"
            : "gap-6",
          embedded && (deliveryPeriod === "DAY"
            ? "@[960px]/delivery:col-span-1"
            : "@[560px]/delivery:grid-cols-2 @[960px]/delivery:col-span-2"),
          !embedded && (!isCreateDelivery || deliveryPeriod !== "DAY") && "md:grid-cols-2",
        )}>
          <div className="min-w-0">
          {embedded && (
            <label htmlFor={startDateId} className="mb-2 block text-sm font-semibold text-neutral-90">
              {deliveryPeriod === "DAY" ? "Delivery Date" : "Start Date"}
            </label>
          )}
          <Form.Item<InformationFields>
            name="deliveryStartDate"
            label={!embedded && isCreateDelivery ? (deliveryPeriod === "DAY" ? "Delivery Date" : "Start Date") : undefined}
            dependencies={isCreateDelivery ? ["deliveryPeriod"] : []}
            rules={[
              ...(!isCreateDelivery ? [{ required: true, message: "Please enter delivery start date" }] : []),
              ...(isCreateDelivery ? [{ validator: (_: unknown, value: Dayjs | null) => {
                if (!value?.isValid() || !configReady) return Promise.reject(new Error("Please select a valid delivery date."));
                if (value.format("YYYY-MM-DD") < minDate.format("YYYY-MM-DD")) {
                  return Promise.reject(new Error(`Earliest delivery date is ${minDate.format("DD MMM YYYY")}.`));
                }
                const end = getOrderDeliveryEndDate(value, deliveryPeriod ?? "DAY")!;
                const overlap = deliveryBlackoutsRecords.find((blackout) =>
                  blackout.startDate && blackout.endDate &&
                  value.format("YYYY-MM-DD") <= blackout.endDate && end.format("YYYY-MM-DD") >= blackout.startDate,
                );
                return overlap
                  ? Promise.reject(new Error(`Delivery period overlaps ${overlap.type === "HOLIDAY" ? "Holiday" : "Operational Issue"}: ${overlap.startDate} - ${overlap.endDate}${overlap.reason ? ` (${overlap.reason})` : ""}. Choose another start date or period.`))
                  : Promise.resolve();
              } }] : []),
            ]}
            style={{ marginBottom: 0 }}
            extra={!embedded && (
              <div className="mt-1.5">
                Minimum {leadTimeDays} days lead time required. Earliest
                available: {minDate && minDate.format("DD MMM YYYY")}
              </div>
            )}
          >
            <DatePicker
              id={embedded ? startDateId : undefined}
              placeholder={isCreateDelivery && deliveryPeriod === "DAY" ? "Select Delivery Date" : "Select Start Date"}
              style={{ width: "100%" }}
              format="YYYY-MM-DD"
              disabledDate={(currentDate) => {
                if (!currentDate) return false;
                const currentDateStr = currentDate.format("YYYY-MM-DD");
                if (currentDateStr < minDate.format("YYYY-MM-DD")) {
                  return true;
                }
                return isDateInBlackout(currentDate);
              }}
              cellRender={cellRender}
              suffixIcon={<CalendarIcon className="size-5 text-neutral-90" />}
            />
          </Form.Item>
          </div>
          <div className="min-w-0" hidden={isCreateDelivery && deliveryPeriod === "DAY"}>
          {embedded && (
            <label htmlFor={endDateId} className="mb-2 block text-sm font-semibold text-neutral-90">
              End Date (Read-only)
            </label>
          )}
          <Form.Item<InformationFields>
            name="deliveryEndDate"
            label={!embedded && isCreateDelivery ? "End Date (Read-only)" : undefined}
            hidden={isCreateDelivery && deliveryPeriod === "DAY"}
            rules={isCreateDelivery ? [] : [
              { required: true, message: "Please enter delivery end date" },
            ]}
            style={{ marginBottom: 0 }}
          >
            <DatePicker
              id={embedded ? endDateId : undefined}
              disabled={isCreateDelivery}
              format={isCreateDelivery ? "YYYY-MM-DD" : undefined}
              placeholder={embedded ? "Automatic" : "Select End Date"}
              style={{ width: "100%" }}
              disabledDate={(currentDate) => {
                if (!currentDate) return false;
                if (!deliveryStartDate) return false;
                const startDate = deliveryStartDate
                  .add(1, "day")
                  .startOf("day");
                if (currentDate < startDate) {
                  return true;
                }
                return isDateInBlackout(currentDate);
              }}
              cellRender={cellRender}
              suffixIcon={<CalendarIcon className="size-5 text-neutral-90" />}
            />
          </Form.Item>
          </div>
          {embedded && (
            <div className="col-span-full text-sm text-neutral-60">
              Minimum {leadTimeDays} days lead time required. Earliest available: {minDate.format("DD MMM YYYY")}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return embedded ? fields : (
    <Card
      title={selfCollection ? "Choose Collection Period" : "Choose Delivery Period"}
      icon={<CalendarIcon className="size-5" />}
      separator
      className="min-w-0"
    >
      {fields}
    </Card>
  );
};

const InformationStep = ({
  informationContext,
  initialValues,
  selfCollection,
  beforeFields,
  nextDisabled = false,
  nextLoading = false,
  isEdit = false,
  bcFieldsReadOnly = false,
  truckFieldsReadOnly = false,
  customerPoSuffix,
  customerPoNumber,
}: {
  initialValues?: InformationFields;
  informationContext?: Pick<InformationFields, "CustomerId" | "ProjectId">;
  selfCollection: boolean;
  beforeFields?: ReactNode;
  nextDisabled?: boolean;
  nextLoading?: boolean;
  isEdit?: boolean;
  bcFieldsReadOnly?: boolean;
  truckFieldsReadOnly?: boolean;
  customerPoSuffix?: string | null;
  customerPoNumber?: string | null;
}) => {
  const [form] = Form.useForm<InformationFields>();
  const orderConfigQuery = useQuery(queries.orders.config);
  const deliveryConfigReady = orderConfigQuery.isSuccess &&
    !!orderConfigQuery.data?.earliestDeliveryDate &&
    parseOrderDateOnly(orderConfigQuery.data.earliestDeliveryDate).isValid() &&
    typeof orderConfigQuery.data.deliveryLeadTimeDays === "number" &&
    Array.isArray(orderConfigQuery.data.BlackoutDates);
  const orderCreationModeLabelId = useId();
  const loadCountId = useId();
  const previousSelfCollectionRef = useRef(selfCollection);

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        ...initialValues,
        deliveryStartDate: initialValues.deliveryStartDate ?? null,
        deliveryEndDate: initialValues.deliveryEndDate ?? null,
      });
    } else {
      form.resetFields();
    }
    if (informationContext) {
      form.setFieldsValue({
        CustomerId: informationContext.CustomerId,
        ProjectId: informationContext.ProjectId,
      });
    }
  }, [form, initialValues, informationContext?.CustomerId, informationContext?.ProjectId]);

  const truckCapacitySelected = Form.useWatch("TruckId", form);
  const isLorryCrane = Form.useWatch("isLorryCrane", form);
  const numberOfTrucks = Form.useWatch("numberOfTrucks", form) ?? 1;
  const orderCreationMode = Form.useWatch("orderCreationMode", form) ?? "COMBINE";
  const customerPoBase = Form.useWatch("customerPO", form) ?? initialValues?.customerPO;
  const finalPoPreview = getOrderPoPreview(customerPoBase, customerPoSuffix, customerPoNumber);
  const isLegacyPo = isEdit && !customerPoSuffix;

  useEffect(() => {
    if (previousSelfCollectionRef.current === selfCollection) {
      return;
    }
    previousSelfCollectionRef.current = selfCollection;
    form.setFieldsValue(
      resetOrderFulfillmentInformation(form.getFieldsValue(true), selfCollection, isEdit),
    );
  }, [form, isEdit, selfCollection]);

  useEffect(() => {
    if (!isEdit && !selfCollection && numberOfTrucks === 1 && orderCreationMode !== "COMBINE") {
      form.setFieldValue("orderCreationMode", "COMBINE");
    }
  }, [form, isEdit, numberOfTrucks, orderCreationMode, selfCollection]);

  const { data } = useQuery({
    ...queries.trucks.dropdown(),
    enabled: !truckFieldsReadOnly,
  });
  useEffect(() => {
    if (truckFieldsReadOnly || !truckCapacitySelected || !data?.length) {
      return;
    }

    const selectedTruck = data.find(
      (truck) => truck.id === truckCapacitySelected,
    );

    if (!selectedTruck) {
      return;
    }

    form.setFieldsValue({
      truckMaxLoadTon: selectedTruck.maxLoadTon ?? 0,
      truckSize: selectedTruck.size ?? "",
      truckBelowToleranceTon: selectedTruck.belowToleranceTon ?? 0,
      truckAboveToleranceTon: selectedTruck.aboveToleranceTon ?? 0,
    });
  }, [data, form, truckCapacitySelected, truckFieldsReadOnly]);

  const loadCountField = (
    <div className="min-w-0">
    {!isEdit && <label htmlFor={loadCountId} className="mb-2 block text-sm font-semibold text-neutral-90">Number of Loads</label>}
    <Form.Item<InformationFields>
      name="numberOfTrucks"
      className="min-w-0"
      style={{ marginBottom: 0 }}
      extra={
        <span className="text-sm text-neutral-60">
          {isEdit ? "Enter the number of trucks needed." : "Enter the total number of loads for the selected period."}
        </span>
      }
      rules={[
        {
          required: true,
          message: isEdit ? "Please enter number of trucks" : "Please enter number of loads",
        },
        {
          type: "number",
          min: 1,
          max: ORDER_FORM_LIMITS.trucks,
          message: isEdit ? "Number of trucks must be between 1 and 20" : "Number of loads must be between 1 and 20",
        },
      ]}
    >
      <InputNumber
        id={!isEdit ? loadCountId : undefined}
        placeholder={isEdit ? "Enter number of trucks" : "Enter number of loads"}
        min={1}
        max={ORDER_FORM_LIMITS.trucks}
        precision={0}
        step={1}
        style={{ width: "100%", maxWidth: isEdit ? 300 : undefined }}
      />
    </Form.Item>
    </div>
  );

  return (
    <Form
      name="information"
      layout="vertical"
      className="space-y-8"
      form={form}
      requiredMark={false}
      variant="filled"
      initialValues={{
        numberOfTrucks: 1,
        orderCreationMode: "COMBINE",
        deliveryPeriod: !isEdit && !selfCollection ? "DAY" : null,
        ...informationContext,
      }}
    >
      {(isEdit || selfCollection) && <Form.Item<InformationFields> name="deliveryPeriod" hidden>
        <Input type="hidden" />
      </Form.Item>}
      {beforeFields}
      {!selfCollection && (
        <Card
          title={truckFieldsReadOnly ? "Truck Capacity" : "Choose Truck Capacity"}
          icon={<TruckOutlineIcon className="size-5" />}
        >
          <Form.Item<InformationFields> name="truckMaxLoadTon" hidden>
            <Input type="hidden" />
          </Form.Item>
          <Form.Item<InformationFields> name="truckBelowToleranceTon" hidden>
            <Input type="hidden" />
          </Form.Item>
          <Form.Item<InformationFields> name="truckAboveToleranceTon" hidden>
            <Input type="hidden" />
          </Form.Item>
          <Form.Item<InformationFields> name="truckSize" hidden>
            <Input type="hidden" />
          </Form.Item>
          {truckFieldsReadOnly && (
            <div className="mb-6">
              <Form.Item<InformationFields> name="TruckId" hidden>
                <Input type="hidden" />
              </Form.Item>
              <p className="font-semibold">
                {capitalize(initialValues?.truckSize || "Truck")} ({initialValues?.truckMaxLoadTon ?? 0} tons)
              </p>
            </div>
          )}
          {!truckFieldsReadOnly && (
          <div className="overflow-auto">
            <Form.Item<InformationFields>
              name="TruckId"
              rules={[
                { required: true, message: "Please select truck capacity" },
              ]}
              style={{ marginBottom: 24 }}
            >
              <Radio.Group
                onChange={(event) => {
                  const selectedTruck = data?.find(
                    (truck) => truck.id === event.target.value,
                  );
                  form.setFieldsValue({
                    truckMaxLoadTon: selectedTruck?.maxLoadTon ?? 0,
                    truckSize: selectedTruck?.size ?? "",
                    truckBelowToleranceTon:
                      selectedTruck?.belowToleranceTon ?? 0,
                    truckAboveToleranceTon:
                      selectedTruck?.aboveToleranceTon ?? 0,
                  });
                }}
              >
                <div className="flex gap-8 outline-hidden">
                  {data?.map((truck) => {
                    const isSelected = truck.id === truckCapacitySelected;
                    return (
                      <Radio.Button
                        key={truck.id}
                        value={truck.id}
                        className={cn(
                          "h-full! p-6! rounded-[19.09px]! w-[313px]",
                          isSelected && "shadow-card-selected",
                        )}
                      >
                        <div className="space-y-6">
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-neutral-10">
                            <img
                              src={truck.ImageUpload?.url ?? "/truck.png"}
                              alt={`${truck.size} (${truck.maxLoadTon})`}
                              className="h-full w-full object-contain"
                            />
                            <div className="absolute bottom-4 right-4 size-20 rounded-full border-8 border-green-50 bg-primary text-white flex flex-col items-center justify-center leading-2 text-shadow-lg/20">
                              <span className="font-bold text-3xl">
                                {truck.maxLoadTon}
                              </span>
                              <span>Tons</span>
                            </div>
                          </div>
                          <div className="space-y-4">
                            <h4 className="font-bold text-heading-6 text-neutral-90 tracking-tight text-center">
                              {capitalize(truck.size ?? "")}
                              {` (${truck.maxLoadTon} tons)`}
                            </h4>
                            <Button
                              type="primary"
                              block
                              size="middle"
                              className={cn(
                                "pointer-events-none",
                                isSelected && "bg-green-700!",
                              )}
                              onClick={() => {}}
                            >
                              {isSelected ? "SELECTED" : "SELECT"}
                            </Button>
                          </div>
                        </div>
                      </Radio.Button>
                    );
                  })}
                </div>
              </Radio.Group>
            </Form.Item>
          </div>
          )}
          <Form.Item<InformationFields>
            name="isLorryCrane"
            valuePropName="checked"
            label={null}
            style={{ marginBottom: 0 }}
            extra={
              isLorryCrane ? (
                <div className="pl-8 -mt-3">
                  Transfer via Lorry/Lorry Crane requires further delivery
                  coordination schedule by Local Transporter to site.
                </div>
              ) : (
                ""
              )
            }
          >
            <Checkbox>
              Lorry Crane (Optional. Additional charge applies)
            </Checkbox>
          </Form.Item>
        </Card>
      )}
      {isEdit && <DeliveryPeriodField selfCollection={selfCollection} isEdit={isEdit} />}
      {isEdit && !selfCollection && (
        <Card
          title="Number of Trucks"
          icon={<HashtagIcon className="size-5" />}
          separator
          className="min-w-0"
        >
          {truckFieldsReadOnly ? (
            <>
              <Form.Item<InformationFields> name="numberOfTrucks" hidden>
                <Input type="hidden" />
              </Form.Item>
              <p>{initialValues?.numberOfTrucks ?? "—"}</p>
            </>
          ) : loadCountField}
        </Card>
      )}
      {!isEdit && !selfCollection && (
        <Card title="Delivery Details" icon={<CalendarIcon className="size-5" />} separator className="@container/delivery">
          <DeliveryPeriodField
            selfCollection={false}
            isEdit={false}
            embedded
            leadingField={loadCountField}
          />
        </Card>
      )}
      {!isEdit && selfCollection && <DeliveryPeriodField selfCollection isEdit={false} />}
      {!selfCollection && !isEdit && numberOfTrucks >= 2 && (
        <Card
          title={<span id={orderCreationModeLabelId}>Order Type</span>}
          separator
        >
              <Form.Item<InformationFields>
                name="orderCreationMode"
                style={{ marginBottom: 0 }}
                rules={[{ required: true, message: "Please select how to create the orders" }]}
              >
                <Radio.Group className="w-full" aria-labelledby={orderCreationModeLabelId}>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <Radio value="COMBINE" className={cn(
                      "m-0! border rounded-lg min-w-0 [&>span:last-child]:min-w-0 [&>span:last-child]:whitespace-normal [&>.joe-green-radio]:self-start! [&>.joe-green-radio]:mt-1! [&>.joe-green-radio]:top-0!",
                      orderCreationMode === "COMBINE" ? "border-primary bg-green-50" : "border-neutral-20 bg-white",
                    )} style={{ display: "flex", alignItems: "flex-start", padding: 16, minHeight: 128 }}>
                      <span className="block text-base font-semibold">Individual loads</span>
                      <span className="block text-sm text-neutral-60 mt-1 whitespace-normal">
                        Enter the total items for all {numberOfTrucks} loads. Creates one order.
                      </span>
                      <span className="inline-flex text-sm font-semibold text-green-700 bg-green-100 rounded px-2 py-1 mt-2">1 order</span>
                    </Radio>
                    <Radio value="REPEAT" className={cn(
                      "m-0! border rounded-lg min-w-0 [&>span:last-child]:min-w-0 [&>span:last-child]:whitespace-normal [&>.joe-green-radio]:self-start! [&>.joe-green-radio]:mt-1! [&>.joe-green-radio]:top-0!",
                      orderCreationMode === "REPEAT" ? "border-primary bg-green-50" : "border-neutral-20 bg-white",
                    )} style={{ display: "flex", alignItems: "flex-start", padding: 16, minHeight: 128 }}>
                      <span className="block text-base font-semibold">Duplicate loads</span>
                      <span className="block text-sm text-neutral-60 mt-1 whitespace-normal">
                        Enter items and quantities for one load. The same items and quantities are used for every load in one order.
                      </span>
                      <span className="inline-flex text-sm font-semibold text-green-700 bg-green-100 rounded px-2 py-1 mt-2">1 order</span>
                    </Radio>
                    <Radio value="SPLIT" className={cn(
                      "m-0! border rounded-lg min-w-0 [&>span:last-child]:min-w-0 [&>span:last-child]:whitespace-normal [&>.joe-green-radio]:self-start! [&>.joe-green-radio]:mt-1! [&>.joe-green-radio]:top-0!",
                      orderCreationMode === "SPLIT" ? "border-primary bg-green-50" : "border-neutral-20 bg-white",
                    )} style={{ display: "flex", alignItems: "flex-start", padding: 16, minHeight: 128 }}>
                      <span className="block text-base font-semibold">Bulk Order</span>
                      <span className="block text-sm text-neutral-60 mt-1 whitespace-normal">
                        Enter items and quantities for one load. Creates {numberOfTrucks} {numberOfTrucks === 1 ? "order" : "orders"} with the same items and quantities, one per load.
                      </span>
                      <span className="inline-flex text-sm font-semibold text-green-700 bg-green-100 rounded px-2 py-1 mt-2">
                        {numberOfTrucks} {numberOfTrucks === 1 ? "order" : "orders"}
                      </span>
                    </Radio>
                  </div>
                </Radio.Group>
              </Form.Item>
        </Card>
      )}
      <Card
        title="Customer PO Number"
        icon={<NoteTextIcon className="size-5" />}
        separator
      >
        {isLegacyPo && (
          <Form.Item label="Customer PO Number">
            <Input readOnly value={customerPoNumber ?? ""} placeholder="-" />
          </Form.Item>
        )}
        <Form.Item<InformationFields>
          name="customerPO"
          label={isEdit && !isLegacyPo ? "PO Base" : undefined}
          hidden={isLegacyPo}
          rules={[{
            validator: (_, value?: string) =>
              (value?.trim().length ?? 0) <= ORDER_FORM_LIMITS.poBaseLength
                ? Promise.resolve()
                : Promise.reject(new Error("Customer PO base must not exceed 25 characters")),
          }]}
          style={{ marginBottom: 0 }}
          extra={
            <div className="mt-1.5">
              Optional - Enter your purchase order reference number
            </div>
          }
        >
          <Input
            readOnly={bcFieldsReadOnly || isLegacyPo}
            maxLength={ORDER_FORM_LIMITS.poBaseLength}
            placeholder="e.g PO-2026-001"
            addonAfter={isEdit && customerPoSuffix ? `-${customerPoSuffix}` : undefined}
          />
        </Form.Item>
        {isEdit && !isLegacyPo && (
          <div className="mt-4 text-sm text-neutral-60 break-all" aria-live="polite">
            Final PO: <span className="font-semibold text-neutral-90">{finalPoPreview ?? "-"}</span>
          </div>
        )}
      </Card>
      <div className="flex justify-end">
        <Button
          size="large"
          htmlType="submit"
          className="w-[180px]"
          variant="solid"
          color="default"
          loading={nextLoading}
          disabled={nextDisabled || nextLoading || (!isEdit && !selfCollection && !deliveryConfigReady)}
        >
          NEXT
        </Button>
      </div>
    </Form>
  );
};

export default InformationStep;

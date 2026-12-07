import { Table } from "antd";
import dayjs from "dayjs";
import { cloneElement, type JSX } from "react";
import AlertIcon from "~/assets/alert-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import CalendarAddIcon from "~/assets/calendar-add-icon";
import FolderMinusIcon from "~/assets/folder-minus-icon";
import HashtagIcon from "~/assets/hashtag-icon";
import StatusIcon from "~/assets/status-icon";
import TruckOutlineIcon from "~/assets/truck-outline-icon";
import WeightIcon from "~/assets/weight-icon";
import Card from "~/components/card";
import DisplayItemValue from "~/components/display-item-value";
import DisplayOrderStatus from "~/components/display-order-status";
import ZoomImage from "~/components/zoom-image";
import { calculateOrderItemsTotalWeight } from "~/lib/order-weight";
import { capitalize, cn, formatNumber } from "~/lib/utils";
import ActionsOrderApproval from "~/routes/_dashboard.orders.order-list-and-tracking.$id._index/actions-order-approval";
import OrderLog from "~/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-log";
import OrderReplacementClaim from "~/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-replacement-claim";
import type {
  V1OrdersIdGet200ResponseData,
  V1OrdersIdGet200ResponseDataItemsInner,
} from "~/sdk";

type OrderDetailItem = V1OrdersIdGet200ResponseDataItemsInner;

type OrderDetailDataType = Omit<V1OrdersIdGet200ResponseData, "Items"> & {
  Items?: OrderDetailItem[];
};

const OrderDetailLabelValue = ({
  label,
  value,
  icon,
}: {
  label: string;
  value?: React.ReactNode;
  icon: JSX.Element;
}) => {
  return (
    <div className="grid grid-cols-[1fr_20px_1fr] text-neutral-90 font-medium py-1">
      <div className="flex items-center gap-3.5">
        {cloneElement(icon, { className: "size-5" })}
        <span>{label}</span>
      </div>
      <span>:</span>
      <span>{value || "-"}</span>
    </div>
  );
};

const OrderDetailData = ({ order }: { order?: OrderDetailDataType }) => {
  return (
    <Card
      title="Order Detail"
      icon={<FolderMinusIcon className="size-5" />}
      className="space-y-6 print:space-y-1"
      separator
    >
      <OrderDetailLabelValue
        label="ORDER ID"
        value={order?.orderCode}
        icon={<BoxOutlineIcon />}
      />
      <OrderDetailLabelValue
        label="SO NUMBER"
        value={order?.bcSalesOrderNo ?? "-"}
        icon={<BoxOutlineIcon />}
      />
      <OrderDetailLabelValue
        label="ORDER TYPE"
        value={
          order?.fulfillmentMethod === "DELIVERY"
            ? "Delivery"
            : "Self Collection"
        }
        icon={<BoxOutlineIcon />}
      />
      {order?.fulfillmentMethod === "SELF_COLLECTION" && (
        <OrderDetailLabelValue
          label="COLLECTION PERIOD"
          value={
            order?.deliveryStartDate && order?.deliveryEndDate
              ? `${dayjs(order.deliveryStartDate).format("DD MMM YYYY")} - ${dayjs(order.deliveryEndDate).format("DD MMM YYYY")}`
              : "-"
          }
          icon={<CalendarAddIcon />}
        />
      )}
      <OrderDetailLabelValue
        label="PROJECT NAME"
        value={order?.Project?.name}
        icon={<BoxOutlineIcon />}
      />
      <OrderDetailLabelValue
        label="PROJECT CODE"
        value={order?.Project?.code}
        icon={<BoxOutlineIcon />}
      />
      <OrderDetailLabelValue
        label="CUSTOMER PO"
        value={<span className="block min-w-0 break-all">{order?.customerPoNumber ?? "-"}</span>}
        icon={<BoxOutlineIcon />}
      />
      <OrderDetailLabelValue
        label="ORDER DATE"
        value={
          order?.createdAt ? dayjs(order.createdAt).format("DD-MM-YYYY") : "-"
        }
        icon={<CalendarAddIcon />}
      />
      {order?.fulfillmentMethod === "DELIVERY" && (
        <OrderDetailLabelValue
          label="TRUCK CAPACITY"
          value={`${capitalize(order?.truckSize ?? "")} (${Number(order?.truckMaxLoadTon)} tons)`}
          icon={<TruckOutlineIcon />}
        />
      )}
      {order?.fulfillmentMethod === "DELIVERY" && (
        <OrderDetailLabelValue
          label="TRUCK TOLERANCE"
          value={`-${formatNumber(order?.truckBelowToleranceTon)} / +${formatNumber(order?.truckAboveToleranceTon)} tons`}
          icon={<TruckOutlineIcon />}
        />
      )}
      {order?.fulfillmentMethod === "DELIVERY" && (
        <OrderDetailLabelValue
          label="NUMBER OF TRUCKS"
          value={`${order?.truckCount}`}
          icon={<HashtagIcon />}
        />
      )}

      <OrderDetailLabelValue
        label="ORDER STATUS"
        value={
          order?.status ? <DisplayOrderStatus status={order.status} /> : "-"
        }
        icon={<StatusIcon />}
      />
      {/* <OrderDetailLabelValue
        label="DELIVERY ORDER"
        value={
          order?.DeliveryOrderFile?.url ? (
            <a
              target="_black"
              className="underline!"
              href={`${order.DeliveryOrderFile?.url}`}
            >
              See Delivery Order
            </a>
          ) : (
            "-"
          )
        }
        icon={<TruckFastIcon />}
      />
      <OrderDetailLabelValue
        label="ACTUAL DELIVERY DATE"
        value={
          order?.actualDeliveryDate
            ? dayjs(order.actualDeliveryDate).format("DD-MM-YYYY")
            : "-"
        }
        icon={<Calendar2Icon />}
      />
      <OrderDetailLabelValue
        label="PROOF OF DELIVERY"
        value={
          order?.ProofOfDeliveryFile?.url ? (
            <a
              target="_black"
              className="underline!"
              href={`${order.ProofOfDeliveryFile?.url}`}
            >
              See Proof of Delivery
            </a>
          ) : (
            "-"
          )
        }
        icon={<NoteTextIcon />}
      /> */}
    </Card>
  );
};

const ShippingAddress = ({
  name,
  company,
  businessRegistrationNumber,
  project,
  address,
  otherDetails,
  postalCode,
  deliveryDatePlan,
}: {
  name?: string;
  company?: string;
  businessRegistrationNumber?: string | null;
  project?: string;
  address?: string;
  otherDetails?: string;
  postalCode?: string;
  deliveryDatePlan?: string;
}) => {
  return (
    <Card
      title="Shipping Address"
      icon={<BoxOutlineIcon className="size-5" />}
      separator
    >
      <div className="space-y-3 divide-y print:mt-4">
        <DisplayItemValue label="COMPANY" value={company ?? "-"} />
        <DisplayItemValue
          label="REGISTRATION NUMBER"
          value={businessRegistrationNumber || "-"}
        />
        <DisplayItemValue label="PROJECT" value={project ?? "-"} />
        <DisplayItemValue label="CONTACT" value={name ?? "-"} />
        <DisplayItemValue label="FULL ADDRESS" value={address ?? "-"} />
        <DisplayItemValue label="OTHER DETAILS" value={otherDetails ?? "-"} />
        <DisplayItemValue label="POSTAL CODE" value={postalCode ?? "-"} />
        <DisplayItemValue
          className="pb-0"
          label="DELIVERY PERIOD"
          value={deliveryDatePlan ?? "-"}
        />
      </div>
    </Card>
  );
};

const PanelList = ({ items = [] }: { items?: OrderDetailItem[] }) => {
  return items.length > 0 ? (
    <div className="space-y-3 print:space-y-1">
      <h3 className="text-heading-5 text-neutral-90 font-bold print:text-heading-6">
        Panel List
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
            dataIndex: "snapProductName",
            render(value, record) {
              return (
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                    <ZoomImage
                      src={record.ProductMaster?.ImageUpload?.url}
                      alt={record.snapProductName}
                    />
                  </div>
                  <div>
                    <div>{value}</div>
                    <div className="text-primary">
                      {record.itemCode ?? record.snapProductCode}
                    </div>
                  </div>
                </div>
              );
            },
          },
          {
            title: "DESCRIPTION",
            dataIndex: "snapDisplaySpecification",
          },
          {
            title: "QUANTITY",
            dataIndex: "quantity",
            align: "right",
            render: (value) => `${formatNumber(value)}`,
          },
          {
            title: "WEIGHT (KG)",
            dataIndex: "totalWeightKg",
            align: "right",
            className: "font-bold text-body-1",
            render: (value) => `${formatNumber(value)}`,
          },
        ]}
        scroll={{ x: 1000 }}
        rootClassName="print:[&_table]:w-auto!"
      />
    </div>
  ) : null;
};

const AccessoryList = ({ items = [] }: { items?: OrderDetailItem[] }) => {
  return items.length > 0 ? (
    <div className="space-y-3 print:space-y-1">
      <h3 className="text-heading-5 text-neutral-90 font-bold print:text-heading-6">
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
            dataIndex: "snapProductName",
            render(value, record) {
              return (
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
                    <ZoomImage
                      src={record.ProductMaster?.ImageUpload?.url}
                      alt={record.snapProductName}
                    />
                  </div>
                  <div>
                    <div>{value}</div>
                    <div className="text-primary">
                      {record.itemCode ?? record.snapProductCode}
                    </div>
                  </div>
                </div>
              );
            },
          },
          {
            title: "DESCRIPTION",
            dataIndex: "snapDisplaySpecification",
          },
          {
            title: "QUANTITY",
            dataIndex: "quantity",
            align: "right",
            render: (value) => `${formatNumber(value)}`,
          },
          {
            title: "WEIGHT (KG)",
            dataIndex: "totalWeightKg",
            align: "right",
            className: "font-bold text-body-1",
            render: (value) => `${formatNumber(value)}`,
          },
        ]}
        scroll={{ x: 800 }}
        rootClassName="print:[&_table]:w-auto!"
      />
    </div>
  ) : null;
};

const OrderDetail = ({
  data,
  isBcConfirmProcessing = false,
}: {
  data?: OrderDetailDataType;
  isBcConfirmProcessing?: boolean;
}) => {
  const isRejected =
    data?.status === "order_rejected_by_customer" ||
    data?.status === "order_rejected_by_admin";
  const totalWeight = calculateOrderItemsTotalWeight(data?.Items);

  return (
    <div className={cn("section print:p-0 py-6 print:bg-white")}>
      <div className="hidden print:flex bg-primary px-6 py-4 rounded-t-xl relative h-20 items-center mb-5">
        <img src="/logo-white.png" alt="Joe Green" width={68} height={28} />
        <div className="absolute bottom-0 right-10">
          <img
            src="/truck-header.png"
            alt="Delivery truck"
            width={118}
            height={64}
          />
        </div>
      </div>
      <div className="space-y-8 print:space-y-4 print:px-6">
        {isRejected && (
          <div className="bg-red-100 px-6 py-4 flex items-center gap-4 rounded-lg border ">
            <AlertIcon className="text-destructive size-6 shrink-0" />
            <p className="text-subtitle-2 font-medium text-neutral-80 tracking-tight">
              {data.rejectNote}
            </p>
          </div>
        )}
        <div
          className={cn(
            "grid grid-cols-1 lg:grid-cols-2 gap-8 print:grid-cols-1 print:lg:grid-cols-1 print:gap-6 break-after-page",
          )}
        >
          <OrderDetailData order={data} />
          {data?.fulfillmentMethod === "DELIVERY" && (
            <ShippingAddress
              name={data?.shippingName ?? ""}
              company={data?.shippingCompany ?? ""}
              businessRegistrationNumber={
                data?.Project?.Customer?.businessRegistrationNumber
              }
              project={data?.Project?.name ?? ""}
              address={data?.shippingAddress ?? ""}
              otherDetails={data?.shippingOtherDetails ?? "-"}
              postalCode={data?.postalCode ?? ""}
              deliveryDatePlan={
                data?.deliveryStartDate && data?.deliveryEndDate
                  ? `${dayjs(data.deliveryStartDate).format("DD MMM YYYY")} - ${dayjs(data.deliveryEndDate).format("DD MMM YYYY")}`
                  : "-"
              }
            />
          )}
        </div>
        <div className="print:hidden">
          <OrderReplacementClaim orderId={`${data?.id ?? ""}`} />
        </div>
        <div className="print:pt-10">
          <OrderLog orderId={`${data?.id ?? ""}`} />
        </div>
        <PanelList
          items={data?.Items?.filter((item) => item.category === "PANEL")}
        />
        <AccessoryList
          items={data?.Items?.filter((item) => item.category === "ACCESSORY")}
        />
        <div className="bg-white px-6 py-5 rounded-2xl border space-y-1.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="shrink-0 size-9 rounded-full flex items-center justify-center bg-green-50 text-primary">
                <WeightIcon className="size-4" />
              </div>
              <h3 className="text-subtitle-2 font-semibold text-neutral-90 tracking-tighter uppercase">
                Total Weight
              </h3>
            </div>
            <h3 className="text-2xl font-bold text-neutral-90 tracking-tighter">
              {formatNumber(totalWeight, { unit: "KG" })}
            </h3>
          </div>
        </div>
        {(data?.permissions?.canReview || isBcConfirmProcessing) && (
          <div className="print:hidden">
            <ActionsOrderApproval
              orderId={`${data?.id}`}
              orderStatus={data?.status}
              isBcConfirmProcessingFromStatus={isBcConfirmProcessing}
            />
          </div>
        )}
        {/* {data?.permissions?.canMarkOnDelivery && (
        <ActionsOrderMarkAsOnDelivery orderId={`${data?.id}`} />
      )}
      {data?.permissions?.canMarkDelivered && (
        <ActionsOrderMarkAsDelivered orderId={`${data?.id}`} />
      )} */}
      </div>
    </div>
  );
};

export default OrderDetail;

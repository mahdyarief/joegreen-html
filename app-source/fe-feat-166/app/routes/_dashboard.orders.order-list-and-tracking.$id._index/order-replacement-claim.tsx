import { useQuery } from "@tanstack/react-query";
import { Button, Modal, Table } from "antd";
import type { ColumnType } from "antd/es/table";
import dayjs from "dayjs";
import { useState } from "react";
import EyeIcon from "~/assets/eye-icon";
import FolderOpenIcon from "~/assets/folder-open-icon";
import DisplayReplacementOrderStatus from "~/components/display-replacement-order-status";
import ZoomImage from "~/components/zoom-image";
import { usePermission } from "~/lib/permission";
import { formatReplacementClaimReason } from "~/lib/replacement-claim-reasons";
import { capitalize, formatNumber } from "~/lib/utils";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import ActionsOrderReplacementApproval from "~/routes/_dashboard.orders.order-replacement._index/actions-order-replacement-approval";
import type { V1OrdersOrderIdReplacementClaimsGet200ResponseDataRecordsInner } from "~/sdk";

interface ReplacementRow {
  key: string;
  claimId: string;
  orderId: number;
  code: string;
  type: string;
  status: V1OrdersOrderIdReplacementClaimsGet200ResponseDataRecordsInner["status"];
  permissions: V1OrdersOrderIdReplacementClaimsGet200ResponseDataRecordsInner["permissions"];
  requestedAt: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;

  itemId: string;
  productName: string;
  productCode: string;
  claimQty: number;
  approvedQty: number;
  claimReason: string;
  photos: { url: string; originalName: string }[];

  rowSpan: number;
  groupIndex: number;
}

const isPdfProof = (photo: ReplacementRow["photos"][number]) => {
  const fileName = photo.originalName || photo.url;
  return fileName.split(/[?#]/)[0].toLowerCase().endsWith(".pdf");
};

const flattenData = (
  data: V1OrdersOrderIdReplacementClaimsGet200ResponseDataRecordsInner[],
): ReplacementRow[] => {
  return (
    data.flatMap((claim, groupIndex) => {
      const items = claim.items ?? [];
      const itemCount = claim.items?.length ?? 0;
      return items.map((item, index) => ({
        key: item.id!,
        claimId: claim!.id!,
        orderId: claim!.OrderId!,
        code: claim!.code!,
        type: claim!.type!,
        permissions: claim?.permissions ?? undefined,
        status: claim!.status!,
        requestedAt: claim!.createdAt!,
        reviewedAt: claim!.reviewedAt!,
        rejectReason: claim!.rejectReason!,
        itemId: item!.id!,
        claimReason: formatReplacementClaimReason(item.reasonCode),
        productName: item!.OrderItem?.snapProductName!,
        productCode: item!.OrderItem?.itemCode!,
        claimQty: item!.claimQty!,
        approvedQty: item!.approvedQty!,
        photos:
          item!.Photos?.map((photo) => ({
            url: photo!.url!,
            originalName: photo!.originalName!,
          })) ?? [],
        rowSpan: index === 0 ? itemCount : 0,
        groupIndex,
      }));
    }) ?? []
  );
};

const OrderReplacementClaim = ({ orderId }: { orderId: string }) => {
  const { has } = usePermission();
  const canApproval = has("order.replacement_claim.approve");
  const { data, isPending } = useQuery({
    ...queries.orders
      .detail(orderId)
      ._ctx.replacementClaims({ page: 1, pageSize: 100 }),
    enabled: Boolean(orderId),
  });

  const [modalDetailProof, setModalDetailProof] = useState<{
    open: boolean;
    photos: ReplacementRow["photos"];
    productName: string;
    productCode: string;
  }>({
    open: false,
    photos: [],
    productName: "",
    productCode: "",
  });

  function closeModal() {
    setModalDetailProof({
      open: false,
      photos: [],
      productName: "",
      productCode: "",
    });
  }
  if (data?.total === 0) return null;

  return (
    <div className="space-y-3 print:space-y-1">
      <h3 className="text-heading-5 text-neutral-90 font-bold print:text-heading-6">
        Replacement Order
      </h3>
      <Table
        loading={isPending}
        size="small"
        dataSource={flattenData(data?.data ?? [])}
        pagination={false}
        rowClassName={(record) =>
          record.groupIndex % 2 === 0 ? "bg-neutral-10!" : "bg-white!"
        }
        columns={[
          {
            title: "#",
            key: "rowNumber",
            render: (_value, _record, index) => index + 1,
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "REPLACEMENT ID",
            dataIndex: "code",
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "REPLACEMENT TYPE",
            dataIndex: "type",
            render: (type) => capitalize(type),
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "REPLACEMENT REQUEST DATE",
            dataIndex: "requestedAt",
            width: 150,
            render: (date) => (date ? dayjs(date).format("DD-MM-YYYY") : "-"),
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "ITEM NAME",
            dataIndex: "productName",
            render(value, record) {
              return (
                <div className="">
                  <div>{value}</div>
                  <div className="text-primary">{record.productCode}</div>
                </div>
              );
            },
          },
          {
            title: "CLAIM QUANTITY",
            dataIndex: "claimQty",
            render: (value) => `${formatNumber(value)}`,
          },
          {
            title: "APPROVED QUANTITY",
            dataIndex: "approvedQty",
            render: (value) => `${formatNumber(value)}`,
          },
          {
            title: "STATUS",
            dataIndex: "status",
            render: (status) =>
              status ? <DisplayReplacementOrderStatus status={status} /> : "-",
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "PROOF",
            dataIndex: "photos",
            render: (_value, record) => {
              return (
                <Button
                  type="link"
                  icon={<EyeIcon />}
                  size="small"
                  style={{
                    padding: 0,
                    minHeight: "auto",
                    height: "auto",
                    textDecoration: "underline",
                    fontWeight: 600,
                  }}
                  onClick={() =>
                    setModalDetailProof({
                      open: true,
                      photos: record.photos,
                      productName: record.productName,
                      productCode: record.productCode,
                    })
                  }
                >
                  Detail Proof
                </Button>
              );
            },
          },
          {
            title: "CLAIM REASON",
            dataIndex: "claimReason",
            width: 250,
            render: (value) => value || "-",
          },
          {
            title: "REPLACEMENT APPROVED DATE",
            dataIndex: "reviewedAt",
            width: 150,
            render: (date) => (date ? dayjs(date).format("DD-MM-YYYY") : "-"),
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          {
            title: "REJECT REASON",
            dataIndex: "rejectReason",
            render: (value) => value || "-",
            width: 250,
            onCell: (record) => ({
              rowSpan: record.rowSpan,
            }),
          },
          ...(canApproval
            ? ([
                {
                  title: "ACTIONS",
                  key: "actions",
                  align: "center",
                  render: (_, record) => (
                    <div className="flex gap-3 items-center justify-center">
                      <ActionsOrderReplacementApproval
                        orderId={String(record.orderId)}
                        replacementClaimId={String(record.claimId)}
                        permissions={record.permissions}
                      />
                    </div>
                  ),
                  onCell: (record) => ({
                    rowSpan: record.rowSpan,
                  }),
                },
              ] as ColumnType<ReplacementRow>[])
            : []),
        ]}
        scroll={{ x: 2000 }}
      />
      <Modal
        title="PROOF OF REPLACEMENT"
        open={modalDetailProof.open}
        onCancel={closeModal}
        footer={
          <Button
            block
            className="rounded-full!"
            variant="solid"
            color="default"
            onClick={closeModal}
          >
            Close
          </Button>
        }
      >
        <div className="border rounded-lg px-4 py-2 mb-4">
          <p className="text-body-1 font-medium text-neutral-90 mb-1">
            {modalDetailProof.productName}
          </p>
          <p className="text-body-2 font-bold text-primary">
            {modalDetailProof.productCode}
          </p>
        </div>
        <div>
          <div className="mb-2">
            <p className="text-subtitle-1 font-bold text-neutral-90">
              Proof of Replacement ({modalDetailProof.photos.length})
            </p>
            <p className="text-body-1 font-medium text-neutral-70">
              Click for preview
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {modalDetailProof.photos.map((photo) => {
              const isPdf = isPdfProof(photo);

              return (
                <div
                  key={photo.url}
                  className="aspect-square rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10"
                >
                  {isPdf ? (
                    <a
                      href={photo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={photo.originalName || "Open PDF"}
                      className="flex h-full w-full flex-col items-center justify-center gap-2 px-2 text-center hover:bg-neutral-20"
                    >
                      <FolderOpenIcon className="size-8 text-primary" />
                      <span className="w-full truncate text-body-2 font-medium text-neutral-90">
                        {photo.originalName || "PDF"}
                      </span>
                    </a>
                  ) : (
                    <ZoomImage
                      key={photo.url}
                      src={photo.url}
                      alt={photo.originalName || "Proof of replacement"}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default OrderReplacementClaim;

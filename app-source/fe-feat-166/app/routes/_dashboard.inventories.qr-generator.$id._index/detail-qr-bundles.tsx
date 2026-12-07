import { Alert, Button, Empty, Spin } from "antd";
import dayjs from "dayjs";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import ScanBarcodeIcon from "~/assets/scan-barcode-icon";
import Card from "~/components/card";
import BundleMilestone from "~/components/bundle-milestone";
import DisplayItemValue from "~/components/display-item-value";
import GeneratedBundleCard from "~/components/generated-bundle-card";
import Tag from "~/components/tag";
import { getBcProductionOrderCreateStatusColor } from "~/lib/bc-production-order-create-status";
import type {
  V1QrBatchesIdGet200ResponseData,
  V1QrBundlesGet200ResponseDataRecordsInner,
} from "~/sdk";

const DetailQRBundles = ({
  data,
  bundles,
  showQRBundles = true,
  isLoadingFetchingBundles = false,
  bundlesError = false,
  onRetryBundles,
}: {
  data?: V1QrBatchesIdGet200ResponseData;
  bundles?: Array<V1QrBundlesGet200ResponseDataRecordsInner>;
  showQRBundles?: boolean;
  isLoadingFetchingBundles?: boolean;
  bundlesError?: boolean;
  onRetryBundles?: () => void;
}) => {
  const hasBusinessCentralData = Boolean(
    data?.BcReleasedProdOrderLineId ||
      data?.bcProductionOrderCreateStatus ||
      data?.bcActualResourceCode ||
      data?.bcProdOrderDueDate ||
      data?.bcProdOrderEntryNo,
  );

  return (
    <div className="section py-12 space-y-8">
      <Card title="Bundle Details" separator icon={<BoxOutlineIcon />}>
        <div className="grid gap-y-5 gap-x-9 md:grid-cols-2 divide-y [&>div]:min-w-0 [&>div]:break-words">
          <DisplayItemValue label="BATCH ID" value={data?.batchCode ?? "-"} />
          <DisplayItemValue
            label="ITEM"
            value={`${data?.Item?.itemCode} - ${data?.Item?.ProductMaster?.name}`}
          />
          <DisplayItemValue
            label="LENGTH (mm)"
            value={data?.Item?.lengthMm ?? "-"}
          />
          <DisplayItemValue
            label="DIMENSIONS"
            value={data?.Item?.ProductMaster?.displaySpecification ?? "-"}
          />
          <DisplayItemValue
            label="TOTAL BUNDLES"
            value={data?.totalBundles?.toLocaleString() ?? "-"}
          />
          <DisplayItemValue
            label="TOTAL PIECES"
            value={data?.totalPieces?.toLocaleString() ?? "-"}
          />
          <DisplayItemValue
            label="VALID BUNDLES"
            value={data?.validBundles?.toLocaleString() ?? "-"}
          />
          <DisplayItemValue
            label="INVALID BUNDLES"
            value={data?.invalidBundles?.toLocaleString() ?? "-"}
          />
          <DisplayItemValue
            label="STOCK IN"
            value={<BundleMilestone progress={data?.stockIn} validBundles={data?.validBundles} />}
          />
          <DisplayItemValue
            label="STOCK OUT"
            value={<BundleMilestone progress={data?.stockOut} validBundles={data?.validBundles} />}
          />
          <DisplayItemValue
            label="CREATED BY"
            value={data?.CreatedByAccount?.fullName ?? "-"}
          />
          <DisplayItemValue
            label="CREATED AT"
            value={dayjs(data?.createdAt).format("DD/MM/YYYY HH:mm:ss A")}
          />
        </div>
      </Card>
      {hasBusinessCentralData && (
        <Card title="Business Central" separator icon={<BoxOutlineIcon />}>
          <div className="grid gap-y-5 gap-x-9 md:grid-cols-2 divide-y">
            <DisplayItemValue
              label="BC CREATE STATUS"
              value={
                data?.bcProductionOrderCreateStatusLabel ? (
                  <Tag
                    color={getBcProductionOrderCreateStatusColor(
                      data.bcProductionOrderCreateStatus,
                    )}
                  >
                    {data.bcProductionOrderCreateStatusLabel}
                  </Tag>
                ) : (
                  "-"
                )
              }
            />
            <DisplayItemValue
              label="BC ENTRY NO."
              value={data?.bcProdOrderEntryNo ?? "-"}
            />
            <DisplayItemValue
              label="BC DUE DATE"
              value={
                data?.bcProdOrderDueDate
                  ? dayjs(data.bcProdOrderDueDate).format("YYYY-MM-DD")
                  : "-"
              }
            />
            <DisplayItemValue
              label="BC LOCATION"
              value={data?.bcProdOrderLocationCode ?? "-"}
            />
            <DisplayItemValue
              label="BC PRODUCTION ORDER"
              value={data?.bcProdOrderNo ?? "-"}
            />
            <DisplayItemValue
              label="BC PROD. LINE"
              value={data?.bcProdOrderLineNo ?? "-"}
            />
            <DisplayItemValue
              label="BC ITEM NO."
              value={data?.bcItemNo ?? "-"}
            />
            <DisplayItemValue
              label="BC UOM"
              value={data?.bcUom ?? "-"}
            />
            <DisplayItemValue
              label="BC 2ND UOM"
              value={data?.bcUom2nd ?? "-"}
            />
            <DisplayItemValue
              label="BC DESCRIPTION"
              value={data?.bcItemDescription ?? "-"}
            />
            <DisplayItemValue
              label="BC ACTUAL RESOURCE CODE"
              value={
                data?.bcActualResourceName
                  ? `${data.bcActualResourceCode} - ${data.bcActualResourceName}`
                  : (data?.bcActualResourceCode ?? "-")
              }
            />
            {data?.bcProductionOrderCreateError && (
              <DisplayItemValue
                label="BC ERROR"
                value={data.bcProductionOrderCreateError}
                className="md:col-span-2"
              />
            )}
          </div>
        </Card>
      )}
      {showQRBundles && (
        <Spin spinning={isLoadingFetchingBundles}>
          <Card title="Bundle QR Codes" separator icon={<ScanBarcodeIcon />}>
            <div className="max-h-[650px] overflow-y-auto">
              {bundlesError ? (
                <Alert
                  type="error"
                  showIcon
                  message="Unable to load bundle QR codes."
                  action={<Button loading={isLoadingFetchingBundles} onClick={onRetryBundles}>Retry</Button>}
                />
              ) : bundles && bundles?.length > 0 ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  {bundles?.map((bundle, index) => (
                    <GeneratedBundleCard
                      key={bundle.id ?? index}
                      bundle={bundle}
                    />
                  ))}
                </div>
              ) : (
                <Empty
                  image="/empty.svg"
                  description={
                    <span className="text-subtitle-2 font-bold text-neutral-60">
                      No Data
                    </span>
                  }
                  styles={{ image: { height: 172, marginBottom: 24 } }}
                  className="flex flex-col items-center justify-center py-4"
                />
              )}
            </div>
          </Card>
        </Spin>
      )}
    </div>
  );
};

export default DetailQRBundles;

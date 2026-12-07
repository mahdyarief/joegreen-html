import ScanBarcodeIcon from "~/assets/scan-barcode-icon";
import Tag, { type TagColor } from "~/components/tag";
import dayjs from "~/lib/dayjs";
import { capitalize, formatNumber } from "~/lib/utils";
import type { V1QrBundlesGet200ResponseDataRecordsInner } from "~/sdk";

const statusColor = (
  status?: V1QrBundlesGet200ResponseDataRecordsInner["status"],
): TagColor => {
  if (status === "QR_GENERATED") return "blue";
  if (status === "IN_STOCK") return "lime";
  if (status === "STOCK_OUT") return "default";
  if (status === "INVALID") return "default";
  return "default";
};

const GeneratedBundleCard = ({
  bundle,
}: {
  bundle: Partial<V1QrBundlesGet200ResponseDataRecordsInner>;
}) => (
  <div className="grid gap-3 rounded-lg border border-neutral-30 bg-white p-4 grid-cols-[100px_minmax(0,1fr)]">
    {bundle.File?.url ? (
      <img
        src={bundle.File.url}
        alt={bundle.bundleCode ?? "Generated QR bundle"}
        className="w-full h-full object-contain"
      />
    ) : (
      <div className="flex size-[100px] flex-col items-center justify-center bg-neutral-20 text-sm text-center font-medium text-neutral-50">
        <ScanBarcodeIcon className="mb-2 size-8" />
        Pending
      </div>
    )}

    <div className="flex min-w-0 flex-col">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0 break-all text-subtitle-2 font-bold text-neutral-90">
          {bundle.bundleCode ?? "-"}
        </div>
        <Tag
          color={statusColor(bundle.status)}
          className="shrink-0 text-body-2"
        >
          {bundle.status === "QR_GENERATED"
            ? "QR Generated"
            : capitalize(bundle.status ?? "") || "Pending"}
        </Tag>
      </div>
      <div className="text-body-1 text-neutral-50">
        {bundle?.createdAt
          ? dayjs(bundle.createdAt).format("DD MMM YYYY")
          : "-"}
      </div>
      <div className="mt-auto text-body-1 font-bold uppercase text-neutral-90">
        PCS: {formatNumber(bundle.piecesCount ?? 0)}
      </div>
    </div>
  </div>
);

export default GeneratedBundleCard;

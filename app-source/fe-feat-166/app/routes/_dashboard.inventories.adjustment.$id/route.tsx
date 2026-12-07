import { useQuery } from "@tanstack/react-query";
import { Empty, Spin } from "antd";
import type { ReactNode } from "react";
import { href, useParams } from "react-router";
import ArrowRight2Icon from "~/assets/arrow-right-2-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import CalendarIcon from "~/assets/calendar-icon";
import HashtagIcon from "~/assets/hashtag-icon";
import NoDataIllustration from "~/assets/no-data-illustration";
import ScanBarcodeIcon from "~/assets/scan-barcode-icon";
import UserSquareIcon from "~/assets/user-square-icon";
import Breadcrumb from "~/components/breadcrumb";
import Card from "~/components/card";
import GeneratedBundleCard from "~/components/generated-bundle-card";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import dayjs from "~/lib/dayjs";
import { withPermission } from "~/lib/permission";
import { formatNumber } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1AdjustmentsIdGet200ResponseData,
  V1AdjustmentsIdGet200ResponseDataGeneratedBundlesInner,
  V1AdjustmentsIdGet200ResponseDataGroupsInner,
  V1AdjustmentsIdGet200ResponseDataGroupsInnerResultConfigsInner,
  V1AdjustmentsIdGet200ResponseDataGroupsInnerSourceBundlesInner,
  V1QrBundlesGet200ResponseDataRecordsInner,
} from "~/sdk";

const formatPieces = (value?: number) => `${formatNumber(value)} pcs`;

const formatAdjustmentDate = (value?: string) =>
  value ? dayjs(value).format("MMM DD, YYYY, hh.mm A") : "-";

const getItemDescription = (
  group: V1AdjustmentsIdGet200ResponseDataGroupsInner,
) => {
  const values = [
    group.sourceItem?.displaySpecification,
    group.sourceItem?.name,
  ].filter(Boolean);

  return values.length > 0 ? values.join(" ") : "-";
};

const getLengthSummary = (
  group: V1AdjustmentsIdGet200ResponseDataGroupsInner,
) => {
  const source = formatNumber(group.summary?.sourceTotalLengthMm);
  const result = formatNumber(group.summary?.resultUsedLengthMm);
  const offcut = group.summary?.offcutLengthMm ?? 0;
  const offcutLabel = offcut > 0 ? ` (${formatNumber(offcut)} mm off-cut)` : "";

  return `${source} / ${result} mm${offcutLabel}`;
};

const DetailCard = ({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}) => (
  <div className="min-w-0 rounded-lg border border-neutral-30 bg-white px-5 py-4">
    <div className="mb-1 flex items-center gap-2 text-subtitle-2 uppercase text-neutral-70">
      {icon}
      <span>{label}</span>
    </div>
    <div className="min-w-0 [overflow-wrap:anywhere] text-subtitle-1 font-bold text-neutral-90">
      {value}
    </div>
  </div>
);

const GroupHeader = ({
  group,
}: {
  group: V1AdjustmentsIdGet200ResponseDataGroupsInner;
}) => (
  <div className="rounded-lg border border-neutral-30 bg-white p-4">
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-neutral-10 text-neutral-90">
          <BoxOutlineIcon className="size-7" />
        </div>
        <div className="min-w-0">
          <div className="break-all text-subtitle-1 font-bold text-neutral-90">
            {group.sourceItem?.itemCode ?? "-"}
          </div>
          <div className="text-subtitle-2 font-semibold text-neutral-50">
            {getItemDescription(group)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-[auto_24px_auto_1px_auto] sm:items-center">
        <SummaryMetric
          label="Before"
          value={formatPieces(group.summary?.sourceTotalPieces)}
        />
        <div className="hidden justify-center text-neutral-90 sm:flex">
          <ArrowRight2Icon className="size-5" />
        </div>
        <SummaryMetric
          label="After"
          value={formatPieces(group.summary?.resultTotalPieces)}
        />
        <div className="hidden h-7 w-px bg-neutral-30 sm:block" />
        <SummaryMetric label="Length" value={getLengthSummary(group)} />
      </div>
    </div>
  </div>
);

const SummaryMetric = ({ label, value }: { label: string; value: string }) => (
  <div>
    <div className="text-subtitle-2 uppercase text-neutral-70">{label}</div>
    <div className="text-subtitle-1 font-bold text-neutral-90">{value}</div>
  </div>
);

const SourceBundleCard = ({
  bundle,
  sourceLengthMm,
}: {
  bundle: V1AdjustmentsIdGet200ResponseDataGroupsInnerSourceBundlesInner;
  sourceLengthMm?: number;
}) => (
  <div className="rounded-lg border border-neutral-30 bg-white p-4">
    <div className="flex items-start justify-between gap-1.5">
      <div className="flex min-w-0 items-start gap-1">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-10 text-neutral-90">
          <BoxOutlineIcon className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="break-all text-body-1 font-bold text-neutral-90">
            {bundle.batchCode ?? bundle.bundleCode ?? "-"}
          </div>
          <div className="text-body-1 text-neutral-50">
            Length {formatNumber(sourceLengthMm, { unit: "mm" })}
            <span className="mx-1.5 text-neutral-40">&bull;</span>
            {formatNumber(bundle.totalLengthMm, { unit: "mm" })}
          </div>
        </div>
      </div>
      <div className="shrink-0 text-body-1 text-neutral-50">
        <span className="font-bold text-neutral-90">
          {formatNumber(bundle.piecesCount)}
        </span>{" "}
        pcs
      </div>
    </div>
  </div>
);

const ResultConfigCard = ({
  config,
  sourceLengthMm,
}: {
  config: V1AdjustmentsIdGet200ResponseDataGroupsInnerResultConfigsInner;
  sourceLengthMm?: number;
}) => {
  const isNewLength = Boolean(
    config.lengthMm && config.lengthMm !== sourceLengthMm,
  );

  return (
    <div className="rounded-lg border border-neutral-30 bg-white p-3">
      <div className="">
        <div className="flex justify-between gap-3 items-baseline">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="break-all text-body-1 font-bold text-neutral-90">
                {config.itemCode ?? "-"}
              </div>
              {isNewLength ? (
                <span className="rounded-full bg-[#EBF0FA] px-2.5 py-px text-caption font-medium text-[#2264E5]">
                  New Length
                </span>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-body-1 font-semibold text-neutral-90">
            {formatNumber(config.qty)}x{formatNumber(config.piecesCount)}=
            {formatNumber(config.totalPieces, { unit: "pcs" })}
          </div>
        </div>
      </div>
      <div className="flex gap-1 justify-between items-start">
        <div className="text-body-1 text-neutral-50 whitespace-nowrap">
          Length {formatNumber(config.lengthMm, { unit: "mm" })}
          <span className="mx-1.5 text-neutral-40">&bull;</span>
          {formatNumber(config.totalLengthMm, { unit: "mm" })}
        </div>
        {config.bundles && config.bundles.length > 0 ? (
          <div className="flex flex-wrap justify-end gap-2">
            {config.bundles.map((bundle, index) => (
              <span
                key={bundle.id ?? index}
                className="rounded border border-neutral-30 bg-white px-2 py-1 text-body-2 font-bold text-primary"
              >
                {bundle.bundleCode ?? "-"}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};

const BundleConfiguration = ({
  group,
}: {
  group: V1AdjustmentsIdGet200ResponseDataGroupsInner;
}) => (
  <div className="overflow-hidden rounded-lg border border-neutral-30">
    <div className="grid gap-4 bg-primary text-body-1 font-semibold uppercase text-white lg:grid-cols-[318px_36px_minmax(0,1fr)]">
      <div className="px-4 py-3">Source Bundle (QR Code)</div>
      <div className="hidden lg:block" />
      <div className="px-4 py-3">New Bundle Configuration</div>
    </div>
    <div className="grid gap-4 p-4 lg:grid-cols-[318px_36px_minmax(0,1fr)]">
      <div className="space-y-3">
        {group.sourceBundles && group.sourceBundles.length > 0 ? (
          group.sourceBundles.map((bundle, index) => (
            <SourceBundleCard
              key={bundle.QrBundleId ?? bundle.rowId ?? index}
              bundle={bundle}
              sourceLengthMm={group.sourceItem?.lengthMm}
            />
          ))
        ) : (
          <Empty
            image={<NoDataIllustration />}
            description="No source bundles"
            styles={{
              image: { height: 100, marginBottom: 0 },
            }}
          />
        )}
      </div>

      <div className="hidden items-center justify-center lg:flex">
        <div className="flex size-9 items-center justify-center rounded-full bg-primary text-white">
          <ArrowRight2Icon className="size-5" />
        </div>
      </div>

      <div className="space-y-3">
        {group.resultConfigs && group.resultConfigs.length > 0 ? (
          group.resultConfigs.map((config, index) => (
            <ResultConfigCard
              key={config.resultBatchId ?? index}
              config={config}
              sourceLengthMm={group.sourceItem?.lengthMm}
            />
          ))
        ) : (
          <div className="rounded-lg border border-dashed border-neutral-30 bg-white p-4">
            <Empty
              image={<NoDataIllustration />}
              description={
                <span className="text-subtitle-2 font-semibold text-neutral-60">
                  No new bundles configured.
                </span>
              }
              styles={{
                image: { height: 100, marginBottom: 0 },
              }}
              className="flex flex-col items-center justify-center py-4"
            />
          </div>
        )}
      </div>
    </div>
  </div>
);

const ItemGroupSection = ({
  groups,
}: {
  groups?: V1AdjustmentsIdGet200ResponseDataGroupsInner[];
}) => (
  <Card title="Item Group" icon={<HashtagIcon className="size-5" />} separator>
    {groups && groups.length > 0 ? (
      <div className="space-y-5 divide-y">
        {groups.map((group, index) => (
          <div
            key={group.id ?? group.groupNo ?? index}
            className="space-y-3 last:pb-0 pb-5"
          >
            <GroupHeader group={group} />
            <BundleConfiguration group={group} />
          </div>
        ))}
      </div>
    ) : (
      <Empty
        image={<NoDataIllustration />}
        description={
          <span className="text-subtitle-2 font-semibold text-neutral-60">
            No item groups
          </span>
        }
        styles={{
          image: { height: 100, marginBottom: 0 },
        }}
        className="flex flex-col items-center justify-center py-4"
      />
    )}
  </Card>
);

const GeneratedQrSection = ({
  bundles,
}: {
  bundles?: V1AdjustmentsIdGet200ResponseDataGeneratedBundlesInner[];
}) => (
  <Card
    title="Generate Bundle QR Code"
    icon={<ScanBarcodeIcon className="size-5" />}
    separator
  >
    {bundles && bundles.length > 0 ? (
      <div className="grid gap-4 lg:grid-cols-2">
        {bundles.map((bundle, index) => (
          <GeneratedBundleCard
            key={bundle.id ?? index}
            bundle={
              bundle as unknown as V1QrBundlesGet200ResponseDataRecordsInner
            }
          />
        ))}
      </div>
    ) : (
      <Empty
        image={<NoDataIllustration />}
        description={
          <span className="text-subtitle-2 font-semibold text-neutral-60">
            No generated QR bundles
          </span>
        }
        styles={{
          image: { height: 100, marginBottom: 0 },
        }}
        className="flex flex-col items-center justify-center py-4"
      />
    )}
  </Card>
);

const AdjustmentDetailV2 = ({
  data,
}: {
  data: V1AdjustmentsIdGet200ResponseData;
}) => (
  <div className="space-y-6!">
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <DetailCard
        icon={<CalendarIcon className="size-5" />}
        label="Adjustment Date"
        value={formatAdjustmentDate(data.createdAt)}
      />
      <DetailCard
        icon={<BoxOutlineIcon className="size-5" />}
        label="Total Bundle"
        value={
          <>
            {formatNumber(data.summary?.sourceBundleCount)}
            <ArrowRight2Icon className="mx-2 inline size-6 text-neutral-80" />
            {formatNumber(data.summary?.resultBundleCount)} Bundle
          </>
        }
      />
      <DetailCard
        icon={<UserSquareIcon className="size-5" />}
        label="Created By"
        value={data.CreatedByAccount?.fullName || "-"}
      />
    </div>
    <ItemGroupSection groups={data.groups} />
    <GeneratedQrSection bundles={data.generatedBundles} />
  </div>
);

const AdjustmentDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const { data, isPending } = useQuery({
    ...queries.adjustments.detail(id ?? ""),
    enabled: Boolean(id),
  });

  return (
    <>
      <Meta title={`${data?.code ?? ""}`} />
      <PageTitle title={`${data?.code ?? ""}`} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "INVENTORY", href: href("/") },
          {
            title: "ADJUSTMENT",
            href: href("/inventories/adjustment"),
          },
          {
            title: `${data?.code ?? ""}`,
          },
        ]}
      />
      <div className="section py-6">
        {isPending ? (
          <div className="flex items-center justify-center py-20">
            <Spin />
          </div>
        ) : !data ? (
          <Empty
            image={<NoDataIllustration />}
            styles={{
              image: { height: 100, marginBottom: 0 },
            }}
          />
        ) : (
          <AdjustmentDetailV2 data={data} />
        )}
      </div>
    </>
  );
};

export default withPermission(AdjustmentDetailPage, "inventory.repacking.read");

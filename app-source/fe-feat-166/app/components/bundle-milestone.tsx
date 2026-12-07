import Tag, { type TagColor } from "~/components/tag";
import type { QrBatchProgress } from "~/sdk";

const colors: Record<QrBatchProgress["status"], TagColor> = {
  NOT_STARTED: "default",
  PARTIAL: "orange",
  FULL: "green",
  NOT_APPLICABLE: "default",
};

export default function BundleMilestone({
  progress,
  validBundles,
}: {
  progress?: QrBatchProgress;
  validBundles?: number;
}) {
  if (!progress || validBundles === undefined) return <span>-</span>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag color={colors[progress.status]} className="whitespace-nowrap text-body-1">
        {progress.statusLabel}
      </Tag>
      <span className="whitespace-nowrap text-body-1 tabular-nums">
        {progress.status === "NOT_APPLICABLE"
          ? "0 valid bundles"
          : `${progress.bundles.toLocaleString()}/${validBundles.toLocaleString()} bundles`}
      </span>
    </div>
  );
}

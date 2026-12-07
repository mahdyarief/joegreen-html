import {
  Alert,
  Button,
  ConfigProvider,
  Divider,
  Empty,
  Form,
  InputNumber,
} from "antd";
import AddIcon from "~/assets/add-icon";
import ArrowRight2Icon from "~/assets/arrow-right-2-icon";
import BoxOutlineIcon from "~/assets/box-outline-icon";
import DeleteIcon from "~/assets/delete-icon";
import NoDataIllustration from "~/assets/no-data-illustration";
import RulerIcon from "~/assets/ruler-icon";
import { cn, formatNumber, generateItemCode } from "~/lib/utils";
import type { V1QrBundleCodeGet200ResponseData } from "~/sdk";
import { calculateAdjustmentGroupPreview } from "./adjustment-payload";

export type AdjustmentSourceBundleGroup = {
  key: string;
  ProductMasterId: string;
  sourceItemId: string;
  sourceItemCode: string;
  sourceLengthMm: number;
  productName?: string;
  displaySpecification?: string | null;
  sourceBundles: V1QrBundleCodeGet200ResponseData[];
};

type ResultBundleField = {
  qty?: number;
  piecesCount?: number;
};

type ResultRowField = {
  lengthMm?: number;
  bundles?: ResultBundleField[];
};

type Props = {
  groups: AdjustmentSourceBundleGroup[];
};

export const ADJUSTMENT_ALLOCATION_ERROR =
  "Result lengths cannot be allocated from the selected source panels";

const getResultPieces = (result?: ResultRowField) => {
  return (result?.bundles ?? []).reduce(
    (sum, bundle) => sum + (bundle.qty ?? 0) * (bundle.piecesCount ?? 0),
    0,
  );
};

const getResultPieceLengths = (results?: ResultRowField[]) => {
  return (results ?? []).flatMap((result) => {
    const lengthMm = result.lengthMm ?? 0;
    if (lengthMm <= 0) return [];

    return (result.bundles ?? []).flatMap((bundle) => {
      const totalPieces = (bundle.qty ?? 0) * (bundle.piecesCount ?? 0);
      if (totalPieces <= 0) return [];

      return Array.from({ length: totalPieces }, () => lengthMm);
    });
  });
};

export const canAllocateResultLengthsToSourcePanels = (
  sourceLengthMm: number,
  sourcePiecesCount: number,
  results?: ResultRowField[],
) => {
  const resultPieceLengths = getResultPieceLengths(results).sort(
    (a, b) => b - a,
  );

  if (resultPieceLengths.length === 0) return true;
  if (sourceLengthMm <= 0 || sourcePiecesCount <= 0) return false;
  if (resultPieceLengths.some((lengthMm) => lengthMm > sourceLengthMm)) {
    return false;
  }

  const resultTotalLengthMm = resultPieceLengths.reduce(
    (sum, lengthMm) => sum + lengthMm,
    0,
  );
  if (resultTotalLengthMm > sourceLengthMm * sourcePiecesCount) return false;

  const remainingSourceLengths = Array.from(
    { length: sourcePiecesCount },
    () => sourceLengthMm,
  );

  const placeResultPiece = (pieceIndex: number): boolean => {
    if (pieceIndex >= resultPieceLengths.length) return true;

    const resultLengthMm = resultPieceLengths[pieceIndex];
    const attemptedRemainingLengths = new Set<number>();

    for (
      let sourceIndex = 0;
      sourceIndex < remainingSourceLengths.length;
      sourceIndex += 1
    ) {
      const remainingLength = remainingSourceLengths[sourceIndex];
      if (
        remainingLength < resultLengthMm ||
        attemptedRemainingLengths.has(remainingLength)
      ) {
        continue;
      }

      attemptedRemainingLengths.add(remainingLength);
      remainingSourceLengths[sourceIndex] -= resultLengthMm;

      if (placeResultPiece(pieceIndex + 1)) return true;

      remainingSourceLengths[sourceIndex] += resultLengthMm;

      if (remainingLength === sourceLengthMm) break;
    }

    return false;
  };

  return placeResultPiece(0);
};

const getResultItemCode = (
  sourceItemCode: string,
  _sourceLengthMm: number,
  resultLengthMm?: number,
) => {
  if (!resultLengthMm) return sourceItemCode;

  // const sourceLength = String(_sourceLengthMm).padStart(4, "0");
  // const resultLength = String(resultLengthMm).padStart(4, "0");

  // if (sourceItemCode.includes(sourceLength)) {
  //   return sourceItemCode.replace(sourceLength, resultLength);
  // }

  return generateItemCode(sourceItemCode, resultLengthMm);
};

const AdjustmentConfigurationStep = ({ groups }: Props) => {
  return (
    <ConfigProvider
      theme={{
        token: {
          controlHeight: 36,
        },
        components: {
          InputNumber: {
            paddingInline: 12,
          },
        },
      }}
    >
      <div className="overflow-hidden rounded-2xl border border-neutral-30 bg-neutral-10">
        <div className="grid gap-5 bg-primary text-white lg:grid-cols-[318px_52px_minmax(0,1fr)]">
          <div className="px-6 py-3 text-body-1 font-black uppercase">
            Before - Source Bundle (QR Code)
          </div>
          <div className="hidden lg:block" />
          <div className="px-6 py-3 text-body-1 font-black uppercase">
            After - New Bundle Configuration
          </div>
        </div>

        <div className="divide-y divide-neutral-30">
          {groups.map((group, groupIndex) => {
            const sourceTotalPieces = group.sourceBundles.reduce(
              (sum, bundle) => sum + (bundle.piecesCount ?? 0),
              0,
            );

            return (
              <section
                key={group.key}
                className="grid gap-5 bg-neutral-10 p-4 lg:grid-cols-[318px_52px_minmax(0,1fr)]"
              >
                <div className="rounded-lg border border-neutral-30 bg-white p-3 space-y-2!">
                  <div className="flex items-center gap-2">
                    <div className="text-body-1 font-black text-neutral-90">
                      #{String(groupIndex + 1).padStart(2, "0")}
                    </div>
                    <span className="rounded-full border border-[#E7E7E7] bg-[#E1FCEF40] px-2.5 py-1 text-body-2 font-bold text-[#02BD9D]">
                      {formatNumber(group.sourceBundles.length)} Bundle
                    </span>
                  </div>
                  <div>
                    <div className="text-body-1 font-medium uppercase text-neutral-60">
                      Item Code
                    </div>
                    <div className="break-all text-subtitle-2 font-bold text-neutral-90">
                      {group.sourceItemCode}
                    </div>
                    <div className="text-body-1 text-neutral-50">
                      {group.displaySpecification ?? "-"}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-body-1 font-medium uppercase text-neutral-60">
                        Length
                      </div>
                      <div className="text-subtitle-2 font-bold text-neutral-90">
                        {formatNumber(group.sourceLengthMm)}{" "}
                        <span className="text-body-1 font-normal text-neutral-50">
                          mm
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-body-1 font-medium uppercase text-neutral-60">
                        Total Quantity
                      </div>
                      <div className="text-subtitle-2 font-bold text-neutral-90">
                        {formatNumber(sourceTotalPieces)}{" "}
                        <span className="text-body-1 font-normal text-neutral-50">
                          pcs
                        </span>
                      </div>
                    </div>
                  </div>
                  <Divider
                    style={{ marginBottom: "auto", marginTop: "auto" }}
                  />
                  <div>
                    <div className="mb-1 text-body-1 font-medium uppercase text-neutral-60">
                      Source Bundle
                    </div>
                    <div className="space-y-2">
                      {group.sourceBundles.map((bundle) => (
                        <div
                          key={bundle.id ?? bundle.Batch?.batchCode}
                          className="flex items-center justify-between gap-1 rounded-lg border border-neutral-30 bg-white p-2"
                        >
                          <div className="flex min-w-0 items-center gap-1">
                            <BoxOutlineIcon className="size-5 shrink-0 text-neutral-90" />
                            <span className="truncate text-body-1 font-bold text-neutral-90">
                              {bundle.Batch?.batchCode}
                            </span>
                          </div>
                          <div className="shrink-0 text-body-1 text-neutral-50">
                            <span className="font-bold text-neutral-90">
                              {formatNumber(bundle.piecesCount ?? 0)}
                            </span>{" "}
                            pcs
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="hidden items-center justify-center lg:flex">
                  <div className="flex size-9 items-center justify-center rounded-full bg-primary text-white">
                    <ArrowRight2Icon className="size-5" />
                  </div>
                </div>
                <Form.List
                  name={["groups", groupIndex, "results"]}
                  rules={[
                    {
                      validator: async (_rule, results?: ResultRowField[]) => {
                        if (
                          canAllocateResultLengthsToSourcePanels(
                            group.sourceLengthMm,
                            sourceTotalPieces,
                            results,
                          )
                        ) {
                          return;
                        }

                        throw new Error(ADJUSTMENT_ALLOCATION_ERROR);
                      },
                    },
                  ]}
                >
                  {(resultFields, { add: addResult, remove: removeResult }) => (
                    <div className="flex min-w-0 flex-col gap-3">
                      {resultFields.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-neutral-30 bg-white">
                          <Empty
                            image={<NoDataIllustration />}
                            description={
                              <span className="text-subtitle-2 font-semibold text-neutral-60">
                                No new bundles configured. This source group
                                will be crushing-only.
                              </span>
                            }
                            styles={{
                              image: { height: 100, marginBottom: 0 },
                            }}
                            className="flex flex-col items-center justify-center py-4"
                          />
                        </div>
                      ) : (
                        resultFields.map((resultField, resultIndex) => (
                          <Form.Item key={resultField.key} noStyle shouldUpdate>
                            {({ getFieldValue }) => {
                              const result = getFieldValue([
                                "groups",
                                groupIndex,
                                "results",
                                resultField.name,
                              ]) as ResultRowField | undefined;
                              const resultLengthMm = result?.lengthMm;
                              const isNewLength =
                                Boolean(resultLengthMm) &&
                                resultLengthMm !== group.sourceLengthMm;

                              return (
                                <div className="rounded-lg border border-neutral-30 bg-white p-3">
                                  <div className="grid gap-3 xl:grid-cols-[1fr_90px_90px_90px_36px]">
                                    <div className="flex min-w-0 items-start gap-4">
                                      <div className="flex size-6 shrink-0 items-center justify-center rounded-full border border-neutral-30 text-body-1 font-medium text-neutral-90">
                                        {resultIndex + 1}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 text-body-1 font-medium uppercase text-neutral-50">
                                          <span>Item Code</span>
                                          {isNewLength ? (
                                            <span className="rounded-full bg-[#EBF0FA] px-2.5 py-px text-caption font-medium normal-case text-[#2264E5]">
                                              New Length
                                            </span>
                                          ) : null}
                                        </div>
                                        <div className="break-all text-subtitle-2 font-bold text-neutral-90">
                                          {getResultItemCode(
                                            group.sourceItemCode,
                                            group.sourceLengthMm,
                                            resultLengthMm,
                                          )}
                                        </div>
                                        <div className="text-body-1 font-medium text-neutral-50">
                                          Total :{" "}
                                          <span className="font-bold text-neutral-90">
                                            {formatNumber(
                                              getResultPieces(result),
                                            )}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div>
                                      <div className="text-body-1 mb-px font-medium uppercase text-neutral-60">
                                        Length(mm)
                                      </div>
                                      <Form.Item
                                        name={[resultField.name, "lengthMm"]}
                                        rules={[
                                          {
                                            required: true,
                                            message: "Required",
                                          },
                                          {
                                            type: "number",
                                            min: 1,
                                            message: "Minimum 1",
                                          },
                                          {
                                            type: "number",
                                            max: group.sourceLengthMm,
                                            message:
                                              "Result length cannot be greater than source length",
                                          },
                                        ]}
                                        style={{ marginBottom: 0 }}
                                      >
                                        <InputNumber
                                          className="w-full"
                                          controls={false}
                                          min={1}
                                          precision={0}
                                          placeholder="Length"
                                        />
                                      </Form.Item>
                                    </div>

                                    <div>
                                      <div className="text-body-1 mb-px font-medium uppercase text-neutral-60">
                                        # Bundles
                                      </div>
                                      <Form.Item
                                        name={[
                                          resultField.name,
                                          "bundles",
                                          0,
                                          "qty",
                                        ]}
                                        rules={[
                                          {
                                            required: true,
                                            message: "Required",
                                          },
                                          {
                                            type: "number",
                                            min: 1,
                                            message: "Minimum 1",
                                          },
                                        ]}
                                        style={{ marginBottom: 0 }}
                                      >
                                        <InputNumber
                                          className="w-full"
                                          controls={false}
                                          min={1}
                                          precision={0}
                                          placeholder="Bundles"
                                        />
                                      </Form.Item>
                                    </div>

                                    <div>
                                      <div className="text-body-1 mb-px font-medium uppercase text-neutral-60">
                                        Pcs/Bundle
                                      </div>
                                      <Form.Item
                                        name={[
                                          resultField.name,
                                          "bundles",
                                          0,
                                          "piecesCount",
                                        ]}
                                        rules={[
                                          {
                                            required: true,
                                            message: "Required",
                                          },
                                          {
                                            type: "number",
                                            min: 1,
                                            message: "Minimum 1",
                                          },
                                        ]}
                                        style={{ marginBottom: 0 }}
                                      >
                                        <InputNumber
                                          className="w-full"
                                          controls={false}
                                          min={1}
                                          precision={0}
                                          placeholder="Pcs"
                                        />
                                      </Form.Item>
                                    </div>

                                    <div className="flex items-end">
                                      <Button
                                        title="Delete New Bundle"
                                        style={{
                                          height: 36,
                                          width: 36,
                                          paddingInline: 0,
                                          marginBottom: 8,
                                        }}
                                        onClick={() =>
                                          removeResult(resultField.name)
                                        }
                                        variant="outlined"
                                        danger
                                        icon={
                                          <DeleteIcon className="size-4 text-neutral-80" />
                                        }
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            }}
                          </Form.Item>
                        ))
                      )}

                      <div className="flex justify-end">
                        <Button
                          type="link"
                          className="px-0! text-primary! h-auto! min-h-0!"
                          icon={<AddIcon className="size-5" />}
                          onClick={() =>
                            addResult({
                              bundles: [{ qty: 1, piecesCount: 1 }],
                            })
                          }
                        >
                          Add New Bundle
                        </Button>
                      </div>

                      <Form.Item noStyle shouldUpdate>
                        {({ getFieldValue }) => {
                          const preview = calculateAdjustmentGroupPreview(
                            group.sourceLengthMm,
                            group.sourceBundles,
                            getFieldValue(["groups", groupIndex, "results"]) as
                            | ResultRowField[]
                            | undefined,
                          );
                          const results = getFieldValue([
                            "groups",
                            groupIndex,
                            "results",
                          ]) as ResultRowField[] | undefined;
                          const hasAllocationError =
                            !canAllocateResultLengthsToSourcePanels(
                              group.sourceLengthMm,
                              sourceTotalPieces,
                              results,
                            );
                          const hasLengthError = preview.offcutLengthMm < 0;
                          const hasPreviewError =
                            hasLengthError || hasAllocationError;

                          return (
                            <>
                              {hasLengthError ? (
                                <Alert
                                  type="warning"
                                  showIcon
                                  message="Result length exceeds source total length"
                                />
                              ) : null}
                              {!hasLengthError && hasAllocationError ? (
                                <Alert
                                  type="warning"
                                  showIcon
                                  message={ADJUSTMENT_ALLOCATION_ERROR}
                                />
                              ) : null}
                              <div
                                className={cn(
                                  "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-subtitle-2 font-bold",
                                  hasPreviewError
                                    ? "border-destructive bg-[#fff4f4] text-destructive"
                                    : "border-primary bg-green-50 text-neutral-90",
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-green-100 text-primary">
                                    <RulerIcon className="size-5" />
                                  </span>
                                  <span>
                                    Total Length{" "}
                                    {formatNumber(preview.resultUsedLengthMm, {
                                      unit: "mm",
                                    })}{" "}
                                    /{" "}
                                    {formatNumber(preview.sourceTotalLengthMm, {
                                      unit: "mm",
                                    })}
                                  </span>
                                </div>
                                <div>
                                  {formatNumber(preview.offcutLengthMm, {
                                    unit: "mm",
                                  })}{" "}
                                  waste/off-cut
                                </div>
                              </div>
                            </>
                          );
                        }}
                      </Form.Item>
                    </div>
                  )}
                </Form.List>
              </section>
            );
          })}
        </div>
      </div>
    </ConfigProvider>
  );
};

export default AdjustmentConfigurationStep;

import { V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum } from "~/sdk";

type ReasonOption = {
  value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum;
  label: string;
};

export const replacementClaimReasonOptions: Record<
  "PANEL" | "ACCESSORY",
  ReasonOption[]
> = {
  PANEL: [
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.CrackBrokenPanel,
      label: "Crack / Broken Panel",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.SurfaceFlatness,
      label: "Surface Flatness",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.ChippedEdges,
      label: "Chipped Edges",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.PorousSurface,
      label: "Porous Surface",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.StainedSurface,
      label: "Stained Surface",
    },
  ],
  ACCESSORY: [
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.TooCoarse,
      label: "Too Coarse",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.NotSticky,
      label: "Not Sticky",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.SlowSetting,
      label: "Slow Setting",
    },
    {
      value: V1ReplacementClaimsPostRequestItemsInnerReasonCodeEnum.Others,
      label: "Others",
    },
  ],
};

const reasonLabels = new Map<string, string>(
  Object.values(replacementClaimReasonOptions)
    .flat()
    .map(({ value, label }): [string, string] => [value, label]),
);

export const formatReplacementClaimReason = (
  reasonCode: string | null | undefined,
) => {
  if (!reasonCode) return "-";
  return reasonLabels.get(reasonCode) ?? reasonCode;
};

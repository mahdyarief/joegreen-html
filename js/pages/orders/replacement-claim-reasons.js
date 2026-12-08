import { shortDeliveryReason } from "../../lib/replacement-claim-quantity.js";

export const replacementClaimReasonOptions = {
  PANEL: [
    { value: "CRACK_BROKEN_PANEL", label: "Crack / Broken Panel" },
    { value: "SURFACE_FLATNESS", label: "Surface Flatness" },
    { value: "CHIPPED_EDGES", label: "Chipped Edges" },
    { value: "POROUS_SURFACE", label: "Porous Surface" },
    { value: "STAINED_SURFACE", label: "Stained Surface" },
    { value: shortDeliveryReason, label: "Short Delivery" },
  ],
  ACCESSORY: [
    { value: "TOO_COARSE", label: "Too Coarse" }, { value: "NOT_STICKY", label: "Not Sticky" },
    { value: "SLOW_SETTING", label: "Slow Setting" }, { value: "OTHERS", label: "Others" },
  ],
};
export const getReplacementClaimReasonOptions = category => replacementClaimReasonOptions[category] ?? [];
export const formatReplacementClaimReason = code => !code ? "-" : Object.values(replacementClaimReasonOptions).flat().find(r => r.value === code)?.label ?? code;

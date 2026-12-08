import { itemLengthSettings } from "../../mock/bc-mapping.js";
import { findPanelTypeByPrefix, panelItemPrefix } from "../../lib/panel-types.js";

export function generateItemCode(baseCode, length, standardLengths = itemLengthSettings.standardLengths) {
  if (!length || !Number.isInteger(Number(length))) return baseCode;
  const type = findPanelTypeByPrefix(baseCode.slice(0, 2));
  if (!type || !/^(XXXX|\d{4})$/.test(baseCode.slice(12, 16))) return baseCode;
  const field = standardLengths.includes(Number(length)) ? "standardPrefix" : "customPrefix";
  return `${panelItemPrefix(type, field)}${baseCode.slice(2, 12)}${String(Number(length)).padStart(4, "0")}${baseCode.slice(16)}`;
}

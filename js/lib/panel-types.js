import { panelTypes } from "../mock/panel-types.js";

export const findPanelType = code => panelTypes.find(row => row.code === code);
export const panelPrefixes = row => [row.productPrefix, row.standardPrefix, row.customPrefix].filter(Boolean);
export const findPanelTypeByPrefix = prefix => panelTypes.find(row => panelPrefixes(row).includes(prefix));

export function canSelectPanelType(code, currentCode) {
  const row = findPanelType(code);
  return Boolean(row && (row.active || code === currentCode));
}

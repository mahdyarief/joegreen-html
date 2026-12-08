import { panelTypes } from "../mock/panel-types.js";

export const findPanelType = code => panelTypes.find(row => row.code === code);
export const findPanelTypeByProductPrefix = prefix => panelTypes.find(row => row.productPrefix === prefix);
export const panelPrefixes = row => [row.productPrefix, row.standardPrefix, row.customPrefix].filter(Boolean);
export const findPanelTypeByPrefix = prefix => panelTypes.find(row => panelPrefixes(row).includes(prefix));
export const panelItemPrefix = (row, field) => row[field] || row.productPrefix;
export const findPanelTypeByItemPrefix = prefix => panelTypes.find(row =>
  panelItemPrefix(row, "standardPrefix") === prefix || panelItemPrefix(row, "customPrefix") === prefix);

export function panelProductName(product) {
  const bcProductName = product.bcProductName ?? product.name;
  return { bcProductName, name: findPanelType(product.panelType)?.description || bcProductName };
}

export function applyPanelProductNames(products) {
  // Historical orders and bundles can hold references to these rows.
  products.forEach((product, index) => {
    const naming = panelProductName(product);
    if (naming.name !== product.name) products[index] = { ...product, ...naming };
  });
}

export function canSelectPanelType(code, currentCode) {
  const row = findPanelType(code);
  return Boolean(row && (row.active || code === currentCode));
}

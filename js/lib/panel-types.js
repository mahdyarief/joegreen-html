import { panelTypes } from "../mock/panel-types.js";

export const findPanelType = code => panelTypes.find(row => row.code === code);
export const panelPrefixes = row => [row.productPrefix, row.standardPrefix, row.customPrefix].filter(Boolean);
export const findPanelTypeByPrefix = prefix => panelTypes.find(row => panelPrefixes(row).includes(prefix));
export const panelItemPrefix = (row, field) => row[field] || row.productPrefix;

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

import { wireTypes } from "../mock/wire-types.js";

export const findWireType = code => wireTypes.find(row => row.code === code);
export const usesWireCode = code => Boolean(findWireType(code)?.usesWireCode);
// Select options: active types plus the current value, so existing records keep their label.
export const wireOptions = ({ include = [] } = {}) => wireTypes.filter(row => row.active || include.includes(row.code))
  .map(row => ({ value: row.code, label: row.active ? row.label : `${row.label} (Inactive)`, active: row.active }));
// Product code tail from the catalog: W + 30 for a code-carrying type, N00 for a fixed one.
export function wireTypeTail(code, wiredCode) {
  const row = findWireType(code);
  if (!row) return "N00";
  return row.usesWireCode ? `${row.tail}${wiredCode || "00"}` : row.tail;
}
// Reads the wire type back from an encoded tail: the longest fixed tail first, then letter + 2 digits.
export function wireTypeFromTail(encoded) {
  const fixed = wireTypes.filter(row => !row.usesWireCode).sort((a, b) => b.tail.length - a.tail.length)
    .find(row => encoded.endsWith(row.tail));
  if (fixed) return { code: fixed.code, wiredCode: "00", tail: fixed.tail };
  const match = encoded.match(/([A-Z])(\d{2})$/);
  const row = match && wireTypes.find(r => r.usesWireCode && r.tail === match[1]);
  return row ? { code: row.code, wiredCode: match[2], tail: match[0] } : null;
}

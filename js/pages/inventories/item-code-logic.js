import { bcMapping } from "../../mock/bc-mapping.js";
const PREFIXES = { PX: { standard: "PS", custom: "PC" }, YX: { standard: "YS", custom: "YC" }, ZX: { standard: "ZS", custom: "ZC" }, XX: { standard: "XS", custom: "XC" }, UX: { standard: "US", custom: "UC" } };
const REVERSE = Object.fromEntries(Object.entries(PREFIXES).flatMap(([k, v]) => [[v.standard, k], [v.custom, k]]));
const FIXED = new Set(["PW", "PL", "PT", "YW", "YL", "YT", "ZW", "ZL", "ZT", "XW", "XL", "XT", "UW", "UL", "UT"]);
export function generateItemCode(baseCode, length, standardLengths = bcMapping.standardLengths) {
  if (!length) return baseCode;
  const prefix = REVERSE[baseCode.slice(0, 2)] ?? baseCode.slice(0, 2);
  const template = baseCode.includes("XXXX") ? baseCode : (prefix in PREFIXES || FIXED.has(prefix)) && /^\d{4}$/.test(baseCode.slice(12, 16)) ? `${prefix}${baseCode.slice(2, 12)}XXXX${baseCode.slice(16)}` : null;
  if (!template || !(prefix in PREFIXES || FIXED.has(prefix)) || !Number.isFinite(Number(length)) || !Number.isInteger(Number(length))) return baseCode;
  const resolved = PREFIXES[prefix] ? PREFIXES[prefix][standardLengths.includes(Number(length)) ? "standard" : "custom"] : prefix;
  return template.replace(template.slice(0, 2), resolved).replace(/XXXX/, String(Number(length)).padStart(4, "0"));
}

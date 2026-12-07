import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return "0 Bytes";

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = [
    "Bytes",
    "KiB",
    "MiB",
    "GiB",
    "TiB",
    "PiB",
    "EiB",
    "ZiB",
    "YiB",
  ];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / k ** i).toFixed(dm))} ${sizes[i]}`;
}

export function capitalize(string: string) {
  if (!string) return "";

  return string
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

const STANDARD_PANEL_LENGTHS = [3000, 3300, 5200, 6000];

const STANDARD_CUSTOM_PANEL_PREFIX: Record<
  string,
  { standard: string; custom: string }
> = {
  PX: { standard: "PS", custom: "PC" },
  YX: { standard: "YS", custom: "YC" },
  ZX: { standard: "ZS", custom: "ZC" },
  XX: { standard: "XS", custom: "XC" },
  UX: { standard: "US", custom: "UC" },
};

const ITEM_TO_PRODUCT_PANEL_PREFIX: Record<string, string> = Object.entries(
  STANDARD_CUSTOM_PANEL_PREFIX,
).reduce<Record<string, string>>((acc, [productPrefix, itemPrefix]) => {
  acc[itemPrefix.standard] = productPrefix;
  acc[itemPrefix.custom] = productPrefix;
  return acc;
}, {});

const FIXED_PANEL_PREFIXES = new Set([
  "PW",
  "PL",
  "PT",
  "YW",
  "YL",
  "YT",
  "ZW",
  "ZL",
  "ZT",
  "XW",
  "XL",
  "XT",
  "UW",
  "UL",
  "UT",
]);

const PANEL_ITEM_LENGTH_START_INDEX = 12;
const PANEL_ITEM_LENGTH_DIGITS = 4;

function normalizePanelCodeTemplate(baseCode: string) {
  if (baseCode.includes("XXXX")) return baseCode;

  const prefix = baseCode.slice(0, 2);
  const productPrefix = ITEM_TO_PRODUCT_PANEL_PREFIX[prefix] ?? prefix;
  const isKnownPrefix =
    productPrefix in STANDARD_CUSTOM_PANEL_PREFIX ||
    FIXED_PANEL_PREFIXES.has(productPrefix);
  const lengthSegment = baseCode.slice(
    PANEL_ITEM_LENGTH_START_INDEX,
    PANEL_ITEM_LENGTH_START_INDEX + PANEL_ITEM_LENGTH_DIGITS,
  );

  if (!isKnownPrefix || !/^\d{4}$/.test(lengthSegment)) {
    return null;
  }

  return `${productPrefix}${baseCode.slice(2, PANEL_ITEM_LENGTH_START_INDEX)}XXXX${baseCode.slice(PANEL_ITEM_LENGTH_START_INDEX + PANEL_ITEM_LENGTH_DIGITS)}`;
}

export function generateItemCode(baseCode: string, length?: number | string) {
  if (!length) return baseCode;

  const codeTemplate = normalizePanelCodeTemplate(baseCode);
  if (!codeTemplate) {
    console.warn("Invalid item code format:", baseCode);
    return baseCode;
  }

  const prefix = codeTemplate.slice(0, 2);
  const isKnownPrefix =
    prefix in STANDARD_CUSTOM_PANEL_PREFIX || FIXED_PANEL_PREFIXES.has(prefix);

  if (!isKnownPrefix || !codeTemplate.includes("XXXX")) {
    console.warn("Invalid item code format:", baseCode);
    return baseCode;
  }

  const numericLength = Number(length);
  if (!Number.isFinite(numericLength) || !Number.isInteger(numericLength)) {
    console.warn("Invalid item length:", length);
    return baseCode;
  }

  const isStandard = STANDARD_PANEL_LENGTHS.includes(numericLength);
  const resolvedPrefix = STANDARD_CUSTOM_PANEL_PREFIX[prefix]
    ? isStandard
      ? STANDARD_CUSTOM_PANEL_PREFIX[prefix].standard
      : STANDARD_CUSTOM_PANEL_PREFIX[prefix].custom
    : prefix;

  return codeTemplate
    .replace(prefix, resolvedPrefix)
    .replace(/XXXX/, String(numericLength).padStart(4, "0"));
}

export function formatNumber(
  value: number | string | null | undefined,
  options?: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    unit?: string;
  },
): string {
  if (value == null) return "-";

  const numberValue = typeof value === "string" ? Number(value) : value;

  if (Number.isNaN(numberValue)) return "-";

  const {
    minimumFractionDigits = 0,
    maximumFractionDigits = 2,
    unit,
  } = options ?? {};

  const formatted = new Intl.NumberFormat("en-SG", {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(numberValue);

  return unit ? `${formatted} ${unit}` : formatted;
}

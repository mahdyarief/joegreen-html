import {
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FileSyncOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import type { ComponentType } from "react";
import type { TagColor } from "~/components/tag";

export type BcIntegrationLogStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCESS"
  | "PARTIAL_SUCCESS"
  | "FAILED"
  | "RETRY_SCHEDULED"
  | "CANCELLED"
  | "SKIPPED"
  | "STALE";

export type BcIntegrationLogDirection =
  | "BC_TO_EORDERING"
  | "EORDERING_TO_BC";

export type BcIntegrationLogAction = "PULL" | "IMPORT" | "PUSH";

export type BcIntegrationLogDomain =
  | "CUSTOMER"
  | "ITEM"
  | "BLANKET_SALES_ORDER"
  | "PRODUCTION_ORDER"
  | "RESOURCE"
  | "INVENTORY_BALANCE"
  | "SO_STAGING"
  | "PRODUCTION_ENTRY"
  | "SYSTEM";

export type BcIntegrationLogSearchField =
  | "ALL"
  | "RUN_ID"
  | "SOURCE_ID"
  | "REFERENCE_ID"
  | "QUEUE_JOB_ID"
  | "ERROR";

export const searchFieldOptions: Array<{
  label: string;
  value: BcIntegrationLogSearchField;
}> = [
  { label: "All fields", value: "ALL" },
  { label: "Run ID", value: "RUN_ID" },
  { label: "Source ID", value: "SOURCE_ID" },
  { label: "Reference ID", value: "REFERENCE_ID" },
  { label: "Queue Job ID", value: "QUEUE_JOB_ID" },
  { label: "Error", value: "ERROR" },
];

export const searchFieldPlaceholders: Record<
  BcIntegrationLogSearchField,
  string
> = {
  ALL: "Search run, source, reference, queue job, or error",
  RUN_ID: "Enter exact run ID",
  SOURCE_ID: "Search source ID prefix",
  REFERENCE_ID: "Search reference ID prefix",
  QUEUE_JOB_ID: "Search queue job ID",
  ERROR: "Search error code or message",
};

export function parseBcIntegrationLogSearchField(
  value: string | null,
): BcIntegrationLogSearchField {
  return searchFieldOptions.some((option) => option.value === value)
    ? (value as BcIntegrationLogSearchField)
    : "ALL";
}

export type SummaryCardKey = "total" | "processing" | "partial" | "failed";

export type SummaryCardTheme = {
  title: string;
  helperText: string;
  icon: ComponentType;
  accentColor: string;
  iconBackground: string;
  borderColor: string;
};

export const summaryCardThemes: Record<SummaryCardKey, SummaryCardTheme> = {
  total: {
    title: "Total Activities",
    helperText: "All sync activity records",
    icon: FileSyncOutlined,
    accentColor: "#2563eb",
    iconBackground: "#dbeafe",
    borderColor: "#dbeafe",
  },
  processing: {
    title: "In Progress",
    helperText: "Pending or currently running",
    icon: ClockCircleOutlined,
    accentColor: "#0891b2",
    iconBackground: "#cffafe",
    borderColor: "#cffafe",
  },
  partial: {
    title: "Needs Review",
    helperText: "Completed with items to check",
    icon: ExclamationCircleOutlined,
    accentColor: "#d97706",
    iconBackground: "#fef3c7",
    borderColor: "#fde68a",
  },
  failed: {
    title: "Failed / Retry",
    helperText: "Failed or scheduled for retry",
    icon: WarningOutlined,
    accentColor: "#dc2626",
    iconBackground: "#fee2e2",
    borderColor: "#fecaca",
  },
};

export const columnHelpText = {
  activity:
    "The integration activity being processed, such as pulling master data or sending an order to BC.",
  direction:
    "Shows whether data moves from Business Central to E-Ordering or from E-Ordering to Business Central.",
  status: "Current result of the integration activity.",
  summary:
    "Processing counts for the activity. Failed and skipped records may need admin review.",
  triggeredBy:
    "Shows whether the activity was started by schedule, system process, or an admin user.",
  actions:
    "Open details for investigation. Retry is only available for failed retryable activities.",
} as const;

export const statusHelpText: Record<BcIntegrationLogStatus, string> = {
  PENDING: "Waiting for the worker to start processing.",
  PROCESSING: "Currently running.",
  SUCCESS: "Completed without issues.",
  PARTIAL_SUCCESS: "Completed, but some records need review.",
  FAILED: "Stopped because of an error.",
  RETRY_SCHEDULED: "Retry has been scheduled.",
  CANCELLED: "Stopped before completion.",
  SKIPPED: "Skipped because a newer Resource Sync superseded this attempt.",
  STALE: "Needs attention because the activity has not updated for a while.",
};

export const statusOptions = [
  { label: "All statuses", value: "ALL" },
  { label: "Pending", value: "PENDING" },
  { label: "Processing", value: "PROCESSING" },
  { label: "Successful", value: "SUCCESS" },
  { label: "Partially successful", value: "PARTIAL_SUCCESS" },
  { label: "Failed", value: "FAILED" },
  { label: "Retry scheduled", value: "RETRY_SCHEDULED" },
  { label: "Cancelled", value: "CANCELLED" },
];

export const directionOptions = [
  { label: "All directions", value: "ALL" },
  { label: "BC to E-Ordering", value: "BC_TO_EORDERING" },
  { label: "E-Ordering to BC", value: "EORDERING_TO_BC" },
];

export const domainOptions = [
  { label: "All data", value: "ALL" },
  { label: "Customer", value: "CUSTOMER" },
  { label: "Products", value: "ITEM" },
  { label: "Blanket Sales Order", value: "BLANKET_SALES_ORDER" },
  { label: "Production Order", value: "PRODUCTION_ORDER" },
  { label: "Resource Sync", value: "RESOURCE" },
  { label: "Sales Order", value: "SO_STAGING" },
  { label: "Production Output", value: "PRODUCTION_ENTRY" },
];

export const actionOptions = [
  { label: "All actions", value: "ALL" },
  { label: "Pull", value: "PULL" },
  { label: "Import", value: "IMPORT" },
  { label: "Push", value: "PUSH" },
];

export function getBcIntegrationLogStatusColor(
  status: BcIntegrationLogStatus,
): TagColor {
  switch (status) {
    case "SUCCESS":
      return "green";
    case "PARTIAL_SUCCESS":
    case "RETRY_SCHEDULED":
      return "orange";
    case "FAILED":
    case "CANCELLED":
      return "red";
    case "SKIPPED":
      return "default";
    case "PROCESSING":
      return "blue";
    case "STALE":
      return "orange";
    case "PENDING":
    default:
      return "default";
  }
}

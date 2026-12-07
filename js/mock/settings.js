import { activity } from "./staging-data.js";
export { systemSettings } from "./staging-data.js";

// Source: staging tb_delivery_blackout, tb_user_guide, tb_bc_integration_runs and linked BC logs.
export const deliveryBlackouts = [];
export const userGuides = [];
export const { bcIntegrationLogs, bcDetails } = activity;
export const bcStatusLabels = { PENDING: "Pending", PROCESSING: "Processing", SUCCESS: "Successful", PARTIAL_SUCCESS: "Partially successful", FAILED: "Failed", RETRY_SCHEDULED: "Retry scheduled", CANCELLED: "Cancelled", SKIPPED: "Skipped", STALE: "Stale" };

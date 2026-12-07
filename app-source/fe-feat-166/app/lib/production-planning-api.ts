import { isAxiosError } from "axios";
import { RealPlanningErrorResponseCodeEnum } from "~/sdk";
import type { RealPlanningErrorResponse, RealPlanningIssue } from "~/sdk";

/** A successful write with an unusable response still may have committed. */
export class PlanningWriteOutcomeUnknownError extends Error {}

/** Do not turn malformed/missing success data into an empty list or a successful save. */
export function requirePlanningData<T>(data: T | null | undefined): T {
  if (data == null) throw new Error("Production planning data is unavailable. Please refresh and try again.");
  return data;
}

/** Scope the new structured error contract without changing the application's global error type. */
export function planningApiError(error: unknown) {
  const response = isAxiosError<RealPlanningErrorResponse>(error) ? error.response : undefined;
  const payload = response?.data;
  const issues: RealPlanningIssue[] = Array.isArray(payload?.errors)
    ? payload.errors.filter((issue) => issue && typeof issue.path === "string" && typeof issue.message === "string")
    : [];
  return {
    status: response?.status,
    code: payload?.code,
    // Zod's top-level 422 message includes a diagnostic path; use its localized issue copy.
    message: response?.status === 422 && issues.length > 0
      ? issues[0].message
      : typeof payload?.message === "string" && payload.message.trim()
        ? payload.message
        : error instanceof Error && !isAxiosError(error)
          ? error.message
          : "Unable to complete the request. Please try again.",
    issues,
    // A missing response or server failure cannot prove a Process was rolled back.
    outcomeUnknown: error instanceof PlanningWriteOutcomeUnknownError || (isAxiosError(error)
      && payload?.code !== RealPlanningErrorResponseCodeEnum.ProductionPlanningNotReady
      && (!response || response.status === 408 || response.status >= 500)),
  };
}

/** Readiness routing uses the actionable field path, never a localized message or generic 404. */
export function planningAvailabilityRejection(error: ReturnType<typeof planningApiError>) {
  if (error.outcomeUnknown) return false;
  if (error.status === 409 && (error.code === RealPlanningErrorResponseCodeEnum.ProductionPlanningLaneOccupied
    || error.code === RealPlanningErrorResponseCodeEnum.ProductionPlanningLaneGroupOccupied)) return true;
  return (error.status === 400 || error.status === 404) && error.issues.some(issue => /^(?:YardConfigurationId|lanes\.\d+)$/.test(issue.path));
}

/** Form callers initialize once and retain their own version/input until explicit reload or Reset. */
export const planningEditQueryOptions = {
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
} as const;

/** The wizard keeps this object unchanged for retry after an uncertain Process outcome. */
export function preparePlanningProcess<T>(input: T) {
  return { input: structuredClone(input), idempotencyKey: crypto.randomUUID() };
}

# app/lib/production-planning-api.ts

- PlanningWriteOutcomeUnknownError · class · L6-L6 — class PlanningWriteOutcomeUnknownError extends Error
- requirePlanningData · function · L9-L12 — function requirePlanningData<T>(data: T | null | undefined): T
- planningApiError · function · L15-L38 — function planningApiError(error: unknown)
- planningAvailabilityRejection · function · L41-L46 — function planningAvailabilityRejection(error: ReturnType<typeof planningApiError>)
- preparePlanningProcess · function · L58-L60 — function preparePlanningProcess<T>(input: T)

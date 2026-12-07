# app/routes/_dashboard.inventories.production-planning._index/hooks/usePlanningListSearchParams.ts

- PlanningFilterKey · type · L6-L6 — type PlanningFilterKey = Exclude<keyof PlanningListFilters, "page" | "pageSize">;
- PlanningListFilters · type · L8-L16 — type PlanningListFilters = { page: number; pageSize: number; search: string; itemCode: string; yard: string; sources: RealPlanningListRecord["sourceCategory"] | ""; status: RealPlanningListRecord["status"] | ""; };
- usePlanningListSearchParams · function · L18-L82 — function usePlanningListSearchParams()

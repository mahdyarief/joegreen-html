# app/components/planning-lane-pdf-actions.tsx

- PlanningLanePdfActions · function · L20-L87 — function PlanningLanePdfActions({ detail, status }: { detail: Pick<RealPlanningDetail, "id" | "status"> & { lanes: Pick<RealPlanningDetail["lanes"][number], "id" | "laneCode">[] }; status: Pick<ReturnType<typeof usePlanningExportStatus>, "data" | "isError" | "isFetching">; })
- ready · function · L36-L36 — ready = (id: string)
- permitted · function · L45-L45 — permitted = (action: PlanningPdfMode)
- close · function · L46-L53 — close = ()
- open · function · L54-L54 — open = (action: PlanningPdfMode)
- confirm · function · L55-L75 — confirm = async ()

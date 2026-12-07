# app/routes/_dashboard.inventories.production-planning.add/route.tsx

- AvailabilityRecovery · type · L40-L46 — type AvailabilityRecovery = { yardId: string; status: "pending" | "failed" | "ready"; yardRejected: boolean; yardUnavailable: boolean; messages: string[]; };
- RealProductionPlanningForm · function · L48-L480 — function RealProductionPlanningForm({ editId, editDebugPreview }: { editId?: string; editDebugPreview?: ReturnType<typeof createPlanningEditDebugFixture> })
- updateRecovery · function · L77-L77 — updateRecovery = (next: AvailabilityRecovery | null)
- onDateChange · function · L130-L137 — onDateChange = (next: Dayjs | null)
- selectEditDebug · function · L145-L151 — function selectEditDebug(scenario: EditDebugScenario | undefined)
- selectDebugScenario · function · L152-L189 — function selectDebugScenario(scenario: ProductionPlanningDebugScenario | undefined, boundary?: ProductionPlanningDebugBoundary)
- recoverAvailability · function · L197-L229 — async function recoverAvailability(yardRejected: boolean, messages: string[])
- stillCurrent · function · L205-L205 — stillCurrent = ()
- send · function · L284-L337 — async function send(status: "DRAFT" | "PROCESSED", retry = false)
- CreateProductionPlanningPage · function · L482-L482 — function CreateProductionPlanningPage()

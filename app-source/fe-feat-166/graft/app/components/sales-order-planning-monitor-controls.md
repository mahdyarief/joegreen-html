# app/components/sales-order-planning-monitor-controls.tsx

- AllocationStatus · type · L28-L28 — type AllocationStatus = PlanningMonitorLine["planningStatus"];
- AllocationStatusTag · function · L32-L36 — function AllocationStatusTag({ status }: { status: AllocationStatus })
- useMonitorControls · function · L38-L105 — function useMonitorControls(maxPageSize = 100)
- update · function · L58-L68 — function update(values: Record<string, string>)
- setText · method · L82-L86 — setText(key: keyof typeof text, value: string)
- setStatus · method · L87-L90 — setStatus(value?: string)
- setPage · method · L91-L99 — setPage(nextPage: number, nextSize: number)
- reset · method · L100-L103 — reset()
- MonitorFilters · function · L107-L129 — function MonitorFilters({ controls, detail = false }: { controls: ReturnType<typeof useMonitorControls>; detail?: boolean; })

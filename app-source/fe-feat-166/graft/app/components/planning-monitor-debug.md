# app/components/planning-monitor-debug.tsx

- MonitorDebugCase · type · L8-L8 — type MonitorDebugCase = "mixed" | "allocation" | "returned" | "replanned" | "long" | "pagination" | "empty" | "overviewError" | "linesError" | "invalidFilter" | "invalidPage" | "outOfRange" | "allocationLimit" | "inconsistent";
- MonitorDebugControls · function · L9-L11 — function MonitorDebugControls({ value, onChange }: { value?: MonitorDebugCase; onChange: (value: MonitorDebugCase | undefined) => void })
- MonitorListDebugCase · type · L13-L13 — type MonitorListDebugCase = "normal" | "listError" | "empty" | "outOfRange" | "invalidFilter" | "invalidPage";
- useMonitorListDebug · function · L15-L41 — function useMonitorListDebug(controls: ReturnType<typeof useMonitorControls>)
- select · function · L22-L27 — function select(value: MonitorListDebugCase | undefined)
- monitorDebugFixture · function · L42-L71 — function monitorDebugFixture(mode: MonitorDebugCase)
- useMonitorDetailDebug · function · L74-L116 — function useMonitorDetailDebug(controls: ReturnType<typeof useMonitorControls>)
- select · function · L87-L96 — function select(value: MonitorDebugCase | undefined)
- retry · function · L97-L97 — async function retry()

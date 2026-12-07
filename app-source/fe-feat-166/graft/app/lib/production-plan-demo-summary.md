# app/lib/production-plan-demo-summary.ts

- ConcreteVolumeRow · type · L3-L8 — type ConcreteVolumeRow = { line: PlanningLine; volumeM3: number | null; error: string | null; isDensityEstimated?: boolean; };
- ConcreteVolumeSummary · type · L10-L15 — type ConcreteVolumeSummary = { rows: ConcreteVolumeRow[]; totalM3: number | null; availableM3: number | null; unavailableLines: number; };
- isPositiveNumber · function · L17-L19 — function isPositiveNumber(value: unknown): value is number
- calculateLineVolume · function · L22-L38 — function calculateLineVolume(line: PlanningLine, estimateDensity = false): ConcreteVolumeRow
- unavailable · function · L23-L23 — unavailable = (error: string): ConcreteVolumeRow
- summarizeConcreteVolume · function · L41-L53 — function summarizeConcreteVolume(lines: PlanningLine[], estimateDensity = false): ConcreteVolumeSummary
- plannedLengthMm · function · L56-L66 — function plannedLengthMm(lines: PlanningLine[]): number | null

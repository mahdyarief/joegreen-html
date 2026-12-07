# app/routes/_dashboard.inventories.production-plan-demo/summary-step.tsx

- volumeSummary · function · L22-L26 — volumeSummary = (summary: ConcreteVolumeSummary, withUnit = false, real = false)
- Props · type · L28-L39 — type Props = { realYard?: { code: string; name: string }; real?: boolean; date: Dayjs | null; yardCode: string | undefined; selectedLanes: string[]; lines: PlanningLine[]; extras: ExtraItem[]; bundles: BundleResult | null; allocation: LaneResult | null; ready: boolean; };
- SummaryStep · function · L41-L115 — function SummaryStep({ date, yardCode, selectedLanes, lines, extras, bundles, allocation, ready, realYard, real = false }: Props)

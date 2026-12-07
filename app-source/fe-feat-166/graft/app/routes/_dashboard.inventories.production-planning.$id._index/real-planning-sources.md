# app/routes/_dashboard.inventories.production-planning.$id._index/real-planning-sources.tsx

- SourceLine · type · L12-L12 — type SourceLine = RealSource & { laneCodes: string[] };
- RealSource · type · L13-L13 — type RealSource = ProductionPlanningSource & { orderId: number | null; estimated: boolean };
- BundleLane · type · L14-L14 — type BundleLane = Pick<ProductionPlanningBundle, "sourceId" | "laneCode">;
- SourceGroup · type · L16-L28 — type SourceGroup = { id: string; type: ProductionPlanningSource["sourceType"]; label: string; project?: string; customer?: string; customerPoNumber?: string | null; lines: SourceLine[]; pcs: number; bundles: number; availableVolumeM3: number | null; volumeState: "AVAILABLE" | "INCOMPLETE"; };
- groupSources · function · L30-L62 — function groupSources(sources: RealSource[], bundles: BundleLane[])
- SourceLines · function · L64-L80 — function SourceLines({ group }: { group: SourceGroup })
- GroupedSources · function · L82-L116 — function GroupedSources({ sources, bundles }: { sources: RealSource[]; bundles: BundleLane[] })
- RealPlanningSources · function · L118-L145 — function RealPlanningSources({ detail }: { detail: RealPlanningDetail })

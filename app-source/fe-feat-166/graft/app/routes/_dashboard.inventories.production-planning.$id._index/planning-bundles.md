# app/routes/_dashboard.inventories.production-planning.$id._index/planning-bundles.tsx

- SourceType · type · L18-L18 — type SourceType = ProductionPlanningApiListProductionPlanningBundlesRequest["sourceType"];
- BundleStatus · type · L19-L19 — type BundleStatus = ProductionPlanningApiListProductionPlanningBundlesRequest["status"];
- Props · type · L20-L23 — type Props = { detail: RealPlanningDetail; onReload: () => void; };
- BundleImage · function · L25-L28 — function BundleImage({ url, code }: { url: string; code: string })
- PlanningBundles · function · L30-L76 — function PlanningBundles({ detail, onReload }: Props)
- qrValue · function · L45-L49 — qrValue = (bundle: RealPlanningBundle)
- context · function · L50-L53 — context = (bundle: RealPlanningBundle)

# app/lib/yard-configuration-demo.ts

- YardLane · type · L1-L1 — type YardLane = { no: string; name: string; name2: string | null };
- ConfiguredYardLane · type · L2-L2 — type ConfiguredYardLane = YardLane & { capacity: number | null; missing?: boolean };
- YardLaneStatus · type · L3-L3 — type YardLaneStatus = "Configured" | "New" | "Needs Configuration" | "Missing from BC";
- YardLaneView · type · L4-L4 — type YardLaneView = YardLane & { capacity: number | null; laneStatus: YardLaneStatus };
- YardConfiguration · type · L5-L10 — type YardConfiguration = { code: string; name: string; lanes: ConfiguredYardLane[]; status: "ACTIVE" | "INACTIVE"; };
- groupResourceSamples · function · L25-L35 — function groupResourceSamples(resources: YardLane[]): Record<string, YardLane[]>
- initialYardConfigurations · function · L40-L53 — function initialYardConfigurations(): YardConfiguration[]
- yardCapacity · function · L56-L58 — function yardCapacity(lanes: ConfiguredYardLane[]): number
- reconcileYardLanes · function · L61-L72 — function reconcileYardLanes(code: string, saved: ConfiguredYardLane[] = []): YardLaneView[]
- readYardDemo · function · L79-L79 — function readYardDemo(): YardConfiguration[]
- readInitialYardDemo · function · L80-L80 — function readInitialYardDemo(): YardConfiguration[]
- subscribeYardDemo · function · L81-L84 — function subscribeYardDemo(listener: () => void): () => void
- saveYardDemo · function · L87-L93 — function saveYardDemo(record: YardConfiguration): void

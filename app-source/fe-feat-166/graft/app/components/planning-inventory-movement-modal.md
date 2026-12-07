# app/components/planning-inventory-movement-modal.tsx

- Bundle · type · L16-L16 — type Bundle = PlanningInventoryLookupResponseData;
- Props · type · L17-L17 — type Props = { open: boolean; direction: "IN" | "OUT"; onClose: () => void };
- normalizeCode · function · L20-L31 — function normalizeCode(input: string): string
- errorMessage · function · L33-L38 — function errorMessage(error: unknown, fallback: string)
- PlanningInventoryMovementModal · function · L40-L209 — function PlanningInventoryMovementModal({ open, direction, onClose }: Props)
- preventUnload · function · L68-L72 — preventUnload = (event: BeforeUnloadEvent)
- close · function · L84-L89 — close = ()
- add · function · L91-L118 — add = async (raw: string)
- submit · function · L120-L130 — submit = async ()
- refreshSelected · function · L131-L149 — refreshSelected = async ()

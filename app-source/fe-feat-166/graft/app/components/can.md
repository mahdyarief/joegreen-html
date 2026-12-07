# app/components/can.tsx

- CanProps · type · L4-L11 — type CanProps = { permission: Permission | Permission[]; mode?: "all" | "any"; not?: boolean; fallback?: ReactNode; disabled?: boolean; children: ReactNode | ((allowed: boolean) => ReactNode); };
- Can · function · L13-L53 — function Can({ permission, mode = "all", not = false, fallback = null, disabled = false, children, }: CanProps)

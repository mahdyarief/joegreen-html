# app/routes/_dashboard.inventories.production-planning.add/real-so-selection.tsx

- textCell · function · L19-L19 — textCell = (value: string | null | undefined, twoLines = false)
- RealSoSelection · function · L21-L163 — function RealSoSelection({ date, onDate, orders, onOrders, onExpandAll, allExpanded, locked, localCandidates, children }: { date: Dayjs | null; onDate: (date: Dayjs | null) => void; orders: PlanningOrder[]; onOrders: (orders: PlanningOrder[]) => void; children: ReactNode; onExpandAll: (expanded: boolean) => void; allExpanded: boolean; locked: boolean; /** Real-form debug only: bypass remote reads and filter/page this bounded local catalog. */ localCandidates?: readonly Candidate[]; })
- open · function · L76-L76 — function open(next: "normal" | "urgent")
- close · function · L77-L77 — function close()
- clear · function · L78-L97 — function clear()

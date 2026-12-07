# app/routes/_dashboard.inventories.production-plan-demo/planning-integer-input.tsx

- Props · type · L3-L6 — type Props = Omit<InputNumberProps<string>, "value" | "defaultValue" | "onChange" | "onInput" | "parser" | "formatter" | "stringMode"> & { value: number | null; onChange: (value: number | null) => void; };
- isWholeNumber · function · L8-L8 — isWholeNumber = (text: string)
- formatDraft · function · L9-L10 — formatDraft: NonNullable<InputNumberProps<string>["formatter"]> = (value, { userTyping, input })
- PlanningIntegerInput · function · L13-L20 — function PlanningIntegerInput({ value, onChange, ...props }: Props)

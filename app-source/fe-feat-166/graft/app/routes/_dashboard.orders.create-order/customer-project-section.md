# app/routes/_dashboard.orders.create-order/customer-project-section.tsx

- CustomerProjectSelection · type · L12-L18 — type CustomerProjectSelection = { customerId?: string; customerLabel?: string; projectId?: string; projectLabel?: string; projectCode?: string; };
- CustomerProjectSectionProps · type · L20-L26 — type CustomerProjectSectionProps = { value: CustomerProjectSelection; onChange: (value: CustomerProjectSelection) => void; projectDetailError?: string; projectDetailRetrying?: boolean; onProjectDetailRetry?: () => void; };
- formatCodeName · function · L28-L40 — formatCodeName = ({ code, name, }: { code?: string | null; name?: string | null; })
- SelectOption · type · L42-L46 — type SelectOption = { label: string; value: string; code?: string; };
- ensureSelectedOption · function · L48-L61 — ensureSelectedOption = ( options: SelectOption[] | undefined, selected?: SelectOption, )
- CustomerProjectSection · function · L63-L239 — CustomerProjectSection = ({ value, onChange, projectDetailError, projectDetailRetrying = false, onProjectDetailRetry, }: CustomerProjectSectionProps)

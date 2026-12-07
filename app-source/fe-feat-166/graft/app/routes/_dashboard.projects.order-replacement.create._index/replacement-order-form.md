# app/routes/_dashboard.projects.order-replacement.create._index/replacement-order-form.tsx

- ReplacementItem · interface · L40-L49 — interface ReplacementItem
- FormFields · interface · L51-L55 — interface FormFields
- buildPresignedPayload · function · L57-L81 — buildPresignedPayload = (values: FormFields)
- buildReplacementItemsPayload · function · L83-L102 — buildReplacementItemsPayload = ( replacementItems: ReplacementItem[], uploadedFiles: { fileId: string; clientKey: string }[], ): V1ReplacementClaimsPostRequestItemsInner[]
- SelectOrderField · function · L103-L168 — function SelectOrderField({ disabled }: { disabled?: boolean })
- ChooseReplacementItems · function · L170-L483 — function ChooseReplacementItems()
- handleProductChange · function · L220-L238 — handleProductChange = (value: string, name: number)
- ReplacementOrderForm · function · L485-L638 — ReplacementOrderForm = ({ isSubmitting = false, onSubmit, initialValues = undefined, }: { isSubmitting: boolean; onSubmit: (values: V1ReplacementClaimsPostRequest) => void; initialValues?: Partial<FormFields>; })

# app/routes/_dashboard.settings.setting-calendar._index/partials/modal-form-blackout.tsx

- FormValues · type · L11-L16 — type FormValues = { type: V1DeliveryBlackoutsPostRequest["type"]; dateRange: [dayjs.Dayjs, dayjs.Dayjs]; reason?: string; active: boolean; };
- Props · type · L18-L24 — type Props = { open: boolean; onClose: () => void; onSubmit: (payload: V1DeliveryBlackoutsPostRequest) => void; initialData?: V1DeliveryBlackoutsGet200ResponseDataRecordsInner | null; loading?: boolean; };
- ModalFormBlackout · function · L26-L120 — ModalFormBlackout = ({ open, onClose, onSubmit, initialData, loading = false, }: Props)
- handleSubmit · function · L58-L73 — handleSubmit = async ()

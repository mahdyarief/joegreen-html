# app/routes/_dashboard.settings.user-guide._index/user-guide-form-modal.tsx

- GuideRecord · type · L31-L31 — type GuideRecord = ListUserGuides200ResponseDataRecordsInner;
- GuideFile · type · L32-L34 — type GuideFile = NonNullable< GuideRecord["PdfUpload"] | GuideRecord["VideoUpload"] >;
- PendingUpload · type · L35-L35 — type PendingUpload = { id: string; name: string };
- SlotState · type · L36-L43 — type SlotState = { existing: GuideFile | null; pending: PendingUpload | null; uploadingName: string | null; removed: boolean; uploading: boolean; progress: number; };
- FormValues · type · L44-L48 — type FormValues = { title: string; description: string; visibleToRoleIds: string[]; };
- UserGuideFormSubmit · type · L50-L52 — type UserGuideFormSubmit = | { mode: "create"; payload: CreateUserGuideRequest } | { mode: "edit"; id: string; payload: PatchUserGuideRequest };
- Props · type · L54-L60 — type Props = { open: boolean; guide: GuideRecord | null; saving: boolean; onClose: () => void; onSubmit: (submission: UserGuideFormSubmit) => void; };
- emptySlot · function · L62-L69 — emptySlot = (): SlotState
- sameRoleIds · function · L71-L72 — sameRoleIds = (left: string[], right: string[])
- UserGuideFormModal · function · L74-L559 — UserGuideFormModal = ({ open, guide, saving, onClose, onSubmit, }: Props)
- uploadFile · function · L121-L212 — uploadFile = async (kind: UserGuideFileKind, file: RcFile)
- cancelUpload · function · L214-L216 — cancelUpload = (kind: UserGuideFileKind)
- closeModal · function · L218-L224 — closeModal = ()
- requestClose · function · L226-L264 — requestClose = ()
- renderSlot · function · L266-L401 — renderSlot = (kind: UserGuideFileKind, slot: SlotState)
- handleSubmit · function · L403-L446 — handleSubmit = async ()

# app/routes/_dashboard.inventories.adjustment._index/partials/modal-add-adjustment.tsx

- Props · type · L30-L33 — type Props = { open: boolean; onClose: () => void; };
- ModalStep · type · L35-L35 — type ModalStep = "scan" | "configure";
- ApiMutationError · type · L37-L44 — type ApiMutationError = { message?: string; response?: { data?: { message?: string; }; }; };
- getBundleIdentity · function · L46-L48 — function getBundleIdentity(bundle: V1QrBundleCodeGet200ResponseData)
- getBundleIdentityKeys · function · L50-L54 — function getBundleIdentityKeys( bundle: Partial<V1QrBundleCodeGet200ResponseData>, )
- getBundleGroupKey · function · L56-L62 — function getBundleGroupKey(bundle: V1QrBundleCodeGet200ResponseData)
- getScannedBundleGroups · function · L64-L96 — function getScannedBundleGroups( bundles: V1QrBundleCodeGet200ResponseData[], ): AdjustmentSourceBundleGroup[]
- AddAdjustmentModal · function · L98-L489 — AddAdjustmentModal = ({ open, onClose }: Props)
- handleRemoveBundle · function · L112-L123 — handleRemoveBundle = (bundleCode?: string | null)
- handleClose · function · L259-L267 — handleClose = ()
- handleNext · function · L269-L282 — handleNext = ()
- hasMaterialOffcut · function · L284-L294 — hasMaterialOffcut = (values: AddAdjustmentFormFields)
- submitAdjustment · function · L296-L318 — submitAdjustment = (values: AddAdjustmentFormFields)
- handleSubmit · function · L320-L334 — handleSubmit = async ()
- handleConfirmMaterialWarning · function · L336-L343 — handleConfirmMaterialWarning = ()

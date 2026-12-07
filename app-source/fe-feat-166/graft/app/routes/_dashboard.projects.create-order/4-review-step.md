# app/routes/_dashboard.projects.create-order/4-review-step.tsx

- ShippingAddressFields · type · L24-L32 — type ShippingAddressFields = { shippingName: string; shippingCompany: string; shippingProjectName?: string; shippingPhone: string | null; shippingAddress: string; postalCode: string; shippingOtherDetails: string; };
- normalizeOptionalShippingPhone · function · L34-L35 — normalizeOptionalShippingPhone = (phone?: string | null)
- ModalShippingAddress · function · L37-L140 — ModalShippingAddress = ({ open, onCancel, onSuccess, initialValues, }: { open: boolean; onCancel: () => void; onSuccess: (editValues: ShippingAddressFields) => void; initialValues: ShippingAddressFields; })
- ShippingAddress · function · L142-L229 — ShippingAddress = ()
- ReviewNumber · function · L231-L243 — ReviewNumber = ({ value, perLoad, loads, unit }: { value: number; perLoad?: number; loads?: number; unit: string; })
- ReviewWeightTotal · function · L245-L257 — ReviewWeightTotal = ({ label, totalWeight, perLoadItems, loads }: { label: string; totalWeight: number; perLoadItems?: { totalWeight: number }[]; loads?: number; })
- PanelList · function · L259-L336 — PanelList = ({ items = [], totalWeight, perLoadItems, repeatLoadCount, }: { items?: ProductFields["items"]; totalWeight: number; perLoadItems?: ProductFields["items"]; repeatLoadCount?: number; })
- render · method · L287-L302 — render(value, record)
- AccessoryList · function · L338-L408 — AccessoryList = ({ items = [], totalWeight, perLoadItems, repeatLoadCount, }: { items?: AccessoriesFields["items"]; totalWeight: number; perLoadItems?: AccessoriesFields["items"]; repeatLoadCount?: number; })
- render · method · L368-L383 — render(value, record)
- ReviewOrderStep · function · L410-L786 — ReviewOrderStep = ({ information, product, accessories, onBackClick, isSubmitting, initialValues, isEdit = false, truckFieldsReadOnly = false, savedTotalWeightKg, customerPoSuffix, customerPoNumber, }: { information: InformationFields; product: ProductFields; accessories: AccessoriesFields; onBackClick: (values: ShippingAddressFields) => void; isSubmitting: boolean; initialValues?: ShippingAddressFields; isEdit?: boolean; truckFieldsReadOnly?: boolean; savedTotalWeightKg?: number; customerPoSuffix?: string | null; customerPoNumber?: string | null; })
- validateReviewForm · function · L494-L505 — validateReviewForm = ()

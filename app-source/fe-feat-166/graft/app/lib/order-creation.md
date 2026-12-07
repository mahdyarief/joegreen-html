# app/lib/order-creation.ts

- OrderCreationMode · type · L11-L11 — type OrderCreationMode = V1OrdersPostRequestOrderCreationModeEnum;
- getEffectiveTruckCount · function · L13-L17 — getEffectiveTruckCount = ( truckCount: number | undefined, mode: OrderCreationMode | undefined, isEdit: boolean, )
- normalizeCreateOrderInformation · function · L19-L37 — normalizeCreateOrderInformation = ( values: InformationFields, ): InformationFields
- resetOrderFulfillmentInformation · function · L39-L62 — resetOrderFulfillmentInformation = ( values: InformationFields, selfCollection: boolean, isEdit: boolean, ): InformationFields
- getOrderQuantityMultiplier · function · L64-L70 — getOrderQuantityMultiplier = ( information: InformationFields, isEdit = false, )
- getOrderPoPreview · function · L72-L80 — getOrderPoPreview = ( base: string | undefined, suffix: string | null | undefined, storedFinal: string | null | undefined, )

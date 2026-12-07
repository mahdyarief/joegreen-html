# app/routes/_dashboard.orders.order-list-and-tracking.$id._index/actions-order-approval.tsx

- ConfirmErrorResponse · type · L46-L48 — type ConfirmErrorResponse = | V1OrdersOrderIdApprovalPost400Response | V1OrdersOrderIdApprovalPost503Response;
- getApiErrorData · function · L50-L57 — getApiErrorData = (error: unknown): ConfirmErrorResponse | undefined
- isQuantityShortageError · function · L59-L63 — isQuantityShortageError = ( errorData: ConfirmErrorResponse | undefined, ): errorData is V1OrdersOrderIdApprovalPost400Response
- isLineMappingRequiredError · function · L66-L70 — isLineMappingRequiredError = ( errorData: ConfirmErrorResponse | undefined, ): errorData is V1OrdersOrderIdApprovalPost400Response
- isAvailabilityCheckFailedError · function · L72-L75 — isAvailabilityCheckFailedError = ( errorData: ConfirmErrorResponse | undefined, ): errorData is V1OrdersOrderIdApprovalPost503Response
- getErrorMessage · function · L77-L78 — getErrorMessage = (error: unknown)
- getConfirmErrorMessage · function · L80-L83 — getConfirmErrorMessage = ( errorData: ConfirmErrorResponse | undefined, error: unknown, )
- OrderItemValidationContent · function · L86-L217 — OrderItemValidationContent = ({ error, }: { error: V1OrdersOrderIdApprovalPost400Response; })
- AvailabilityCheckFailedContent · function · L219-L233 — AvailabilityCheckFailedContent = ({ error, }: { error: V1OrdersOrderIdApprovalPost503Response; })
- ActionsOrderApproval · function · L235-L700 — ActionsOrderApproval = ({ orderId, orderStatus, isBcConfirmProcessingFromStatus = false, }: { orderId: string; orderStatus?: string; isBcConfirmProcessingFromStatus?: boolean; })
- stopBcConfirmPolling · function · L266-L271 — stopBcConfirmPolling = ()
- refreshOrderQueries · function · L279-L286 — refreshOrderQueries = ()
- startBcConfirmPolling · function · L288-L364 — startBcConfirmPolling = ()
- checkStatus · function · L293-L326 — checkStatus = async ()
- handleConfirmOrder · function · L395-L468 — handleConfirmOrder = ()

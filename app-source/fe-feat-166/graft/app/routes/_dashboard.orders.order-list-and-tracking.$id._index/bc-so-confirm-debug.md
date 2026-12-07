# app/routes/_dashboard.orders.order-list-and-tracking.$id._index/bc-so-confirm-debug.ts

- BcSoConfirmDebugScenario · type · L24-L25 — type BcSoConfirmDebugScenario = (typeof BC_SO_CONFIRM_DEBUG_SCENARIOS)[number];
- isBcSoConfirmDebugScenarioActive · function · L50-L52 — isBcSoConfirmDebugScenarioActive = ( scenario: BcSoConfirmDebugScenario, )
- getDebugBcSoConfirmStatus · function · L54-L98 — getDebugBcSoConfirmStatus = ( orderId: string, orderStatus: string | undefined, scenario: BcSoConfirmDebugScenario, startedAtMs = Date.now(), ): V1OrdersOrderIdBcSoStagingStatusGet200ResponseData | null
- getDebugBcSoQuantityShortageError · function · L100-L146 — getDebugBcSoQuantityShortageError = (): V1OrdersOrderIdApprovalPost400Response
- getDebugBcSoLineMappingRequiredError · function · L149-L176 — getDebugBcSoLineMappingRequiredError = ( truncated = false, ): V1OrdersOrderIdApprovalPost400Response
- getDebugBcSoAvailabilityCheckFailedError · function · L178-L186 — getDebugBcSoAvailabilityCheckFailedError = (): V1OrdersOrderIdApprovalPost503Response

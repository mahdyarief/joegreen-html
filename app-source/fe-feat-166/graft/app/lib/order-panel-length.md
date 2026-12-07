# app/lib/order-panel-length.ts

- PanelLengthConfiguration · type · L4-L8 — type PanelLengthConfiguration = { minLengthMm?: number | null; maxLengthMm?: number | null; lengthStepMm?: number | null; };
- SavedPanelLengths · type · L10-L10 — type SavedPanelLengths = ReadonlyMap<string, ReadonlySet<number>>;
- getPanelLengthRules · function · L13-L23 — function getPanelLengthRules(product: PanelLengthConfiguration)
- getPanelLengthError · function · L26-L45 — function getPanelLengthError( value: number | null | undefined, product: PanelLengthConfiguration, savedLengths?: ReadonlySet<number>, ): string | undefined
- getAdjacentPanelLength · function · L48-L61 — function getAdjacentPanelLength( value: number | null | undefined, rules: NonNullable<ReturnType<typeof getPanelLengthRules>> | null, direction: -1 | 1, ): number | undefined

/** Technical length ceiling shared by order requests and generated item codes. */
export const MAX_ORDER_PANEL_LENGTH_MM = 9999;

export type PanelLengthConfiguration = {
  minLengthMm?: number | null;
  maxLengthMm?: number | null;
  lengthStepMm?: number | null;
};

export type SavedPanelLengths = ReadonlyMap<string, ReadonlySet<number>>;

/** Reject incomplete product rules instead of inventing a range or step. */
export function getPanelLengthRules(product: PanelLengthConfiguration) {
  const { minLengthMm: min, maxLengthMm: max, lengthStepMm: step } = product;
  if (
    typeof min !== "number" || !Number.isInteger(min) || min <= 0 ||
    typeof max !== "number" || !Number.isInteger(max) || max < min ||
    typeof step !== "number" || !Number.isInteger(step) || step <= 0 ||
    min > MAX_ORDER_PANEL_LENGTH_MM
  ) return null;

  return { min, max: Math.min(max, MAX_ORDER_PANEL_LENGTH_MM), step };
}

/** Saved product/length identities bypass product rules, not basic length limits. */
export function getPanelLengthError(
  value: number | null | undefined,
  product: PanelLengthConfiguration,
  savedLengths?: ReadonlySet<number>,
): string | undefined {
  if (value == null) return "Please enter length";
  if (!Number.isInteger(value) || value < 1 || value > MAX_ORDER_PANEL_LENGTH_MM) {
    return `Enter a whole number from 1 to ${MAX_ORDER_PANEL_LENGTH_MM} mm`;
  }
  if (savedLengths?.has(value)) return;

  const rules = getPanelLengthRules(product);
  if (!rules) return "Panel length configuration is unavailable. Please contact an administrator.";
  if (value < rules.min || value > rules.max) {
    return `Length must be between ${rules.min} and ${rules.max} mm`;
  }
  if ((value - rules.min) % rules.step !== 0) {
    return `Length must increase by ${rules.step} mm from ${rules.min} mm`;
  }
}

/** Explicit +/- actions move to an adjacent valid step; typing is never rounded. */
export function getAdjacentPanelLength(
  value: number | null | undefined,
  rules: NonNullable<ReturnType<typeof getPanelLengthRules>> | null,
  direction: -1 | 1,
): number | undefined {
  if (!rules) return;
  if (value == null) return direction === 1 ? rules.min : undefined;
  if (!Number.isFinite(value)) return;

  const offset = (value - rules.min) / rules.step;
  const stepIndex = direction === 1 ? Math.floor(offset) + 1 : Math.ceil(offset) - 1;
  const next = rules.min + stepIndex * rules.step;
  if (next >= rules.min && next <= rules.max) return next;
}

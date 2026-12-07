import type { TagColor } from "~/components/tag";

export const CUSTOMER_SOURCE_LABEL = {
  BC: "BC",
  E_ORDERING: "E-Ordering",
} as const;

export function getCustomerSource(externalKey?: string | null) {
  const isBcLinked = Boolean(externalKey);

  return {
    label: isBcLinked
      ? CUSTOMER_SOURCE_LABEL.BC
      : CUSTOMER_SOURCE_LABEL.E_ORDERING,
    color: (isBcLinked ? "blue" : "default") as TagColor,
    isBcLinked,
  };
}

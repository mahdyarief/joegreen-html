import type { TagColor } from "~/components/tag";

export const PRODUCT_SOURCE_LABEL = {
  BC: "BC",
  E_ORDERING: "E-Ordering",
} as const;

export function getProductSource(source?: string | null) {
  const isBcLinked = source === "BC";

  return {
    label: isBcLinked
      ? PRODUCT_SOURCE_LABEL.BC
      : PRODUCT_SOURCE_LABEL.E_ORDERING,
    color: (isBcLinked ? "blue" : "default") as TagColor,
    isBcLinked,
  };
}

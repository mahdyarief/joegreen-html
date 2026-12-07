import type { TagColor } from "~/components/tag";

export const PROJECT_BSO_STATUS = {
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
} as const;

export const projectBsoStatusOptions = [
  { label: "In Progress", value: PROJECT_BSO_STATUS.IN_PROGRESS },
  { label: "Completed", value: PROJECT_BSO_STATUS.COMPLETED },
] as const;

export function getProjectBsoStatusLabel(value?: string | null) {
  return (
    projectBsoStatusOptions.find((option) => option.value === value)?.label ??
    "-"
  );
}

export function getProjectBsoStatusColor(value?: string | null): TagColor {
  return value === PROJECT_BSO_STATUS.COMPLETED ? "orange" : "green";
}

/** Completed BSO-backed Projects stay visible but cannot start new transactions. */
export function isProjectBsoCompleted(value?: string | null) {
  return value === PROJECT_BSO_STATUS.COMPLETED;
}

/** FE transaction actions are only available for orderable Project status. */
export function isProjectBsoOrderable(value?: string | null) {
  return value === PROJECT_BSO_STATUS.IN_PROGRESS;
}

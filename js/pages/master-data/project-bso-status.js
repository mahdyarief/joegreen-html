import { statusBadge } from "../../components/status-badge.js";
export const PROJECT_BSO_STATUS = { IN_PROGRESS: "IN_PROGRESS", COMPLETED: "COMPLETED" };
export const projectBsoStatusOptions = [{ value: "IN_PROGRESS", label: "In Progress" }, { value: "COMPLETED", label: "Completed" }];
export const getProjectBsoStatusLabel = v => projectBsoStatusOptions.find(o => o.value === v)?.label ?? "-";
export const getProjectBsoStatusColor = v => v === "COMPLETED" ? "orange" : "green";
export const isProjectBsoCompleted = v => v === "COMPLETED";
export const isProjectBsoOrderable = v => v === "IN_PROGRESS";
export const bsoStatusBadge = v => statusBadge(v === "IN_PROGRESS" ? "ACTIVE" : "STALE", { label: getProjectBsoStatusLabel(v) });

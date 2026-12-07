import { useEffect, useState } from "react";
import { Input, Select } from "antd";
import { useLocation, useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import Tag from "~/components/tag";
import type { PlanningMonitorLine } from "~/sdk";

const allocationStatuses: Record<PlanningMonitorLine["planningStatus"], string> = {
  NOT_PLANNED: "Not Planned", PARTIAL: "Partial", FULL: "Full",
};

export const monitorHints = {
  panelLines: "Number of panel lines in this Sales Order. Each line counts once, regardless of how many plans it appears in.",
  full: "Number of panel lines with no quantity remaining to plan.",
  partial: "Number of panel lines with some quantity planned and some still remaining.",
  notPlanned: "Number of panel lines with no quantity planned. Draft planning does not count.",
  ordered: "Total PCS ordered for this Sales Order line.",
  planned: "PCS currently assigned to processed plans, after quantities returned by Lane validation. Drafts do not count. This is not Stock In quantity.",
  initialPlan: "PCS originally assigned to this plan and Lane. This stays unchanged after a return. After replanning, the historical total can exceed the ordered quantity.",
  returned: "PCS released back to this Sales Order by Lane validation so they can be planned again. Zero means no quantity has been returned.",
  currentPlan: "PCS still assigned here: Initial Plan minus Returned to SO. The total matches Planned Qty for this Sales Order line.",
  remaining: "PCS still available to plan: Ordered PCS minus Planned PCS.",
  lineStatus: "Planning progress for this panel line: Not Planned, Partial or Full.",
  orderStatus: "Overall planning progress across all panel lines: Full when every line is fully planned; Not Planned when none is planned; otherwise Partial.",
  allocated: "PCS from this Sales Order line assigned to this planning and Lane.",
} as const;
type AllocationStatus = PlanningMonitorLine["planningStatus"];

export const monitorTableClassName = "[&_thead_th]:align-middle [&_thead_th]:whitespace-nowrap [&_tbody_.joe-green-table-cell]:[overflow-wrap:anywhere]";

export function AllocationStatusTag({ status }: { status: AllocationStatus }) {
  return <Tag className="whitespace-nowrap" color={status === "FULL" ? "green" : status === "PARTIAL" ? "orange" : "default"}>
    {allocationStatuses[status]}
  </Tag>;
}

export function useMonitorControls(maxPageSize = 100) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const rawPage = params.get("page") ?? "1";
  const rawSize = params.get("pageSize") ?? "10";
  const page = Number(rawPage);
  const pageSize = Number(rawSize);
  const rawStatus = params.get("status") ?? "";
  const validStatus = rawStatus === "" || Object.hasOwn(allocationStatuses, rawStatus);
  const status = validStatus ? rawStatus as AllocationStatus | "" : "";
  const validPage = /^\d+$/.test(rawPage) && /^\d+$/.test(rawSize)
    && Number.isSafeInteger(page) && page > 0
    && Number.isSafeInteger(pageSize) && pageSize > 0 && pageSize <= maxPageSize
    && Number.isSafeInteger(page * pageSize);
  const text = {
    search: params.get("search") ?? "",
    company: params.get("company") ?? "",
    project: params.get("project") ?? "",
  };
  const [draft, setDraft] = useState(text);
  function update(values: Record<string, string>) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.set("page", "1");
      return next;
    }, { preventScrollReset: true, state: location.state });
  }
  const commit = useDebouncedCallback((values: typeof text) => update(values), 500);
  useEffect(() => {
    commit.cancel();
    setDraft({ search: text.search, company: text.company, project: text.project });
  }, [location.key, text.search, text.company, text.project, commit]);
  useEffect(() => () => commit.cancel(), [commit]);

  return {
    text, draft, status,
    page: validPage ? page : 1,
    pageSize: validPage ? pageSize : 10,
    validationError: !validPage ? "The page settings are not valid. Select Reset filters to continue."
      : !validStatus ? "The Planning Status filter is not valid. Choose another status or select Reset filters." : undefined,
    setText(key: keyof typeof text, value: string) {
      const next = { ...draft, [key]: value };
      setDraft(next);
      commit(next);
    },
    setStatus(value?: string) {
      commit.cancel();
      update({ ...draft, status: value ?? "" });
    },
    setPage(nextPage: number, nextSize: number) {
      commit.cancel();
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("page", String(nextSize === pageSize ? nextPage : 1));
        next.set("pageSize", String(nextSize));
        return next;
      }, { preventScrollReset: true, state: location.state });
    },
    reset() {
      commit.cancel();
      setParams({}, { preventScrollReset: true, state: location.state });
    },
  };
}

export function MonitorFilters({ controls, detail = false }: {
  controls: ReturnType<typeof useMonitorControls>;
  detail?: boolean;
}) {
  const fields = detail
    ? [{ key: "search" as const, placeholder: "Search Item Code" }]
    : [
      { key: "search" as const, placeholder: "Search Order ID or Customer PO" },
      { key: "company" as const, placeholder: "Search Company Name" },
      { key: "project" as const, placeholder: "Search Project Name" },
    ];
  return <div className="flex flex-wrap gap-4">
    {fields.map(({ key, placeholder }) => <div key={key} className={`min-w-0 w-full sm:flex-1 ${!detail && key === "search" ? "sm:basis-[300px]" : "sm:basis-60"}`}>
      <Input variant="filled" prefix={<SearchIcon className="size-6" />} allowClear
        aria-label={placeholder} placeholder={placeholder} value={controls.draft[key]}
        onChange={(event) => controls.setText(key, event.target.value)} />
    </div>)}
    <Select variant="filled" allowClear className="w-full sm:w-52" aria-label="Planning Status"
      placeholder="All Planning Statuses" value={controls.status || undefined}
      onChange={controls.setStatus}
      options={Object.entries(allocationStatuses).map(([value, label]) => ({ value, label }))} />
  </div>;
}

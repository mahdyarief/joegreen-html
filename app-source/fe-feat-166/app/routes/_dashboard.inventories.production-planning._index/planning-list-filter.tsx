import { useEffect, useState } from "react";
import { Alert, Button, Input, Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedCallback } from "use-debounce";
import { useLocation } from "react-router";
import SearchIcon from "~/assets/search-icon";
import { productionPlanningSourceCategoryLabels } from "~/lib/production-planning-prototype";
import { queries } from "~/queries";
import { planningApiError } from "~/lib/production-planning-api";
import type usePlanningListSearchParams from "./hooks/usePlanningListSearchParams";

type Props = Pick<ReturnType<typeof usePlanningListSearchParams>, "params" | "updateFilters">;

export default function PlanningListFilter({ params, updateFilters }: Props) {
  const location = useLocation();
  const [search, setSearch] = useState(params.search);
  const [itemCode, setItemCode] = useState(params.itemCode);
  const [yardSearch, setYardSearch] = useState("");
  const commitYardSearch = useDebouncedCallback(setYardSearch, 500);
  const yards = useQuery({ ...queries.productionPlannings.historicalYards({ search: yardSearch || undefined }), refetchOnWindowFocus: false });
  const yardOptions = (yards.data ?? []).map(yard => ({ value: yard.id, label: yard.code }));
  if (params.yard && !yardOptions.some(option => option.value === params.yard)) yardOptions.push({ value: params.yard, label: "Selected Yard" });
  const commitText = useDebouncedCallback((values: { search: string; itemCode: string }) => updateFilters(values), 500);

  useEffect(() => {
    commitText.cancel();
    setSearch(params.search);
    setItemCode(params.itemCode);
  }, [location.key, params.search, params.itemCode, commitText]);
  useEffect(() => () => commitText.cancel(), [commitText]);
  useEffect(() => () => commitYardSearch.cancel(), [commitYardSearch]);

  return <div className="section py-5 border-b bg-white">
    <div className="flex flex-wrap gap-4">
      <div className="min-w-0 w-full sm:flex-1 sm:basis-60">
        <Input variant="filled" aria-label="Search Planning Code or Order ID" prefix={<SearchIcon className="size-6" />} allowClear placeholder="Search Planning Code or Order ID" value={search} onChange={(event) => { setSearch(event.target.value); commitText({ search: event.target.value, itemCode }); }} />
      </div>
      <div className="min-w-0 w-full sm:flex-1 sm:basis-60">
        <Input variant="filled" aria-label="Search Item Code" prefix={<SearchIcon className="size-6" />} allowClear placeholder="Search Item Code" value={itemCode} onChange={(event) => { setItemCode(event.target.value); commitText({ search, itemCode: event.target.value }); }} />
      </div>
      <Select variant="filled" showSearch filterOption={false} allowClear className="w-full sm:w-56" aria-label="Filter yard" placeholder="All Yards" loading={yards.isFetching} onSearch={commitYardSearch} value={params.yard || undefined} onChange={(yard) => { commitText.cancel(); updateFilters({ search, itemCode, yard }); }} options={yardOptions} />
      <Select variant="filled" allowClear className="w-full sm:w-60" aria-label="Filter sources" placeholder="All Sources" value={params.sources || undefined} onChange={(sources) => { commitText.cancel(); updateFilters({ search, itemCode, sources }); }} options={Object.entries(productionPlanningSourceCategoryLabels).map(([value, label]) => ({ value, label }))} />
      <Select variant="filled" className="w-full sm:w-56" aria-label="Filter planning status" value={params.status} onChange={(status) => { commitText.cancel(); updateFilters({ search, itemCode, status }); }} options={[
        { value: "", label: "All Planning Statuses" }, { value: "DRAFT", label: "Draft" }, { value: "PROCESSED", label: "Processed" },
      ]} />
    </div>
    {yards.isError && <Alert className="mt-3" type="error" showIcon message={planningApiError(yards.error).message} action={<Button onClick={() => void yards.refetch()}>Retry Yard options</Button>} />}
  </div>;
}

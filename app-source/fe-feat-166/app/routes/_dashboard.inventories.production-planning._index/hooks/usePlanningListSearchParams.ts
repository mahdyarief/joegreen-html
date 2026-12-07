import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import type { RealPlanningListRecord } from "~/sdk";
import { productionPlanningSourceCategoryLabels } from "~/lib/production-planning-prototype";

export type PlanningFilterKey = Exclude<keyof PlanningListFilters, "page" | "pageSize">;

type PlanningListFilters = {
  page: number;
  pageSize: number;
  search: string;
  itemCode: string;
  yard: string;
  sources: RealPlanningListRecord["sourceCategory"] | "";
  status: RealPlanningListRecord["status"] | "";
};

export default function usePlanningListSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { params, validationError } = useMemo<{ params: PlanningListFilters; validationError?: string }>(() => {
    const pageValue = searchParams.get("page") ?? "1";
    const sizeValue = searchParams.get("pageSize") ?? "10";
    const page = /^\d+$/.test(pageValue) ? Number(pageValue) : NaN;
    const pageSize = /^\d+$/.test(sizeValue) ? Number(sizeValue) : NaN;
    const validPagination = Number.isSafeInteger(page) && page > 0
      && Number.isSafeInteger(pageSize) && pageSize >= 1 && pageSize <= 100
      && Number.isSafeInteger(page * pageSize);
    const sources = searchParams.get("sources") ?? "";
    const status = searchParams.get("status") ?? "";
    const validSources = sources === "" || Object.hasOwn(productionPlanningSourceCategoryLabels, sources);
    const validStatus = status === "" || status === "DRAFT" || status === "PROCESSED";
    const yard = searchParams.get("yard") ?? "";
    const validYard = !yard || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(yard);
    return {
      params: {
        page: validPagination ? page : 1,
        pageSize: validPagination ? pageSize : 10,
        search: searchParams.get("search") ?? "",
        itemCode: searchParams.get("itemCode") ?? "",
        yard,
        sources: validSources ? sources as PlanningListFilters["sources"] : "",
        status: validStatus ? status as PlanningListFilters["status"] : "",
      },
      validationError: !validPagination ? "Enter a valid page and page size (1-100)."
        : !validSources ? "Select a valid planning source category."
          : !validStatus ? "Select a valid Planning Status."
            : !validYard ? "Select a valid Yard or reset filters." : undefined,
    };
  }, [searchParams]);

  const updateFilters = useCallback((updates: Partial<Pick<PlanningListFilters, PlanningFilterKey>>) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.set("page", "1");
      return next;
    }, { preventScrollReset: true });
  }, [setSearchParams]);

  const updatePaginationParams = useCallback(({ page, pageSize }: { page: number; pageSize: number }) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      const previousSize = Number(current.get("pageSize") ?? "10");
      next.set("page", String(pageSize === previousSize ? page : 1));
      next.set("pageSize", String(pageSize));
      return next;
    }, { preventScrollReset: true });
  }, [setSearchParams]);

  const resetFilters = useCallback(() => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const key of ["page", "pageSize", "search", "itemCode", "yard", "sources", "status"]) next.delete(key);
      return next;
    }, { preventScrollReset: true });
  }, [setSearchParams]);

  return { params, validationError, updateFilters, updatePaginationParams, resetFilters };
}

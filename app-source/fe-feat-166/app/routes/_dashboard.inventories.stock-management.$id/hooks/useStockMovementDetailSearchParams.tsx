import { useSearchParams } from "react-router";

type StockMovementDetailFilterKey = "search" | "createdAt";

/** Parses a bounded positive integer without exposing invalid URL state. */
const parsePositiveInteger = (
  value: string | null,
  fallback: number,
  max?: number,
) => {
  const parsed = Number(value);

  if (
    !Number.isInteger(parsed) ||
    parsed < 1 ||
    (max !== undefined && parsed > max)
  ) {
    return fallback;
  }

  return parsed;
};

/** Manages pagination and filters for the Stock Movement detail URL. */
const useStockMovementDetailSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePositiveInteger(searchParams.get("page"), 1);
  const pageSize = parsePositiveInteger(searchParams.get("pageSize"), 10, 100);
  const search = searchParams.get("search") ?? "";
  const createdAt = searchParams.get("createdAt") ?? "";

  /** Updates one filter and returns pagination to the first page. */
  const updateFilterParam = (
    key: StockMovementDetailFilterKey,
    value?: string,
  ) => {
    const params = new URLSearchParams(searchParams);

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    params.set("page", "1");
    setSearchParams(params);
  };

  /** Updates the controlled table pagination while preserving active filters. */
  const updatePaginationParams = ({
    page,
    pageSize,
  }: {
    page: number;
    pageSize: number;
  }) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    setSearchParams(params);
  };

  return {
    params: {
      page,
      pageSize,
      search,
      createdAt,
    },
    updateFilterParam,
    updatePaginationParams,
  };
};

export default useStockMovementDetailSearchParams;

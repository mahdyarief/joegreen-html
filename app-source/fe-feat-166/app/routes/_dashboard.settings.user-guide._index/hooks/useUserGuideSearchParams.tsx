import { useCallback } from "react";
import { useSearchParams, type NavigateOptions } from "react-router";
import { USER_GUIDE_SEARCH_MAX_LENGTH } from "~/routes/_dashboard.settings.user-guide._index/user-guide.constants";

export type UserGuideFormatFilter = "ALL" | "pdf" | "video" | "both";

const toBoundedInteger = (
  value: string | null,
  fallback: number,
  maximum = Number.MAX_SAFE_INTEGER,
) => {
  const parsedValue = Number(value);
  return Number.isInteger(parsedValue) && parsedValue > 0 && parsedValue <= maximum
    ? parsedValue
    : fallback;
};

const isBoundedInteger = (
  value: string | null,
  maximum = Number.MAX_SAFE_INTEGER,
) => {
  if (value === null) return true;
  const parsedValue = Number(value);
  return Number.isInteger(parsedValue) && parsedValue > 0 && parsedValue <= maximum;
};

const isFormatFilter = (value: string | null): value is UserGuideFormatFilter =>
  value === "pdf" || value === "video" || value === "both";

const useUserGuideSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = toBoundedInteger(searchParams.get("page"), 1);
  const pageSize = toBoundedInteger(searchParams.get("pageSize"), 10, 100);
  const rawSearch = searchParams.get("search") ?? "";
  const search = rawSearch.slice(0, USER_GUIDE_SEARCH_MAX_LENGTH);
  const mockUserGuides = searchParams.get("mockUserGuides") === "1";
  const formatParam = searchParams.get("format");
  const format: UserGuideFormatFilter = isFormatFilter(formatParam)
    ? formatParam
    : "ALL";
  const hasInvalidParams =
    !isBoundedInteger(searchParams.get("page")) ||
    !isBoundedInteger(searchParams.get("pageSize"), 100) ||
    rawSearch.length > USER_GUIDE_SEARCH_MAX_LENGTH ||
    (formatParam !== null && !isFormatFilter(formatParam));

  const canonicalizeParams = useCallback(() => {
    setSearchParams(
      (currentParams) => {
        const params = new URLSearchParams(currentParams);
        if (!isBoundedInteger(params.get("page"))) params.set("page", "1");
        if (!isBoundedInteger(params.get("pageSize"), 100)) {
          params.set("pageSize", "10");
        }
        const currentSearch = params.get("search");
        if (currentSearch && currentSearch.length > USER_GUIDE_SEARCH_MAX_LENGTH) {
          params.set("search", currentSearch.slice(0, USER_GUIDE_SEARCH_MAX_LENGTH));
        }
        const currentFormat = params.get("format");
        if (currentFormat !== null && !isFormatFilter(currentFormat)) {
          params.delete("format");
        }
        return params;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const updateParams = (
    key: "search" | "format",
    value?: string,
    navigateOpts?: NavigateOptions,
  ) => {
    const normalizedValue = value?.trim().slice(0, USER_GUIDE_SEARCH_MAX_LENGTH);
    setSearchParams((currentParams) => {
      const params = new URLSearchParams(currentParams);
      if (!normalizedValue || normalizedValue === "ALL") {
        params.delete(key);
      } else {
        params.set(key, normalizedValue);
      }
      params.set("page", "1");
      return params;
    }, navigateOpts);
  };

  const updatePaginationParams = ({
    page,
    pageSize,
  }: {
    page: number;
    pageSize: number;
  }) => {
    setSearchParams((currentParams) => {
      const params = new URLSearchParams(currentParams);
      params.set("page", page.toString());
      params.set("pageSize", Math.min(pageSize, 100).toString());
      return params;
    });
  };

  return {
    params: { page, pageSize, search, format, mockUserGuides },
    hasInvalidParams,
    canonicalizeParams,
    updateParams,
    updatePaginationParams,
  };
};

export default useUserGuideSearchParams;

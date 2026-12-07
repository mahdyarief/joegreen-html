import { useSearchParams } from "react-router";
import { parseBcIntegrationLogSearchField } from "../integration-log-constants";

const useBcIntegrationLogSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");
  const search = searchParams.get("search") ?? "";
  const searchField = parseBcIntegrationLogSearchField(
    searchParams.get("searchField"),
  );
  const status = searchParams.get("status") ?? "ALL";
  const direction = searchParams.get("direction") ?? "ALL";
  const domain = searchParams.get("domain") ?? "ALL";
  const action = searchParams.get("action") ?? "ALL";
  const dateRange = searchParams.get("dateRange") ?? "";

  const updateParams = (
    key: string,
    value?: string,
    options?: { replace?: boolean },
  ) => {
    const params = new URLSearchParams(searchParams);

    if (!value || value === "ALL") {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    if (key !== "page" && key !== "pageSize") {
      params.set("page", "1");
    }

    setSearchParams(params, options);
  };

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
      searchField,
      status,
      direction,
      domain,
      action,
      dateRange,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useBcIntegrationLogSearchParams;

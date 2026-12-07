import { useSearchParams } from "react-router";

const useInvetoriesStockManagementSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? 10);
  const status = searchParams.get("status") ?? "ALL";
  const lowStockOnly = searchParams.get("lowStockOnly") === "true";

  const updateParams = (key: string, value?: string | boolean) => {
    const params = new URLSearchParams(searchParams);

    if (
      value === undefined ||
      value === "" ||
      value === "ALL" ||
      value === false
    ) {
      params.delete(key);
    } else {
      params.set(key, String(value));
    }

    params.set("page", "1");
    setSearchParams(params);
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
      status,
      lowStockOnly,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useInvetoriesStockManagementSearchParams;

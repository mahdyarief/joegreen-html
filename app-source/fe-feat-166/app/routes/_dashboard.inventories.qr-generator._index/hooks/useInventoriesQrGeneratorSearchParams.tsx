import { useSearchParams } from "react-router";
import { isStockInStatus } from "~/lib/production-planning";

const useInventoriesQrGeneratorSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const search = searchParams.get("search") ?? "";
  const requestedStatus = searchParams.get("stockInStatus");
  const stockInStatus = requestedStatus !== null && isStockInStatus(requestedStatus)
    ? requestedStatus : undefined;
  const validStatus = requestedStatus === null || stockInStatus !== undefined;
  const numericPage = /^\d+$/.test(page) ? Number(page) : NaN;
  const numericSize = /^\d+$/.test(pageSize) ? Number(pageSize) : NaN;
  const validPagination = Number.isSafeInteger(numericPage) && numericPage > 0 &&
    Number.isSafeInteger(numericSize) && numericSize >= 1 && numericSize <= 100 &&
    Number.isSafeInteger((numericPage - 1) * numericSize);

  const updateParams = (key: string, value?: string) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (!value) params.delete(key);
      else params.set(key, value);
      params.set("page", "1");
      return params;
    }, { preventScrollReset: true });
  };

  const updatePaginationParams = ({
    page,
    pageSize,
  }: {
    page: number;
    pageSize: number;
  }) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", (pageSize === numericSize ? page : 1).toString());
    params.set("pageSize", pageSize.toString());
    setSearchParams(params, { preventScrollReset: true });
  };

  return {
    params: {
      page: validPagination ? numericPage : 1,
      pageSize: validPagination ? numericSize : 10,
      search,
      stockInStatus,
    },
    requestedStatus,
    validationError: !validStatus ? "Select a valid Stock In status." :
      !validPagination ? "Enter a valid page and page size (1-100)." : undefined,
    updateParams,
    updatePaginationParams,
  };
};

export default useInventoriesQrGeneratorSearchParams;

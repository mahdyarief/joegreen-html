import { useSearchParams } from "react-router";

const useAdjustmentSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page")) || 1;
  const pageSize = Number(searchParams.get("pageSize")) || 10;
  const searchNewItemCode = searchParams.get("searchNewItemCode") ?? "";
  const searchSourceItemCode = searchParams.get("searchSourceItemCode") ?? "";

  const updateParams = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);

    if (!value) {
      params.delete(key);
    } else {
      params.set(key, value);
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
      searchNewItemCode,
      searchSourceItemCode,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useAdjustmentSearchParams;

import { useSearchParams } from "react-router";

const useNotificationSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "ALL";
  const category = searchParams.get("category") ?? "ALL";

  const updateParams = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);
    if (!value || value === "ALL") {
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
    params.set("page", page.toString());
    params.set("pageSize", pageSize.toString());
    setSearchParams(params);
  };

  return {
    params: {
      page: Number(page),
      pageSize: Number(pageSize),
      search,
      status,
      category,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useNotificationSearchParams;
